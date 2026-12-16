//! The background removal model: downloaded once, checked, then read from disk.
use sha2::{Digest, Sha256};
use std::{fs, io::Write, path::Path};

/// IS-Net general use, as published by the rembg project.
const URL: &str = "https://github.com/danielgatis/rembg/releases/download/v0.0.0/isnet-general-use.onnx";
const SIZE: u64 = 178_648_008;
const SHA256: &str = "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a";

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

fn ready(path: &Path) -> bool {
    fs::metadata(path).is_ok_and(|m| m.len() == SIZE)
}

pub async fn ensure(path: &Path, progress: impl Fn(u8)) -> Result<(), String> {
    if ready(path) {
        return Ok(());
    }
    let folder = path.parent().ok_or("ruta invalida")?;
    fs::create_dir_all(folder).map_err(|e| e.to_string())?;
    let part = path.with_extension("part");
    let mut response = reqwest::Client::builder()
        .connect_timeout(std::time::Duration::from_secs(20))
        .https_only(true)
        .build()
        .map_err(|e| e.to_string())?
        .get(URL)
        .send()
        .await
        .and_then(|r| r.error_for_status())
        .map_err(|e| format!("no se pudo descargar el modelo: {e}"))?;
    let mut file = fs::File::create(&part).map_err(|e| e.to_string())?;
    let (mut hash, mut done, mut told) = (Sha256::new(), 0u64, 0u8);
    while let Some(chunk) = response.chunk().await.map_err(|e| format!("se corto la descarga: {e}"))? {
        done += chunk.len() as u64;
        if done > SIZE {
            break;
        }
        hash.update(&chunk);
        file.write_all(&chunk).map_err(|e| e.to_string())?;
        let percent = (done * 100 / SIZE) as u8;
        if percent != told {
            told = percent;
            progress(percent);
        }
    }
    drop(file);
    if done != SIZE || hex(&hash.finalize()) != SHA256 {
        let _ = fs::remove_file(&part);
        return Err("el modelo descargado no es el esperado".into());
    }
    fs::rename(&part, path).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Downloads the real model (178 MB): `cargo test -- --ignored`.
    #[test]
    #[ignore = "needs the network"]
    fn downloads_and_checks_the_model() {
        let path = std::env::temp_dir().join("app-referencias-test").join("model.onnx");
        let mut last = 0;
        tauri::async_runtime::block_on(async {
            let seen = std::sync::atomic::AtomicU8::new(0);
            ensure(&path, |p| seen.store(p, std::sync::atomic::Ordering::Relaxed)).await.unwrap();
            last = seen.into_inner();
        });
        assert_eq!((last, fs::metadata(&path).unwrap().len()), (100, SIZE));
        fs::remove_file(&path).unwrap();
    }
}
