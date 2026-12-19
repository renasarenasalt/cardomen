// No console window in release builds on Windows.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod browser;
mod fetch;
#[cfg(windows)]
mod icon;
mod model;
mod room;
mod storage;

use sha2::{Digest, Sha256};
use std::{fs, path::PathBuf};
use tauri::{ipc, AppHandle, Manager};

/// Where the person moved the library to, if they did. One line of text in the config folder.
fn chosen_location(app: &AppHandle) -> Option<PathBuf> {
    let file = app.path().app_config_dir().ok()?.join("ubicacion.txt");
    let text = fs::read_to_string(file).ok()?;
    let path = PathBuf::from(text.trim());
    (path.is_absolute() && path.is_dir()).then_some(path)
}

fn library(app: &AppHandle) -> Result<PathBuf, String> {
    // Decided once, so two commands cannot race over the rename.
    static DIR: std::sync::OnceLock<PathBuf> = std::sync::OnceLock::new();
    if let Some(dir) = DIR.get() {
        return Ok(dir.clone());
    }
    let dir = match chosen_location(app) {
        Some(dir) => dir,
        None => storage::library_dir(&app.path().picture_dir().map_err(|e| e.to_string())?),
    };
    Ok(DIR.get_or_init(|| dir).clone())
}

fn doc_file(app: &AppHandle, name: &str) -> Result<PathBuf, String> {
    if !storage::safe_name(name) {
        return Err("nombre no valido".into());
    }
    Ok(library(app)?.join("canvases").join(format!("{name}.json")))
}

