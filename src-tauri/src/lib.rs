use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use serde::Serialize;
use std::fs;
use std::io::{Read, Write};
use std::net::TcpListener;
use std::path::PathBuf;
use std::process::Command;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager};

#[derive(Clone, Serialize)]
struct OverlayStatePayload {
    mode: String,
}

#[derive(Serialize)]
pub struct GoogleTokenResponse {
    pub access_token: String,
    pub email: Option<String>,
}

#[cfg(target_os = "windows")]
fn configure_win32_dock_window(window: &tauri::WebviewWindow) {
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetWindowLongPtrW, SetWindowDisplayAffinity, SetWindowLongPtrW, GWL_EXSTYLE,
        WDA_EXCLUDEFROMCAPTURE, WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW,
    };
    if let Ok(hwnd) = window.hwnd() {
        let raw = hwnd.0 as windows_sys::Win32::Foundation::HWND;
        unsafe {
            let ex = GetWindowLongPtrW(raw, GWL_EXSTYLE);
            SetWindowLongPtrW(
                raw,
                GWL_EXSTYLE,
                ex | (WS_EX_NOACTIVATE as isize) | (WS_EX_TOOLWINDOW as isize),
            );
            let _ = SetWindowDisplayAffinity(raw, WDA_EXCLUDEFROMCAPTURE);
        }
    }
}

#[cfg(target_os = "windows")]
fn set_win32_exclude_from_capture(window: &tauri::WebviewWindow, exclude: bool) {
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        SetWindowDisplayAffinity, WDA_EXCLUDEFROMCAPTURE, WDA_NONE,
    };
    if let Ok(hwnd) = window.hwnd() {
        let raw = hwnd.0 as windows_sys::Win32::Foundation::HWND;
        unsafe {
            let flag = if exclude { WDA_EXCLUDEFROMCAPTURE } else { WDA_NONE };
            let _ = SetWindowDisplayAffinity(raw, flag);
        }
    }
}

#[tauri::command]
fn set_desktop_overlay_mode(app: AppHandle, mode: String) -> Result<(), String> {
    let main_win = app
        .get_webview_window("main")
        .ok_or_else(|| "main window not found".to_string())?;
    let dock_win = app
        .get_webview_window("dock")
        .ok_or_else(|| "dock window not found".to_string())?;

    #[cfg(target_os = "windows")]
    configure_win32_dock_window(&dock_win);

    match mode.as_str() {
        "board" => {
            let _ = dock_win.hide();
            let _ = main_win.set_always_on_top(false);
            let _ = main_win.set_ignore_cursor_events(false);
            #[cfg(target_os = "windows")]
            set_win32_exclude_from_capture(&main_win, false);
            let _ = main_win.show();
            let _ = main_win.set_focus();
        }
        "cursor" => {
            let _ = main_win.set_always_on_top(true);
            let _ = main_win.set_ignore_cursor_events(true);
            let _ = dock_win.show();
            let _ = dock_win.set_always_on_top(true);
        }
        "pen" | "eraser" | "crop" => {
            let _ = main_win.set_always_on_top(true);
            let _ = main_win.set_ignore_cursor_events(false);
            let _ = dock_win.show();
            let _ = dock_win.set_always_on_top(true);
        }
        _ => return Err(format!("Unsupported overlay mode: {mode}")),
    }

    let _ = app.emit("overlay-mode-changed", OverlayStatePayload { mode });
    Ok(())
}

#[cfg(target_os = "windows")]
fn capture_region_png_bytes(x: i32, y: i32, w: i32, h: i32) -> Result<Vec<u8>, String> {
    use windows_sys::Win32::Graphics::Gdi::{
        BitBlt, CreateCompatibleBitmap, CreateCompatibleDC, DeleteDC, DeleteObject, GetDC,
        GetDIBits, ReleaseDC, SelectObject, BITMAPINFO, BITMAPINFOHEADER, BI_RGB, DIB_RGB_COLORS,
        SRCCOPY,
    };

    let width = w.max(2);
    let height = h.max(2);

    unsafe {
        let screen_dc = GetDC(std::ptr::null_mut());
        if screen_dc.is_null() {
            return Err("Failed to acquire screen DC".into());
        }
        let mem_dc = CreateCompatibleDC(screen_dc);
        let bmp = CreateCompatibleBitmap(screen_dc, width, height);
        let old = SelectObject(mem_dc, bmp);

        let ok = BitBlt(mem_dc, 0, 0, width, height, screen_dc, x, y, SRCCOPY);
        if ok == 0 {
            SelectObject(mem_dc, old);
            DeleteObject(bmp);
            DeleteDC(mem_dc);
            ReleaseDC(std::ptr::null_mut(), screen_dc);
            return Err("BitBlt failed".into());
        }

        let mut bmi = BITMAPINFO {
            bmiHeader: BITMAPINFOHEADER {
                biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
                biWidth: width,
                biHeight: -height, // top-down DIB
                biPlanes: 1,
                biBitCount: 32,
                biCompression: BI_RGB,
                biSizeImage: 0,
                biXPelsPerMeter: 0,
                biYPelsPerMeter: 0,
                biClrUsed: 0,
                biClrImportant: 0,
            },
            bmiColors: [ std::mem::zeroed() ],
        };

        let mut bgra = vec![0u8; (width * height * 4) as usize];
        GetDIBits(
            mem_dc,
            bmp,
            0,
            height as u32,
            bgra.as_mut_ptr() as *mut _,
            &mut bmi,
            DIB_RGB_COLORS,
        );

        SelectObject(mem_dc, old);
        DeleteObject(bmp);
        DeleteDC(mem_dc);
        ReleaseDC(std::ptr::null_mut(), screen_dc);

        // Convert BGRA -> RGBA
        for px in bgra.chunks_exact_mut(4) {
            px.swap(0, 2);
            px[3] = 255;
        }

        let mut png_out = Vec::new();
        {
            let mut encoder = png::Encoder::new(&mut png_out, width as u32, height as u32);
            encoder.set_color(png::ColorType::Rgba);
            encoder.set_depth(png::BitDepth::Eight);
            let mut writer = encoder.write_header().map_err(|e| e.to_string())?;
            writer.write_image_data(&bgra).map_err(|e| e.to_string())?;
        }
        Ok(png_out)
    }
}

