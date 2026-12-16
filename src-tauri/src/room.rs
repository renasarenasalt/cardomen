//! Shared rooms: a direct encrypted connection between PCs, dialed by a code.
//! The host's key comes from the code, so knowing the code is enough to find it.
//! Nothing a visitor sends is read past its greeting until the host lets them in.

use iroh::{endpoint::{presets, Connection, RecvStream, SendStream}, Endpoint, EndpointAddr, SecretKey};
use sha2::{Digest, Sha256};
use std::{collections::HashMap, sync::{Arc, Mutex}, time::Duration};
use tokio::sync::{mpsc, oneshot};

const ALPN: &[u8] = b"app-referencias/sala/1";
const MAX_HELLO: usize = 200 * 1024;
pub const MAX_FRAME: usize = 64 * 1024 * 1024;
const MAX_WAITING: usize = 6;

pub const KNOCK: u8 = 0;
pub const MESSAGE: u8 = 1;
pub const GONE: u8 = 2;

/// Where events go: `[kind][peer: u32 LE][payload]`. The host is peer 0 to its guests.
pub type Sink = Arc<dyn Fn(Vec<u8>) + Send + Sync>;

fn event(kind: u8, peer: u32, payload: &[u8]) -> Vec<u8> {
    [&[kind][..], &peer.to_le_bytes(), payload].concat()
}

pub fn key(code: &str) -> Result<SecretKey, String> {
    if code.len() != 8 || !code.bytes().all(|b| b.is_ascii_digit()) {
        return Err("el codigo son 8 numeros".into());
    }
    Ok(SecretKey::from_bytes(&Sha256::digest(format!("app-referencias/sala/1:{code}")).into()))
}

struct Peer {
    conn: Connection,
    out: mpsc::UnboundedSender<Vec<u8>>,
    /// Present while the visitor waits at the door.
    admit: Option<oneshot::Sender<()>>,
}

type Peers = Arc<Mutex<HashMap<u32, Peer>>>;

pub struct Room {
    endpoint: Endpoint,
    peers: Peers,
}

async fn read_frame(stream: &mut RecvStream, max: usize) -> Result<Vec<u8>, String> {
    let mut size = [0; 4];
    stream.read_exact(&mut size).await.map_err(|e| e.to_string())?;
    let size = u32::from_le_bytes(size) as usize;
    if size > max {
        return Err("mensaje demasiado grande".into());
    }
    let mut bytes = vec![0; size];
    stream.read_exact(&mut bytes).await.map_err(|e| e.to_string())?;
    Ok(bytes)
}

async fn write_frame(stream: &mut SendStream, bytes: &[u8]) -> Result<(), String> {
    stream.write_all(&(bytes.len() as u32).to_le_bytes()).await.map_err(|e| e.to_string())?;
    stream.write_all(bytes).await.map_err(|e| e.to_string())
}

/// Sends what is queued and reports what arrives, until the connection ends.
/// Returns what the other side gave as its reason, if it was the one to close.
async fn talk(id: u32, conn: Connection, mut send: SendStream, mut recv: RecvStream, mut queue: mpsc::UnboundedReceiver<Vec<u8>>, sink: Sink) -> Option<String> {
    let writer = tokio::spawn(async move {
        while let Some(bytes) = queue.recv().await {
            if write_frame(&mut send, &bytes).await.is_err() {
                break;
            }
        }
    });
    while let Ok(bytes) = read_frame(&mut recv, MAX_FRAME).await {
        sink(event(MESSAGE, id, &bytes));
    }
    writer.abort();
    // Asked before closing: our own close would hide why they did.
    let why = conn.close_reason().map(|e| e.to_string());
    conn.close(0u32.into(), b"fin");
    why
}

/// Removes a peer and says why it left, once.
async fn gone(id: u32, conn: &Connection, why: Option<String>, peers: &Peers, sink: &Sink) {
    let why = match why {
        Some(why) => why,
        None => conn.closed().await.to_string(),
    };
    if peers.lock().unwrap().remove(&id).is_some() {
        sink(event(GONE, id, why.as_bytes()));
    }
}

