//! Changes the window's and the taskbar's icon while the app runs. Windows only.
use std::ffi::c_void;
use std::sync::Mutex;

#[link(name = "user32")]
extern "system" {
    fn CreateIcon(instance: *mut c_void, width: i32, height: i32, planes: u8, bits: u8, and: *const u8, xor: *const u8) -> *mut c_void;
    fn SendMessageW(window: *mut c_void, message: u32, wparam: usize, lparam: isize) -> isize;
    fn DestroyIcon(icon: *mut c_void) -> i32;
}

const WM_SETICON: u32 = 0x0080;
const ICON_SMALL: usize = 0;
const ICON_BIG: usize = 1;

/// The icon this module made last, so it can be freed once the window has another.
static LAST: Mutex<usize> = Mutex::new(0);

pub fn set(window: *mut c_void, mut rgba: Vec<u8>, size: i32) -> Result<(), String> {
    if !(16..=256).contains(&size) || rgba.len() != (size * size * 4) as usize {
        return Err("El icono no tiene el tamano esperado".into());
    }
    // Windows wants blue first; the mask is empty because the alpha channel does its work.
    let mask: Vec<u8> = rgba.chunks_exact(4).map(|p| 255 - p[3]).collect();
    for pixel in rgba.chunks_exact_mut(4) {
        pixel.swap(0, 2);
    }
    let icon = unsafe { CreateIcon(std::ptr::null_mut(), size, size, 1, 32, mask.as_ptr(), rgba.as_ptr()) };
    if icon.is_null() {
        return Err("Windows no pudo crear el icono".into());
    }
    let mut last = LAST.lock().map_err(|e| e.to_string())?;
    unsafe {
        SendMessageW(window, WM_SETICON, ICON_SMALL, icon as isize);
        SendMessageW(window, WM_SETICON, ICON_BIG, icon as isize);
        if *last != 0 {
            DestroyIcon(*last as *mut c_void);
        }
    }
    *last = icon as usize;
    Ok(())
}
