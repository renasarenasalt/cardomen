//! The embedded browser. Pages get no access to app commands: the injected
//! script "navigates" to CAPTURE_HOST and we read the links from that address.
use serde::{Deserialize, Serialize};
use tauri::{webview::WebviewBuilder, AppHandle, Emitter, LogicalPosition, LogicalSize, Manager, WebviewUrl};
use url::Url;

const CAPTURE_HOST: &str = "ref-capture.invalid";
const LABEL: &str = "browser";

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Capture {
    pub urls: Vec<String>,
    pub page: String,
    pub title: String,
}

#[derive(Deserialize, Clone, Copy)]
pub struct Bounds { x: f64, y: f64, w: f64, h: f64 }

pub fn parse_capture(url: &Url) -> Option<Vec<Capture>> {
    if url.host_str() != Some(CAPTURE_HOST) {
        return None;
    }
    let data = url.query_pairs().find(|(k, _)| k == "d")?.1.into_owned();
    let mut list: Vec<Capture> = serde_json::from_str(&data).unwrap_or_default();
    list.truncate(50);
    for c in &mut list {
        c.urls.retain(|u| Url::parse(u).is_ok_and(|u| crate::fetch::allowed(&u)));
        c.urls.truncate(4);
        c.title = c.title.chars().take(200).collect();
    }
    list.retain(|c| !c.urls.is_empty());
    Some(list)
}

fn web_url(text: &str) -> Result<Url, String> {
    let url = Url::parse(text).map_err(|e| e.to_string())?;
    if crate::fetch::allowed(&url) { Ok(url) } else { Err("direccion no permitida".into()) }
}

#[tauri::command]
pub async fn browser_open(app: AppHandle, url: String, bounds: Bounds) -> Result<(), String> {
    let url = web_url(&url)?;
    if let Some(view) = app.get_webview(LABEL) {
        view.show().map_err(|e| e.to_string())?;
        return view.navigate(url).map_err(|e| e.to_string());
    }
    let events = app.clone();
    let builder = WebviewBuilder::new(LABEL, WebviewUrl::External(url))
        .initialization_script(include_str!("inject.js"))
        .on_navigation(move |to| match parse_capture(to) {
            Some(list) => {
                let _ = events.emit_to("main", "capture", list);
                false
            }
            None => matches!(to.scheme(), "http" | "https" | "about" | "data" | "blob"),
        });
    let window = app.get_window("main").ok_or("sin ventana")?;
    window
        .add_child(builder, LogicalPosition::new(bounds.x, bounds.y), LogicalSize::new(bounds.w, bounds.h))
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub async fn browser_bounds(app: AppHandle, bounds: Bounds) -> Result<(), String> {
    let Some(view) = app.get_webview(LABEL) else { return Ok(()) };
    view.set_position(LogicalPosition::new(bounds.x, bounds.y)).map_err(|e| e.to_string())?;
    view.set_size(LogicalSize::new(bounds.w, bounds.h)).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn browser_action(app: AppHandle, action: String) -> Result<(), String> {
    let Some(view) = app.get_webview(LABEL) else { return Ok(()) };
    match action.as_str() {
        "back" => view.eval("history.back()"),
        "reload" => view.eval("location.reload()"),
        "hide" => view.hide(),
        "show" => view.show(),
        _ => Ok(()),
    }
    .map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_captures_and_drops_unsafe_links() {
        let mut url = Url::parse("https://ref-capture.invalid/").unwrap();
        url.query_pairs_mut().append_pair("d", r#"[{"urls":["https://a.com/1.jpg","file:///x"],"page":"p","title":"t"},{"urls":["data:x"],"page":"p","title":"t"}]"#);
        let list = parse_capture(&url).unwrap();
        assert_eq!(list.len(), 1);
        assert_eq!(list[0].urls, ["https://a.com/1.jpg"]);
    }

    #[test]
    fn ignores_other_pages() {
        assert!(parse_capture(&Url::parse("https://pinterest.com/?d=[]").unwrap()).is_none());
    }
}