#[tauri::command]
fn read_doc(app: AppHandle, name: String) -> Result<Option<String>, String> {
    match fs::read_to_string(doc_file(&app, &name)?) {
        Ok(text) => Ok(Some(text)),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
fn write_doc(app: AppHandle, name: String, text: String) -> Result<(), String> {
    storage::write_atomic(&doc_file(&app, &name)?, text.as_bytes()).map_err(|e| e.to_string())
}

/// Keeps a damaged file under another name instead of overwriting it.
#[tauri::command]
fn set_aside_doc(app: AppHandle, name: String) -> Result<String, String> {
    let path = doc_file(&app, &name)?;
    let stamp = std::time::UNIX_EPOCH.elapsed().map_err(|e| e.to_string())?.as_secs();
    let aside = path.with_file_name(format!("{name}-danado-{stamp}.json"));
    fs::rename(&path, &aside).map_err(|e| e.to_string())?;
    Ok(aside.display().to_string())
}

/// A deleted canvas goes to a trash folder, so it can be recovered by hand.
#[tauri::command]
fn trash_doc(app: AppHandle, name: String) -> Result<(), String> {
    let path = doc_file(&app, &name)?;
    if !path.exists() {
        return Ok(());
    }
    let stamp = std::time::UNIX_EPOCH.elapsed().map_err(|e| e.to_string())?.as_secs();
    let trash = library(&app)?.join("papelera");
    fs::create_dir_all(&trash).map_err(|e| e.to_string())?;
    fs::rename(&path, trash.join(format!("{name}-{stamp}.json"))).map_err(|e| e.to_string())
}

/// The files in papelera/ that belong to a canvas: `<name>-<seconds>.json`, newest last.
fn trashed_docs(app: &AppHandle, name: &str) -> Result<Vec<PathBuf>, String> {
    if !storage::safe_name(name) {
        return Err("nombre no valido".into());
    }
    let prefix = format!("{name}-");
    let mut found: Vec<(u64, PathBuf)> = fs::read_dir(library(app)?.join("papelera")).into_iter().flatten().flatten()
        .filter_map(|e| {
            let file = e.file_name().to_string_lossy().into_owned();
            let stamp = file.strip_prefix(&prefix)?.strip_suffix(".json")?.parse::<u64>().ok()?;
            Some((stamp, e.path()))
        })
        .collect();
    found.sort();
    Ok(found.into_iter().map(|(_, p)| p).collect())
}

/// Brings a deleted canvas back from the trash folder.
#[tauri::command]
fn restore_doc(app: AppHandle, name: String) -> Result<(), String> {
    let newest = trashed_docs(&app, &name)?.pop().ok_or("ya no esta en la papelera")?;
    let target = doc_file(&app, &name)?;
    if target.exists() {
        return Err("ya existe un canvas con ese nombre".into());
    }
    fs::create_dir_all(target.parent().ok_or("ruta no valida")?).map_err(|e| e.to_string())?;
    fs::rename(newest, target).map_err(|e| e.to_string())
}

/// Deletes the trashed copies of a canvas for good.
#[tauri::command]
fn purge_doc(app: AppHandle, name: String) -> Result<(), String> {
    for file in trashed_docs(&app, &name)? {
        fs::remove_file(file).map_err(|e| e.to_string())?;
    }
    Ok(())
}

/// Saves a pasted or dropped file and returns its file name.
#[tauri::command]
fn save_image(app: AppHandle, request: ipc::Request<'_>) -> Result<String, String> {
    let ipc::InvokeBody::Raw(bytes) = request.body() else { return Err("sin datos".into()) };
    let ext = storage::media_ext(bytes).ok_or("tipo de archivo no reconocido")?;
    let name = format!("{:x}.{ext}", Sha256::digest(bytes));
    storage::write_atomic(&library(&app)?.join("imagenes").join(&name), bytes).map_err(|e| e.to_string())?;
    Ok(name)
}

#[tauri::command]
fn read_image(app: AppHandle, name: String) -> Result<ipc::Response, String> {
    if !storage::safe_name(&name) {
        return Err("nombre no valido".into());
    }
    fs::read(library(&app)?.join("imagenes").join(name)).map(ipc::Response::new).map_err(|e| e.to_string())
}

fn thumb_file(app: &AppHandle, key: &str) -> Result<PathBuf, String> {
    let cache = app.path().app_cache_dir().map_err(|e| e.to_string())?.join("miniaturas");
    Ok(cache.join(format!("{:x}", Sha256::digest(key.as_bytes()))))
}

/// The small copy of a picture; empty when there is none yet.
#[tauri::command]
fn read_thumb(app: AppHandle, key: String) -> Result<ipc::Response, String> {
    Ok(ipc::Response::new(fs::read(thumb_file(&app, &key)?).unwrap_or_default()))
}

#[tauri::command]
fn save_thumb(app: AppHandle, request: ipc::Request<'_>) -> Result<(), String> {
    let ipc::InvokeBody::Raw(bytes) = request.body() else { return Err("sin datos".into()) };
    let key = request.headers().get("key").and_then(|v| v.to_str().ok()).ok_or("sin clave")?;
    storage::image_ext(bytes).ok_or("no es una imagen")?;
    storage::write_atomic(&thumb_file(&app, key)?, bytes).map_err(|e| e.to_string())
}

/// Writes an export under exportados/, never over an earlier one.
#[tauri::command]
fn save_export(app: AppHandle, request: ipc::Request<'_>) -> Result<String, String> {
    let ipc::InvokeBody::Raw(bytes) = request.body() else { return Err("sin datos".into()) };
    let raw = request.headers().get("name").and_then(|v| v.to_str().ok()).ok_or("sin nombre")?;
    let name = storage::export_name(&url::form_urlencoded::parse(format!("n={}", raw.replace('+', "%2B")).as_bytes())
        .next().map(|(_, v)| v.into_owned()).unwrap_or_default());
    let dir = library(&app)?.join("exportados");
    let (stem, ext) = name.rsplit_once('.').unwrap_or((&name, "bin"));
    let mut path = dir.join(&name);
    let mut n = 2;
    while path.exists() {
        path = dir.join(format!("{stem} {n}.{ext}"));
        n += 1;
    }
    storage::write_atomic(&path, bytes).map_err(|e| e.to_string())?;
    Ok(path.display().to_string())
}

/// Opens the file explorer on an export. Only paths inside our folder.
#[tauri::command]
fn show_in_folder(app: AppHandle, path: String) -> Result<(), String> {
    let path = PathBuf::from(path);
    if !path.starts_with(library(&app)?.join("exportados")) || !path.exists() {
        return Err("ruta no valida".into());
    }
    #[cfg(windows)]
    let opened = std::process::Command::new("explorer").arg(format!("/select,{}", path.display())).spawn();
    #[cfg(target_os = "macos")]
    let opened = std::process::Command::new("open").arg("-R").arg(&path).spawn();
    #[cfg(all(not(windows), not(target_os = "macos")))]
    let opened = std::process::Command::new("xdg-open").arg(path.parent().ok_or("ruta no valida")?).spawn();
    opened.map(|_| ()).map_err(|e| e.to_string())
}

/// A linked image: from the cache, or downloaded and cached.
#[tauri::command]
async fn fetch_image(app: AppHandle, url: String, page: String) -> Result<ipc::Response, String> {
    let cache = app.path().app_cache_dir().map_err(|e| e.to_string())?.join("enlaces");
    let file = cache.join(format!("{:x}", Sha256::digest(url.as_bytes())));
    if let Ok(bytes) = fs::read(&file) {
        return Ok(ipc::Response::new(bytes));
    }
    let bytes = fetch::download(&url, &page).await?;
    storage::write_atomic(&file, &bytes).map_err(|e| e.to_string())?;
    Ok(ipc::Response::new(bytes))
}

#[tauri::command]
async fn bg_model(app: tauri::AppHandle, on_progress: tauri::ipc::Channel<u8>) -> Result<tauri::ipc::Response, String> {
    let path = app.path().app_data_dir().map_err(|e| e.to_string())?.join("models").join("isnet-general-use.onnx");
    model::ensure(&path, |percent| {
        let _ = on_progress.send(percent);
    })
    .await?;
    std::fs::read(&path).map(tauri::ipc::Response::new).map_err(|e| e.to_string())
}

/// The room this window is in, hosting or visiting.
#[derive(Default)]
struct Shared {
    room: tokio::sync::Mutex<Option<room::Room>>,
    /// Goes up on every start or leave, so a slow attempt given up on is thrown away.
    turn: std::sync::atomic::AtomicU64,
}

impl Shared {
    fn next(&self) -> u64 {
        self.turn.fetch_add(1, std::sync::atomic::Ordering::SeqCst) + 1
    }

    async fn keep(&self, turn: u64, made: room::Room) -> Result<(), String> {
        let mut slot = self.room.lock().await;
        if self.turn.load(std::sync::atomic::Ordering::SeqCst) != turn {
            made.leave().await;
            return Err("cancelado".into());
        }
        if let Some(old) = slot.replace(made) {
            old.leave().await;
        }
        Ok(())
    }
}

fn to_window(on_event: ipc::Channel<ipc::InvokeResponseBody>) -> room::Sink {
    std::sync::Arc::new(move |bytes| {
        let _ = on_event.send(ipc::InvokeResponseBody::Raw(bytes));
    })
}

#[tauri::command]
async fn room_host(shared: tauri::State<'_, Shared>, code: String, on_event: ipc::Channel<ipc::InvokeResponseBody>) -> Result<(), String> {
    let turn = shared.next();
    let made = room::host(&code, room::internet(), to_window(on_event)).await?;
    shared.keep(turn, made).await
}

#[tauri::command]
async fn room_join(shared: tauri::State<'_, Shared>, code: String, hello: String, on_event: ipc::Channel<ipc::InvokeResponseBody>) -> Result<(), String> {
    let turn = shared.next();
    let made = room::join(&code, hello.as_bytes(), room::internet(), None, to_window(on_event)).await?;
    shared.keep(turn, made).await
}

#[tauri::command]
async fn room_admit(shared: tauri::State<'_, Shared>, peer: u32) -> Result<(), String> {
    if let Some(r) = shared.room.lock().await.as_ref() {
        r.admit(peer);
    }
    Ok(())
}

#[tauri::command]
async fn room_expel(shared: tauri::State<'_, Shared>, peer: u32, why: String) -> Result<(), String> {
    if let Some(r) = shared.room.lock().await.as_ref() {
        r.expel(peer, &why);
    }
    Ok(())
}

/// The message is the raw body; the header `to` lists who gets it.
#[tauri::command]
async fn room_send(shared: tauri::State<'_, Shared>, request: ipc::Request<'_>) -> Result<(), String> {
    let ipc::InvokeBody::Raw(bytes) = request.body() else { return Err("sin datos".into()) };
    if bytes.len() > room::MAX_FRAME {
        return Err("mensaje demasiado grande".into());
    }
    let to: Vec<u32> = request.headers().get("to").and_then(|v| v.to_str().ok()).ok_or("sin destino")?
        .split(',').filter_map(|n| n.parse().ok()).collect();
    if let Some(r) = shared.room.lock().await.as_ref() {
        r.send(&to, bytes);
    }
    Ok(())
}

#[tauri::command]
async fn room_leave(shared: tauri::State<'_, Shared>) -> Result<(), String> {
    shared.next();
    if let Some(r) = shared.room.lock().await.take() {
        r.leave().await;
    }
    Ok(())
}

#[tauri::command]
fn library_path(app: AppHandle) -> Result<String, String> {
    Ok(library(&app)?.display().to_string())
}

/// One thing of a folder, as the window knows it.
#[derive(serde::Deserialize)]
struct FolderItem {
    /// The stored file in imagenes/, or empty for a note.
    stored: String,
    /// The name it gets in the folder.
    title: String,
    /// The text of a note.
    text: Option<String>,
}

/// Where a kind of thing is filed inside a folder: pictures and gifs, videos, audio, documents.
fn kind_dir(name: &str, note: bool) -> &'static str {
    let ext = name.rsplit('.').next().unwrap_or("").to_ascii_lowercase();
    match ext.as_str() {
        _ if note => "Documentos",
        "png" | "jpg" | "jpeg" | "gif" | "webp" => "Imagenes",
        "mp4" | "webm" | "mov" => "Videos",
        "m4a" | "mp3" | "wav" | "ogg" | "flac" => "Audio",
        _ => "Documentos",
    }
}

/// Makes the real folder of a library folder on disk and returns its path. Files are linked to the stored
/// copy (or copied when the disk cannot link), so nothing takes more room and nothing is moved.
#[tauri::command]
fn library_folder(app: AppHandle, folder: String, items: Vec<FolderItem>) -> Result<String, String> {
    let root = library(&app)?.join("Carpetas").join(storage::export_name(&folder));
    fs::create_dir_all(&root).map_err(|e| e.to_string())?;
    let store = library(&app)?.join("imagenes");
    for item in items {
        let note = item.text.is_some();
        if !note && !storage::safe_name(&item.stored) {
            continue;
        }
        let ext = item.stored.rsplit_once('.').map(|(_, e)| e.to_string());
        let ext = if note { "md".to_string() } else { ext.unwrap_or_default() };
        let stem: String = storage::export_name(&item.title).trim_end_matches(&format!(".{ext}")[..]).chars().take(80).collect();
        let dir = root.join(kind_dir(&item.stored, note));
        fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
        let name = if ext.is_empty() { stem.clone() } else { format!("{stem}.{ext}") };
        let target = dir.join(&name);
        if note {
            // A note is rewritten every time, so edits show up.
            storage::write_atomic(&target, item.text.unwrap_or_default().as_bytes()).map_err(|e| e.to_string())?;
            continue;
        }
        let source = store.join(&item.stored);
        if target.exists() || !source.exists() {
            continue;
        }
        if fs::hard_link(&source, &target).is_err() {
            fs::copy(&source, &target).map_err(|e| e.to_string())?;
        }
    }
    Ok(root.display().to_string())
}

/// Opens a folder in the file explorer. Only folders inside the library.
#[tauri::command]
fn open_path(app: AppHandle, path: String) -> Result<(), String> {
    let path = PathBuf::from(path);
    let base = library(&app)?;
    let inside = path.canonicalize().ok().zip(base.canonicalize().ok()).is_some_and(|(p, b)| p.starts_with(b));
    if !inside || !path.is_dir() {
        return Err("ruta no valida".into());
    }
    #[cfg(windows)]
    let opened = std::process::Command::new("explorer").arg(&path).spawn();
    #[cfg(target_os = "macos")]
    let opened = std::process::Command::new("open").arg(&path).spawn();
    #[cfg(all(not(windows), not(target_os = "macos")))]
    let opened = std::process::Command::new("xdg-open").arg(&path).spawn();
    opened.map(|_| ()).map_err(|e| e.to_string())
}

fn copy_tree(from: &std::path::Path, to: &std::path::Path) -> std::io::Result<()> {
    fs::create_dir_all(to)?;
    for entry in fs::read_dir(from)? {
        let entry = entry?;
        let target = to.join(entry.file_name());
        if entry.file_type()?.is_dir() {
            copy_tree(&entry.path(), &target)?;
        } else {
            fs::copy(entry.path(), target)?;
        }
    }
    Ok(())
}

/// Moves the whole library into `<parent>/Cardomen` and remembers it. The old folder is deleted only
/// after everything was copied; the window restarts so every command sees the new place.
#[tauri::command]
fn move_library(app: AppHandle, parent: String) -> Result<String, String> {
    let parent = PathBuf::from(parent.trim());
    if !parent.is_absolute() || !parent.is_dir() {
        return Err("La carpeta no existe. Escribe una ruta completa de una carpeta que ya exista.".into());
    }
    let from = library(&app)?;
    let to = parent.join("Cardomen");
    if to == from {
        return Err("La biblioteca ya está ahí.".into());
    }
    if to.starts_with(&from) {
        return Err("No se puede mover dentro de sí misma.".into());
    }
    if to.exists() && fs::read_dir(&to).map_err(|e| e.to_string())?.next().is_some() {
        return Err("Ya hay una carpeta Cardomen con archivos en ese lugar.".into());
    }
    if fs::rename(&from, &to).is_err() {
        copy_tree(&from, &to).map_err(|e| e.to_string())?;
        fs::remove_dir_all(&from).map_err(|e| e.to_string())?;
    }
    let config = app.path().app_config_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&config).map_err(|e| e.to_string())?;
    storage::write_atomic(&config.join("ubicacion.txt"), to.display().to_string().as_bytes()).map_err(|e| e.to_string())?;
    Ok(to.display().to_string())
}