async fn visitor(id: u32, conn: Connection, peers: Peers, sink: Sink) {
    let greeting = tokio::time::timeout(Duration::from_secs(20), async {
        let (send, mut recv) = conn.accept_bi().await.map_err(|e| e.to_string())?;
        let hello = read_frame(&mut recv, MAX_HELLO).await?;
        Ok::<_, String>((send, recv, hello))
    })
    .await;
    let Ok(Ok((send, recv, hello))) = greeting else {
        return conn.close(2u32.into(), b"saludo");
    };
    let (out, queue) = mpsc::unbounded_channel();
    let (admit, admitted) = oneshot::channel();
    {
        let mut all = peers.lock().unwrap();
        if all.values().filter(|p| p.admit.is_some()).count() >= MAX_WAITING {
            return conn.close(3u32.into(), b"llena");
        }
        all.insert(id, Peer { conn: conn.clone(), out, admit: Some(admit) });
    }
    sink(event(KNOCK, id, &hello));
    let why = tokio::select! {
        answer = admitted => match answer {
            Ok(()) => talk(id, conn.clone(), send, recv, queue, sink.clone()).await,
            Err(_) => None,
        },
        _ = conn.closed() => None,
    };
    gone(id, &conn, why, &peers, &sink).await;
}

pub async fn host(code: &str, builder: iroh::endpoint::Builder, sink: Sink) -> Result<Room, String> {
    let endpoint = builder.secret_key(key(code)?).alpns(vec![ALPN.to_vec()]).bind().await.map_err(|e| e.to_string())?;
    let peers = Peers::default();
    let (accepting, all) = (endpoint.clone(), peers.clone());
    tokio::spawn(async move {
        let mut next = 1;
        while let Some(incoming) = accepting.accept().await {
            let (id, peers, sink) = (next, all.clone(), sink.clone());
            next += 1;
            tokio::spawn(async move {
                if let Ok(conn) = incoming.await {
                    visitor(id, conn, peers, sink).await;
                }
            });
        }
    });
    Ok(Room { endpoint, peers })
}

/// Knocks on a room. `at` overrides the lookup by code, for the tests.
pub async fn join(code: &str, hello: &[u8], builder: iroh::endpoint::Builder, at: Option<EndpointAddr>, sink: Sink) -> Result<Room, String> {
    let target = at.unwrap_or(EndpointAddr::new(key(code)?.public()));
    if hello.len() > MAX_HELLO {
        return Err("la foto de perfil pesa demasiado".into());
    }
    let endpoint = builder.bind().await.map_err(|e| e.to_string())?;
    let connecting = tokio::time::timeout(Duration::from_secs(25), endpoint.connect(target, ALPN)).await;
    let Ok(Ok(conn)) = connecting else {
        endpoint.close().await;
        return Err("no se encontro ninguna sala con ese codigo".into());
    };
    let (mut send, recv) = conn.open_bi().await.map_err(|e| e.to_string())?;
    write_frame(&mut send, hello).await?;
    let (out, queue) = mpsc::unbounded_channel();
    let peers = Peers::default();
    peers.lock().unwrap().insert(0, Peer { conn: conn.clone(), out, admit: None });
    let all = peers.clone();
    tokio::spawn(async move {
        let why = talk(0, conn.clone(), send, recv, queue, sink.clone()).await;
        gone(0, &conn, why, &all, &sink).await;
    });
    Ok(Room { endpoint, peers })
}

/// The settings used over the internet: find by key, direct when possible, relayed when not.
pub fn internet() -> iroh::endpoint::Builder {
    Endpoint::builder(presets::N0)
}

impl Room {
    pub fn admit(&self, id: u32) {
        if let Some(open) = self.peers.lock().unwrap().get_mut(&id).and_then(|p| p.admit.take()) {
            let _ = open.send(());
        }
    }

    /// Queues a message for those who are inside.
    pub fn send(&self, to: &[u32], bytes: &[u8]) {
        let all = self.peers.lock().unwrap();
        for p in to.iter().filter_map(|id| all.get(id)).filter(|p| p.admit.is_none()) {
            let _ = p.out.send(bytes.to_vec());
        }
    }

    pub fn expel(&self, id: u32, why: &str) {
        if let Some(p) = self.peers.lock().unwrap().remove(&id) {
            p.conn.close(1u32.into(), why.as_bytes());
        }
    }