#[cfg(not(target_os = "windows"))]
fn capture_region_png_bytes(x: i32, y: i32, w: i32, h: i32) -> Result<Vec<u8>, String> {
    let tmp = std::env::temp_dir().join(format!("opennode_crop_{}.png", std::process::id()));
    let rect_arg = format!("{},{},{},{}", x.max(0), y.max(0), w.max(2), h.max(2));
    let status = Command::new("screencapture")
        .args(["-x", "-R", &rect_arg, tmp.to_string_lossy().as_ref()])
        .status()
        .map_err(|e| format!("Screen capture command error: {e}"))?;
    if !status.success() {
        return Err("screencapture exited with non-zero code".into());
    }
    let bytes = fs::read(&tmp).map_err(|e| e.to_string())?;
    let _ = fs::remove_file(&tmp);
    Ok(bytes)
}

#[tauri::command]
fn capture_screen_region(
    app: AppHandle,
    x: f64,
    y: f64,
    width: f64,
    height: f64,
    scale_factor: f64,
) -> Result<String, String> {
    let main_win = app.get_webview_window("main");
    let dock_win = app.get_webview_window("dock");

    #[cfg(target_os = "windows")]
    {
        if let Some(ref mw) = main_win {
            set_win32_exclude_from_capture(mw, true);
        }
        if let Some(ref dw) = dock_win {
            configure_win32_dock_window(dw);
        }
    }

    #[cfg(not(target_os = "windows"))]
    {
        if let Some(ref mw) = main_win {
            let _ = mw.hide();
        }
        if let Some(ref dw) = dock_win {
            let _ = dw.hide();
        }
        std::thread::sleep(Duration::from_millis(60));
    }

    #[cfg(target_os = "windows")]
    let (px, py, pw, ph) = (
        (x * scale_factor).round() as i32,
        (y * scale_factor).round() as i32,
        (width * scale_factor).round() as i32,
        (height * scale_factor).round() as i32,
    );

    #[cfg(not(target_os = "windows"))]
    let _ = scale_factor;
    #[cfg(not(target_os = "windows"))]
    let (px, py, pw, ph) = (
        x.round() as i32,
        y.round() as i32,
        width.round() as i32,
        height.round() as i32,
    );

    let capture_res = capture_region_png_bytes(px, py, pw, ph);

    #[cfg(target_os = "windows")]
    if let Some(ref mw) = main_win {
        set_win32_exclude_from_capture(mw, false);
    }

    #[cfg(not(target_os = "windows"))]
    if let Some(ref mw) = main_win {
        let _ = mw.show();
    }

    let png_bytes = capture_res?;
    Ok(format!("data:image/png;base64,{}", BASE64.encode(png_bytes)))
}

fn autosave_file_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_local_data_dir()
        .map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join("autosave.onode"))
}