/// What the person's menus look like, drawn by the window and shown in the Mac menu bar.
#[derive(serde::Deserialize)]
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
struct MenuSpec {
    label: String,
    id: Option<String>,
    sub: Option<Vec<Option<MenuSpec>>>,
    disabled: Option<bool>,
}

#[cfg(target_os = "macos")]
fn spec_submenu(app: &tauri::AppHandle, spec: &MenuSpec) -> tauri::Result<tauri::menu::Submenu<tauri::Wry>> {
    use tauri::menu::{MenuItem, PredefinedMenuItem, Submenu};
    let menu = Submenu::new(app, &spec.label, true)?;
    for entry in spec.sub.iter().flatten() {
        match entry {
            None => menu.append(&PredefinedMenuItem::separator(app)?)?,
            Some(MenuSpec { sub: Some(_), .. }) => menu.append(&spec_submenu(app, entry.as_ref().unwrap())?)?,
            Some(item) => {
                let id = item.id.clone().unwrap_or_default();
                // Only Settings gets a key: the canvas handles the rest of the keys itself.
                let accel = (id == "ajustes").then_some("CmdOrCtrl+,");
                menu.append(&MenuItem::with_id(app, id, &item.label, !item.disabled.unwrap_or(false), accel)?)?;
            }
        }
    }
    Ok(menu)
}

