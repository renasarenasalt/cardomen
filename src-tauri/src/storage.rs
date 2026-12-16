use std::{fs, io, path::{Path, PathBuf}};

/// File extension of a supported image, judged by its first bytes.
pub fn image_ext(b: &[u8]) -> Option<&'static str> {
    match b {
        [0x89, b'P', b'N', b'G', ..] => Some("png"),
        [0xff, 0xd8, 0xff, ..] => Some("jpg"),
        [b'G', b'I', b'F', b'8', ..] => Some("gif"),
        [b'R', b'I', b'F', b'F', _, _, _, _, b'W', b'E', b'B', b'P', ..] => Some("webp"),
        _ => None,
    }
}

/// Extension of any file the library keeps, judged by its first bytes.
pub fn media_ext(b: &[u8]) -> Option<&'static str> {
    if let Some(ext) = image_ext(b) {
        return Some(ext);
    }
    match b {
        [_, _, _, _, b'f', b't', b'y', b'p', b'M', b'4', b'A', ..] => Some("m4a"),
        [_, _, _, _, b'f', b't', b'y', b'p', b'q', b't', ..] => Some("mov"),
        [_, _, _, _, b'f', b't', b'y', b'p', ..] => Some("mp4"),
        [0x1a, 0x45, 0xdf, 0xa3, ..] => Some("webm"),
        [b'R', b'I', b'F', b'F', _, _, _, _, b'W', b'A', b'V', b'E', ..] => Some("wav"),
        [b'I', b'D', b'3', ..] | [0xff, 0xfb, ..] | [0xff, 0xf3, ..] | [0xff, 0xf2, ..] => Some("mp3"),
        [b'O', b'g', b'g', b'S', ..] => Some("ogg"),
        [b'f', b'L', b'a', b'C', ..] => Some("flac"),
        [b'%', b'P', b'D', b'F', ..] => Some("pdf"),
        _ => None,
    }
}

/// An export keeps the person's name for it, without anything that could leave the folder.
pub fn export_name(name: &str) -> String {
    let clean: String = name.chars().map(|c| if c.is_control() || "<>:\"/\\|?*".contains(c) { ' ' } else { c }).collect();
    let clean = clean.trim_start_matches(|c: char| c == '.' || c.is_whitespace()).trim_end();
    if clean.is_empty() { "exportado".into() } else { clean.chars().take(120).collect() }
}

/// Accepts a bare file name only, never a path.
pub fn safe_name(name: &str) -> bool {
    !name.is_empty() && !name.starts_with('.') && name.chars().all(|c| c.is_ascii_alphanumeric() || "-._".contains(c))
}

pub fn write_atomic(path: &Path, bytes: &[u8]) -> io::Result<()> {
    let dir = path.parent().ok_or(io::ErrorKind::InvalidInput)?;
    fs::create_dir_all(dir)?;
    let mut part = PathBuf::from(path);
    part.as_mut_os_string().push(".part");
    fs::write(&part, bytes)?;
    fs::rename(&part, path)
}

/// The library was once called "App de referencias". It is renamed, never copied
/// or deleted; if that is not possible the old folder keeps being used.
pub fn library_dir(pictures: &Path) -> PathBuf {
    let (now, before) = (pictures.join("Cardomen"), pictures.join("App de referencias"));
    if !before.exists() || now.join("canvases").exists() || fs::rename(&before, &now).is_ok() {
        now
    } else {
        before
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn pictures(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("cardomen-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn the_old_library_is_renamed_with_everything_in_it() {
        let dir = pictures("rename");
        fs::create_dir_all(dir.join("App de referencias/canvases")).unwrap();
        fs::write(dir.join("App de referencias/canvases/a.json"), "{}").unwrap();
        assert_eq!(library_dir(&dir), dir.join("Cardomen"));
        assert_eq!(fs::read_to_string(dir.join("Cardomen/canvases/a.json")).unwrap(), "{}");
        assert!(!dir.join("App de referencias").exists());
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn a_folder_that_is_in_the_way_does_not_hide_the_library() {
        let dir = pictures("taken");
        fs::create_dir_all(dir.join("App de referencias/canvases")).unwrap();
        fs::create_dir_all(dir.join("Cardomen")).unwrap();
        fs::write(dir.join("Cardomen/foto.png"), "x").unwrap();
        assert_eq!(library_dir(&dir), dir.join("App de referencias"));
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn a_new_install_uses_the_new_name() {
        let dir = pictures("fresh");
        assert_eq!(library_dir(&dir), dir.join("Cardomen"));
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn detects_images_by_content() {
        assert_eq!(image_ext(b"\x89PNG\r\n\x1a\n"), Some("png"));
        assert_eq!(image_ext(b"RIFF\0\0\0\0WEBPVP8 "), Some("webp"));
        assert_eq!(image_ext(b"<html>"), None);
    }

    #[test]
    fn detects_other_media() {
        assert_eq!(media_ext(b"%PDF-1.7"), Some("pdf"));
        assert_eq!(media_ext(b"\0\0\0\x20ftypisom"), Some("mp4"));
        assert_eq!(media_ext(b"ID3\x04"), Some("mp3"));
        assert_eq!(media_ext(b"MZ\x90"), None);
    }

    #[test]
    fn export_names_cannot_leave_the_folder() {
        assert_eq!(export_name("..\\..\\x.png"), "x.png");
        assert_eq!(export_name("a/b:c.pdf"), "a b c.pdf");
        assert_eq!(export_name("  "), "exportado");
    }

    #[test]
    fn rejects_paths_as_names() {
        assert!(safe_name("a1-b.png"));
        for bad in ["", "..", "../x", "a/b", "a\\b", "C:x"] {
            assert!(!safe_name(bad), "{bad}");
        }
    }

    #[test]
    fn replaces_a_file_without_leftovers() {
        let dir = std::env::temp_dir().join(format!("refs-test-{}", std::process::id()));
        let file = dir.join("c.json");
        write_atomic(&file, b"one").unwrap();
        write_atomic(&file, b"two").unwrap();
        assert_eq!(fs::read(&file).unwrap(), b"two");
        assert_eq!(fs::read_dir(&dir).unwrap().count(), 1);
        fs::remove_dir_all(dir).unwrap();
    }
}