    pub async fn leave(self) {
        for (_, p) in self.peers.lock().unwrap().drain() {
            p.conn.close(1u32.into(), b"cerrada");
        }
        self.endpoint.close().await;
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use iroh::RelayMode;
    use std::sync::mpsc::{channel, Receiver};

    /// No internet in tests: no relays, dialed straight at this machine.
    fn local() -> iroh::endpoint::Builder {
        Endpoint::builder(presets::Minimal).relay_mode(RelayMode::Disabled)
    }

    fn listen() -> (Sink, Receiver<Vec<u8>>) {
        let (tx, rx) = channel();
        let tx = Mutex::new(tx);
        (Arc::new(move |e| { let _ = tx.lock().unwrap().send(e); }), rx)
    }

    async fn next(rx: &Receiver<Vec<u8>>) -> (u8, u32, Vec<u8>) {
        for _ in 0..500 {
            if let Ok(e) = rx.try_recv() {
                return (e[0], u32::from_le_bytes(e[1..5].try_into().unwrap()), e[5..].to_vec());
            }
            tokio::time::sleep(Duration::from_millis(20)).await;
        }
        panic!("no event");
    }

    fn address(room: &Room, code: &str) -> EndpointAddr {
        let port = room.endpoint.bound_sockets()[0].port();
        EndpointAddr::new(key(code).unwrap().public()).with_ip_addr(([127, 0, 0, 1], port).into())
    }

    #[test]
    fn only_eight_digits_make_a_key() {
        assert!(key("48217093").is_ok());
        assert_eq!(key("48217093").unwrap().public(), key("48217093").unwrap().public());
        assert_ne!(key("48217093").unwrap().public(), key("48217094").unwrap().public());
        for bad in ["", "1234567", "123456789", "1234567a"] {
            assert!(key(bad).is_err(), "{bad}");
        }
    }

    #[tokio::test(flavor = "multi_thread")]
    async fn nothing_passes_until_admitted() {
        let code = "48217093";
        let (host_sink, at_host) = listen();
        let (guest_sink, at_guest) = listen();
        let room = host(code, local(), host_sink).await.unwrap();
        let guest = join(code, b"soy Ana", local(), Some(address(&room, code)), guest_sink).await.unwrap();
        let (kind, ana, hello) = next(&at_host).await;
        assert_eq!((kind, hello.as_slice()), (KNOCK, &b"soy Ana"[..]));

        guest.send(&[0], b"antes de tiempo");
        room.send(&[ana], b"secreto");
        tokio::time::sleep(Duration::from_millis(300)).await;
        assert!(at_host.try_recv().is_err(), "read before being admitted");
        assert!(at_guest.try_recv().is_err(), "sent before being admitted");

        room.admit(ana);
        assert_eq!(next(&at_host).await, (MESSAGE, ana, b"antes de tiempo".to_vec()));
        room.send(&[ana], b"bienvenida");
        assert_eq!(next(&at_guest).await, (MESSAGE, 0, b"bienvenida".to_vec()));
        let big = vec![7; 3 * 1024 * 1024];
        guest.send(&[0], &big);
        assert_eq!(next(&at_host).await.2.len(), big.len());

        room.expel(ana, "expulsado");
        let (kind, peer, why) = next(&at_guest).await;
        assert_eq!((kind, peer), (GONE, 0));
        assert!(String::from_utf8_lossy(&why).contains("expulsado"), "why: {}", String::from_utf8_lossy(&why));
        guest.leave().await;
        room.leave().await;
    }

    #[tokio::test(flavor = "multi_thread")]
    async fn a_rejected_visitor_learns_why() {
        let code = "33334444";
        let (host_sink, at_host) = listen();
        let (guest_sink, at_guest) = listen();
        let room = host(code, local(), host_sink).await.unwrap();
        let guest = join(code, b"hola", local(), Some(address(&room, code)), guest_sink).await.unwrap();
        let (_, id, _) = next(&at_host).await;
        room.expel(id, "rechazado");
        let (kind, _, why) = next(&at_guest).await;
        assert_eq!(kind, GONE);
        assert!(String::from_utf8_lossy(&why).contains("rechazado"), "why: {}", String::from_utf8_lossy(&why));
        guest.leave().await;
        room.leave().await;
    }

    #[tokio::test(flavor = "multi_thread")]
    #[ignore = "needs the internet"]
    async fn found_by_code_alone() {
        let code = format!("{:08}", std::process::id() % 100_000_000);
        let (host_sink, at_host) = listen();
        let (guest_sink, _at_guest) = listen();
        let room = host(&code, internet(), host_sink).await.unwrap();
        room.endpoint.online().await;
        tokio::time::sleep(Duration::from_secs(3)).await;
        let guest = join(&code, b"hola", internet(), None, guest_sink).await.unwrap();
        assert_eq!(next(&at_host).await.0, KNOCK);
        guest.leave().await;
        room.leave().await;
    }

    #[tokio::test(flavor = "multi_thread")]
    async fn leaving_is_noticed() {
        let code = "11112222";
        let (host_sink, at_host) = listen();
        let (guest_sink, _at_guest) = listen();
        let room = host(code, local(), host_sink).await.unwrap();
        let guest = join(code, b"hola", local(), Some(address(&room, code)), guest_sink).await.unwrap();
        let (_, id, _) = next(&at_host).await;
        room.admit(id);
        guest.leave().await;
        let (kind, peer, _) = next(&at_host).await;
        assert_eq!((kind, peer), (GONE, id));
        room.leave().await;
    }
}