/// Replaces the Mac menu bar: the fixed app, edit and window menus around the window's own menus.
#[tauri::command]
#[cfg_attr(not(target_os = "macos"), allow(unused_variables))]
fn set_native_menu(app: AppHandle, specs: Vec<MenuSpec>) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        use tauri::menu::{Menu, MenuItem, PredefinedMenuItem as Item, Submenu};
        let make = || -> tauri::Result<Menu<tauri::Wry>> {
            let sep = [Item::separator(&app)?, Item::separator(&app)?, Item::separator(&app)?, Item::separator(&app)?, Item::separator(&app)?];
            let program = Submenu::with_items(&app, "Cardomen", true, &[
                &Item::about(&app, Some("Acerca de Cardomen"), None)?,
                &MenuItem::with_id(&app, "actualizaciones", "Buscar actualizaciones…", true, None::<&str>)?,
                &sep[0],
                &MenuItem::with_id(&app, "ajustes", "Ajustes…", true, Some("CmdOrCtrl+,"))?,
                &sep[1],
                &Item::hide(&app, Some("Ocultar Cardomen"))?,
                &Item::hide_others(&app, Some("Ocultar otros"))?,
                &Item::show_all(&app, Some("Mostrar todo"))?,
                &sep[2],
                &Item::quit(&app, Some("Salir de Cardomen"))?,
            ])?;
            let edit = Submenu::with_items(&app, "Edición", true, &[
                &Item::cut(&app, Some("Cortar"))?, &Item::copy(&app, Some("Copiar"))?, &Item::paste(&app, Some("Pegar"))?,
            ])?;
            let window = Submenu::with_items(&app, "Ventana", true, &[
                &Item::minimize(&app, Some("Minimizar"))?, &Item::maximize(&app, Some("Zoom"))?, &sep[3],
                &Item::fullscreen(&app, Some("Pantalla completa"))?, &sep[4], &Item::close_window(&app, Some("Cerrar ventana"))?,
            ])?;
            let menu = Menu::new(&app)?;
            menu.append(&program)?;
            // File first, then Edit, then the rest, as every Mac app orders them.
            let mut own = specs.iter().map(|s| spec_submenu(&app, s)).collect::<tauri::Result<Vec<_>>>()?;
            if !own.is_empty() {
                menu.append(&own.remove(0))?;
            }
            menu.append(&edit)?;
            for submenu in &own {
                menu.append(submenu)?;
            }
            menu.append(&window)?;
            Ok(menu)
        };
        let menu = make().map_err(|e| e.to_string())?;
        app.set_menu(menu).map_err(|e| e.to_string())?;
    }
    Ok(())
}

