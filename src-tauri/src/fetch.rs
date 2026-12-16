use std::net::IpAddr;
use url::{Host, Url};

pub const MAX_BYTES: usize = 30 * 1024 * 1024;

fn public_ip(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(v) => !(v.is_private() || v.is_loopback() || v.is_link_local() || v.is_unspecified()),
        IpAddr::V6(v) => {
            let first = v.segments()[0];
            !(v.is_loopback() || v.is_unspecified() || (first & 0xfe00) == 0xfc00 || (first & 0xffc0) == 0xfe80 || v.to_ipv4_mapped().is_some())
        }
    }
}

/// http(s) links to public hosts only.
pub fn allowed(url: &Url) -> bool {
    matches!(url.scheme(), "http" | "https")
        && match url.host() {
            Some(Host::Domain(d)) => d.contains('.') && !d.ends_with(".local") && !d.ends_with(".localhost"),
            Some(Host::Ipv4(ip)) => public_ip(ip.into()),
            Some(Host::Ipv6(ip)) => public_ip(ip.into()),
            None => false,
        }
}

pub async fn download(link: &str, referer: &str) -> Result<Vec<u8>, String> {
    let url = Url::parse(link).map_err(|e| e.to_string())?;
    if !allowed(&url) {
        return Err("direccion no permitida".into());
    }
    let client = reqwest::Client::builder()
        .user_agent("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")
        .timeout(std::time::Duration::from_secs(20))
        .redirect(reqwest::redirect::Policy::custom(|a| {
            if a.previous().len() < 5 && allowed(a.url()) { a.follow() } else { a.stop() }
        }))
        .build()
        .map_err(|e| e.to_string())?;
    let mut request = client.get(url);
    if referer.starts_with("http") {
        request = request.header("Referer", referer);
    }
    let mut response = request.send().await.and_then(|r| r.error_for_status()).map_err(|e| e.to_string())?;
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|e| e.to_string())? {
        if bytes.len() + chunk.len() > MAX_BYTES {
            return Err("imagen demasiado grande".into());
        }
        bytes.extend_from_slice(&chunk);
    }
    crate::storage::image_ext(&bytes).ok_or("no es una imagen")?;
    Ok(bytes)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_public_web_links() {
        let ok = |s: &str| allowed(&Url::parse(s).unwrap());
        assert!(ok("https://i.pinimg.com/originals/a.jpg"));
        for bad in ["file:///c:/x", "data:image/png;base64,AA", "http://localhost/a", "http://127.0.0.1/a",
                    "http://192.168.1.1/a", "http://2130706433/a", "http://[::1]/a", "http://nas.local/a"] {
            assert!(!ok(bad), "{bad}");
        }
    }
}
