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

fn library(app: &AppHandle) -> Result<PathBuf, String> {
    // Decided once, so two commands cannot race over the rename.
    static DIR: std::sync::OnceLock<PathBuf> = std::sync::OnceLock::new();
    let pictures = app.path().picture_dir().map_err(|e| e.to_string())?;
    Ok(DIR.get_or_init(|| storage::library_dir(&pictures)).clone())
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

/// What the window got behind its frame: "glass", "vibrancy", "mica" or "none".
static EFFECT: std::sync::OnceLock<&'static str> = std::sync::OnceLock::new();

#[tauri::command]
fn window_effect() -> &'static str {
    if cfg!(windows) { "mica" } else { EFFECT.get().copied().unwrap_or("none") }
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
        .setup(|_app| {
            if cfg!(target_os = "macos") {
                if let Ok(menu) = native_menu(_app.handle()) {
                    let _ = _app.set_menu(menu);
                }
            }
            #[cfg(target_os = "macos")]
            if let Some(window) = _app.get_webview_window("main") {
                let _ = EFFECT.set(mac_effect(&window));
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            read_doc, write_doc, set_aside_doc, trash_doc, save_image, read_image, fetch_image, read_thumb, save_thumb, save_export, show_in_folder, bg_model, app_icon, window_effect,
            room_host, room_join, room_admit, room_expel, room_send, room_leave,
            browser::browser_open, browser::browser_bounds, browser::browser_action
        ])
        .run(tauri::generate_context!())
        .expect("error while running the app");
}