/// The icon of the running app; the installed shortcut keeps its own.
#[tauri::command]
#[cfg_attr(not(windows), allow(unused_variables))]
fn app_icon(window: tauri::Window, rgba: Vec<u8>, size: i32) -> Result<(), String> {
    #[cfg(windows)]
    {
        let handle = window.hwnd().map_err(|e| e.to_string())?;
        icon::set(handle.0 as *mut std::ffi::c_void, rgba, size)?;
    }
    Ok(())
}

/// What the window has behind its frame right now: "glass", "vibrancy", "mica" or "none".
static EFFECT: std::sync::Mutex<&'static str> = std::sync::Mutex::new("none");
/// Lite mode: no window material, and the page drops blur, shadows and animation.
static LITE: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);

fn lite_file(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_config_dir().ok().map(|dir| dir.join("lite.txt"))
}

fn lite_saved(app: &AppHandle) -> bool {
    lite_file(app).and_then(|file| fs::read_to_string(file).ok()).is_some_and(|text| text.trim() == "1")
}

#[derive(serde::Serialize)]
struct Shell {
    platform: &'static str,
    lite: bool,
    effect: &'static str,
}

fn shell() -> Shell {
    Shell {
        platform: std::env::consts::OS,
        lite: LITE.load(std::sync::atomic::Ordering::Relaxed),
        effect: EFFECT.lock().map(|e| *e).unwrap_or("none"),
    }
}