#[tauri::command]
fn save_autosave(app: AppHandle, payload: String) -> Result<(), String> {
    let final_path = autosave_file_path(&app)?;
    let tmp_path = final_path.with_extension("tmp");
    fs::write(&tmp_path, payload.as_bytes()).map_err(|e| e.to_string())?;
    fs::rename(&tmp_path, &final_path).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn load_autosave(app: AppHandle) -> Result<Option<String>, String> {
    let path = autosave_file_path(&app)?;
    if !path.exists() {
        return Ok(None);
    }
    let content = fs::read_to_string(path).map_err(|e| e.to_string())?;
    Ok(Some(content))
}

fn open_url_in_browser(url: &str) {
    #[cfg(target_os = "windows")]
    {
        let _ = Command::new("cmd").args(["/C", "start", "", url]).spawn();
    }
    #[cfg(target_os = "macos")]
    {
        let _ = Command::new("open").arg(url).spawn();
    }
    #[cfg(target_os = "linux")]
    {
        let _ = Command::new("xdg-open").arg(url).spawn();
    }
}

#[tauri::command]
fn save_pdf_and_open_classroom(
    app: AppHandle,
    file_name: String,
    pdf_bytes: Vec<u8>,
) -> Result<String, String> {
    // Prefer mounted Google Drive if available on Windows smartboard, else Desktop\OpenNode Lessons
    let target_dir = {
        let gdrive = PathBuf::from("G:\\My Drive\\Classroom");
        let gdrive_ru = PathBuf::from("G:\\Мой диск\\Classroom");
        if gdrive.exists() {
            gdrive
        } else if gdrive_ru.exists() {
            gdrive_ru
        } else {
            let desktop = app
                .path()
                .desktop_dir()
                .unwrap_or_else(|_| std::env::temp_dir());
            desktop.join("OpenNode Lessons")
        }
    };
    fs::create_dir_all(&target_dir).map_err(|e| e.to_string())?;
    let file_path = target_dir.join(&file_name);
    fs::write(&file_path, &pdf_bytes).map_err(|e| e.to_string())?;

    #[cfg(target_os = "windows")]
    {
        let _ = Command::new("explorer.exe")
            .arg(format!("/select,{}", file_path.to_string_lossy()))
            .spawn();
    }
    #[cfg(target_os = "macos")]
    {
        let _ = Command::new("open").arg("-R").arg(&file_path).spawn();
    }

    open_url_in_browser("https://classroom.google.com");
    Ok(file_path.to_string_lossy().into_owned())
}

#[tauri::command]
fn google_oauth_pkce_login(
    client_id: String,
    code_verifier: String,
    code_challenge: String,
    scopes: String,
) -> Result<GoogleTokenResponse, String> {
    let listener = TcpListener::bind("127.0.0.1:0").map_err(|e| e.to_string())?;
    listener
        .set_nonblocking(false)
        .map_err(|e| e.to_string())?;
    let port = listener.local_addr().map_err(|e| e.to_string())?.port();
    let redirect_uri = format!("http://127.0.0.1:{port}");

    let auth_url = format!(
        "https://accounts.google.com/o/oauth2/v2/auth?client_id={}&redirect_uri={}&response_type=code&scope={}&code_challenge={}&code_challenge_method=S256&prompt=select_account",
        urlencoding::encode(&client_id),
        urlencoding::encode(&redirect_uri),
        urlencoding::encode(&scopes),
        urlencoding::encode(&code_challenge),
    );

    open_url_in_browser(&auth_url);

    let (mut stream, _) = listener.accept().map_err(|e| e.to_string())?;
    let _ = stream.set_read_timeout(Some(Duration::from_secs(120)));
    let mut buf = [0u8; 4096];
    let n = stream.read(&mut buf).map_err(|e| e.to_string())?;
    let req_line = String::from_utf8_lossy(&buf[..n]);

    let code = req_line
        .lines()
        .next()
        .and_then(|line| line.split_whitespace().nth(1))
        .and_then(|path| path.split('?').nth(1))
        .and_then(|query| {
            query.split('&').find_map(|kv| {
                let mut parts = kv.splitn(2, '=');
                if parts.next() == Some("code") {
                    parts.next().map(|v| urlencoding::decode(v).unwrap_or_default().into_owned())
                } else {
                    None
                }
            })
        })
        .ok_or_else(|| "Authorization code not received".to_string())?;

    let html = "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\n\r\n<html><body style='background:#131821;color:#34d399;font-family:sans-serif;text-align:center;padding-top:80px;'><h2>✓ OpenNode Connected</h2><p>You can return to the smartboard now.</p><script>window.close();</script></body></html>";
    let _ = stream.write_all(html.as_bytes());

    let token_resp: serde_json::Value = ureq::post("https://oauth2.googleapis.com/token")
        .send_form(&[
            ("client_id", client_id.as_str()),
            ("code", code.as_str()),
            ("code_verifier", code_verifier.as_str()),
            ("grant_type", "authorization_code"),
            ("redirect_uri", redirect_uri.as_str()),
        ])
        .map_err(|e| format!("Token exchange failed: {e}"))?
        .into_json()
        .map_err(|e| e.to_string())?;

    let access_token = token_resp["access_token"]
        .as_str()
        .ok_or_else(|| "Missing access_token in OAuth response".to_string())?
        .to_string();

    let email = ureq::get("https://www.googleapis.com/oauth2/v2/userinfo")
        .set("Authorization", &format!("Bearer {access_token}"))
        .call()
        .ok()
        .and_then(|r| r.into_json::<serde_json::Value>().ok())
        .and_then(|j| j["email"].as_str().map(|s| s.to_string()));

    Ok(GoogleTokenResponse {
        access_token,
        email,
    })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            set_desktop_overlay_mode,
            capture_screen_region,
            save_autosave,
            load_autosave,
            save_pdf_and_open_classroom,
            google_oauth_pkce_login,
        ])
        .run(tauri::generate_context!())
        .expect("error while running OpenNode application");
}