/// Puts the system material behind the window, or takes it away. A system that refuses leaves it opaque.
fn apply_material(window: &tauri::WebviewWindow, on: bool) {
    #[allow(unused_assignments, unused_mut)]
    let mut effect: &'static str = "none";
    #[cfg(target_os = "macos")]
    {
        if on {
            effect = mac_effect(window);
        } else {
            let _ = window_vibrancy::clear_liquid_glass(window);
            let _ = window_vibrancy::clear_vibrancy(window);
        }
    }
    #[cfg(windows)]
    {
        if on {
            if window_vibrancy::apply_mica(window, None).is_ok() {
                effect = "mica";
            }
        } else {
            let _ = window_vibrancy::clear_mica(window);
        }
    }
    let _ = (window, on);
    if let Ok(mut now) = EFFECT.lock() {
        *now = effect;
    }
}

/// The platform, whether Lite is on and what the window has behind it, for the page to dress itself.
#[tauri::command]
fn shell_state() -> Shell {
    shell()
}

/// Turns Lite on or off while the app runs, and remembers it for the next start.
#[tauri::command]
fn set_lite(app: AppHandle, on: bool) -> Result<Shell, String> {
    let file = lite_file(&app).ok_or("sin carpeta de configuración")?;
    if let Some(dir) = file.parent() {
        fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    }
    fs::write(&file, if on { "1" } else { "0" }).map_err(|e| e.to_string())?;
    LITE.store(on, std::sync::atomic::Ordering::Relaxed);
    if let Some(window) = app.get_webview_window("main") {
        apply_material(&window, !on);
    }
    Ok(shell())
}

/// macOS 26 gets Liquid Glass (the regular style, which is public API); older versions get the usual
/// blurred vibrancy. If either fails the window stays opaque, which is how it looked before.
#[cfg(target_os = "macos")]
fn mac_effect(window: &tauri::WebviewWindow) -> &'static str {
    use window_vibrancy::{apply_liquid_glass, apply_vibrancy, LiquidGlassOptions, NSGlassEffectViewStyle, NSVisualEffectMaterial};
    if apply_liquid_glass(window, LiquidGlassOptions::new(NSGlassEffectViewStyle::Regular)).is_ok() {
        return "glass";
    }
    if apply_vibrancy(window, NSVisualEffectMaterial::UnderWindowBackground, None, None).is_ok() {
        return "vibrancy";
    }
    "none"
}

/// An empty unified toolbar: macOS then centers the traffic lights on the title bar by itself, at the right
/// height for the system it runs on, instead of at a position that is only right for one version.
#[cfg(target_os = "macos")]
fn mac_toolbar(window: &tauri::WebviewWindow) -> Option<()> {
    use objc2::{MainThreadMarker, MainThreadOnly};
    use objc2_app_kit::{NSTitlebarSeparatorStyle, NSToolbar, NSWindow, NSWindowCollectionBehavior, NSWindowToolbarStyle};
    use objc2_foundation::NSString;
    let mtm = MainThreadMarker::new()?;
    let raw: *mut NSWindow = window.ns_window().ok()?.cast();
    // SAFETY: the pointer is this window's live NSWindow, and this runs on the main thread.
    let ns = unsafe { raw.as_ref()? };
    let toolbar = NSToolbar::initWithIdentifier(NSToolbar::alloc(mtm), &NSString::from_str("cardomen"));
    ns.setToolbar(Some(&toolbar));
    ns.setToolbarStyle(NSWindowToolbarStyle::Unified);
    ns.setTitlebarSeparatorStyle(NSTitlebarSeparatorStyle::None);
    // The green button and View > Enter Full Screen need the window to say it can be a full-screen primary.
    let behavior = ns.collectionBehavior() & !(NSWindowCollectionBehavior::FullScreenNone | NSWindowCollectionBehavior::FullScreenAuxiliary);
    ns.setCollectionBehavior(behavior | NSWindowCollectionBehavior::FullScreenPrimary);
    Some(())
}

/// The menu bar a Mac app is expected to have. Undo, redo and select all are left out on purpose:
/// the canvas handles those keys itself, and a menu item would take them first.
fn native_menu(app: &tauri::AppHandle) -> tauri::Result<tauri::menu::Menu<tauri::Wry>> {
    use tauri::menu::{Menu, PredefinedMenuItem as Item, Submenu};
    let sep = Item::separator(app)?;
    let sep2 = Item::separator(app)?;
    let sep3 = Item::separator(app)?;
    let sep4 = Item::separator(app)?;
    let program = Submenu::with_items(app, "Cardomen", true, &[
        &Item::about(app, Some("Acerca de Cardomen"), None)?,
        &sep,
        &Item::hide(app, Some("Ocultar Cardomen"))?,
        &Item::hide_others(app, Some("Ocultar otros"))?,
        &Item::show_all(app, Some("Mostrar todo"))?,
        &sep2,
        &Item::quit(app, Some("Salir de Cardomen"))?,
    ])?;
    let edit = Submenu::with_items(app, "Edición", true, &[
        &Item::cut(app, Some("Cortar"))?,
        &Item::copy(app, Some("Copiar"))?,
        &Item::paste(app, Some("Pegar"))?,
    ])?;
    let window = Submenu::with_items(app, "Ventana", true, &[
        &Item::minimize(app, Some("Minimizar"))?,
        &Item::maximize(app, Some("Zoom"))?,
        &sep3,
        &Item::fullscreen(app, Some("Pantalla completa"))?,
        &sep4,
        &Item::close_window(app, Some("Cerrar ventana"))?,
    ])?;
    Menu::with_items(app, &[&program, &edit, &window])
}

fn main() {
    // WebKitGTK shows a blank window on some drivers (NVIDIA, Wayland) unless the DMABUF renderer is off.
    #[cfg(target_os = "linux")]
    if std::env::var_os("WEBKIT_DISABLE_DMABUF_RENDERER").is_none() {
        std::env::set_var("WEBKIT_DISABLE_DMABUF_RENDERER", "1");
    }
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .manage(Shared::default())
        .on_menu_event(|app, event| {
            use tauri::Emitter;
            let _ = app.emit("native-menu", event.id().0.clone());
        })
        .setup(|_app| {
            if cfg!(target_os = "macos") {
                if let Ok(menu) = native_menu(_app.handle()) {
                    let _ = _app.set_menu(menu);
                }
            }
            let lite = lite_saved(_app.handle());
            LITE.store(lite, std::sync::atomic::Ordering::Relaxed);
            if let Some(window) = _app.get_webview_window("main") {
                #[cfg(target_os = "macos")]
                let _ = mac_toolbar(&window);
                apply_material(&window, !lite);
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            read_doc, write_doc, set_aside_doc, trash_doc, restore_doc, purge_doc, save_image, read_image, fetch_image, read_thumb, save_thumb, save_export, show_in_folder, library_path, library_folder, open_path, move_library, set_native_menu, bg_model, app_icon, shell_state, set_lite,
            room_host, room_join, room_admit, room_expel, room_send, room_leave,
            browser::browser_open, browser::browser_bounds, browser::browser_action
        ])
        .run(tauri::generate_context!())
        .expect("error while running the app");
}

#[cfg(test)]
mod tests {
    use super::kind_dir;

    #[test]
    fn files_go_to_the_folder_of_their_kind() {
        assert_eq!(kind_dir("a.PNG", false), "Imagenes");
        assert_eq!(kind_dir("a.gif", false), "Imagenes");
        assert_eq!(kind_dir("a.mp4", false), "Videos");
        assert_eq!(kind_dir("a.m4a", false), "Audio");
        assert_eq!(kind_dir("a.pdf", false), "Documentos");
        assert_eq!(kind_dir("", true), "Documentos");
    }
}
