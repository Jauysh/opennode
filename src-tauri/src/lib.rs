use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use serde::Serialize;
use std::fs;
use std::io::{Read, Write};
use std::net::TcpListener;
use std::path::PathBuf;
use std::process::Command;
use std::sync::Mutex;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager, State, WindowEvent};

struct OverlayRuntimeState {
    mode: Mutex<String>,
}

#[derive(Clone, Serialize)]
struct OverlayStatePayload {
    mode: String,
}

#[derive(Clone, Serialize)]
struct OverlayColorPayload {
    color: String,
}

#[derive(Serialize)]
pub struct GoogleTokenResponse {
    pub access_token: String,
    pub email: Option<String>,
}

#[derive(Serialize)]
pub struct UpdateCheckInfo {
    pub current_version: String,
    pub latest_version: String,
    pub download_url: Option<String>,
    pub release_url: String,
}

#[cfg(target_os = "windows")]
fn configure_win32_dock_and_owner(
    main_win: &tauri::WebviewWindow,
    dock_win: &tauri::WebviewWindow,
) {
    use windows_sys::Win32::Foundation::HWND;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetWindowLongPtrW, SetWindowDisplayAffinity, SetWindowLongPtrW, SetWindowPos, GWL_EXSTYLE,
        GWLP_HWNDPARENT, HWND_TOPMOST, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE,
        WDA_EXCLUDEFROMCAPTURE, WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW,
    };

    if let (Ok(m_hwnd), Ok(d_hwnd)) = (main_win.hwnd(), dock_win.hwnd()) {
        let main_raw = m_hwnd.0 as HWND;
        let dock_raw = d_hwnd.0 as HWND;
        unsafe {
            let ex = GetWindowLongPtrW(dock_raw, GWL_EXSTYLE);
            SetWindowLongPtrW(
                dock_raw,
                GWL_EXSTYLE,
                ex | (WS_EX_NOACTIVATE as isize) | (WS_EX_TOOLWINDOW as isize),
            );
            // Set main_win as owner of dock_win so Windows kernel NEVER orders main_win above dock_win!
            SetWindowLongPtrW(dock_raw, GWLP_HWNDPARENT, main_raw as isize);
            let _ = SetWindowDisplayAffinity(dock_raw, WDA_EXCLUDEFROMCAPTURE);
            let _ = SetWindowPos(
                dock_raw,
                HWND_TOPMOST,
                0,
                0,
                0,
                0,
                SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE,
            );
        }
    }
}

#[cfg(target_os = "windows")]
fn update_win32_main_cutout_region(
    main_win: &tauri::WebviewWindow,
    dock_win: &tauri::WebviewWindow,
    cutout_dock: bool,
) {
    use windows_sys::Win32::Foundation::{HWND, RECT};
    use windows_sys::Win32::Graphics::Gdi::{
        CombineRgn, CreateRectRgn, DeleteObject, SetWindowRgn, RGN_DIFF,
    };
    use windows_sys::Win32::UI::WindowsAndMessaging::GetWindowRect;

    if let (Ok(m_hwnd), Ok(d_hwnd)) = (main_win.hwnd(), dock_win.hwnd()) {
        let main_raw = m_hwnd.0 as HWND;
        let dock_raw = d_hwnd.0 as HWND;
        unsafe {
            if !cutout_dock {
                let _ = SetWindowRgn(main_raw, std::ptr::null_mut(), 1);
                return;
            }
            let mut m_rc: RECT = std::mem::zeroed();
            let mut d_rc: RECT = std::mem::zeroed();
            if GetWindowRect(main_raw, &mut m_rc) == 0 || GetWindowRect(dock_raw, &mut d_rc) == 0 {
                return;
            }

            let mw = (m_rc.right - m_rc.left).max(1);
            let mh = (m_rc.bottom - m_rc.top).max(1);
            let pad = 6;
            let hx1 = (d_rc.left - m_rc.left - pad).max(0);
            let hy1 = (d_rc.top - m_rc.top - pad).max(0);
            let hx2 = (d_rc.right - m_rc.left + pad).min(mw);
            let hy2 = (d_rc.bottom - m_rc.top + pad).min(mh);

            let full_rgn = CreateRectRgn(0, 0, mw, mh);
            let hole_rgn = CreateRectRgn(hx1, hy1, hx2, hy2);
            let dst_rgn = CreateRectRgn(0, 0, 0, 0);
            CombineRgn(dst_rgn, full_rgn, hole_rgn, RGN_DIFF);

            DeleteObject(full_rgn);
            DeleteObject(hole_rgn);
            // OS takes ownership of dst_rgn on SetWindowRgn
            let _ = SetWindowRgn(main_raw, dst_rgn, 1);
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
fn set_desktop_overlay_mode(
    app: AppHandle,
    state: State<'_, OverlayRuntimeState>,
    mode: String,
) -> Result<(), String> {
    let main_win = app
        .get_webview_window("main")
        .ok_or_else(|| "main window not found".to_string())?;
    let dock_win = app
        .get_webview_window("dock")
        .ok_or_else(|| "dock window not found".to_string())?;

    if let Ok(mut guard) = state.mode.lock() {
        *guard = mode.clone();
    }

    match mode.as_str() {
        "board" => {
            let _ = dock_win.hide();
            #[cfg(target_os = "windows")]
            {
                update_win32_main_cutout_region(&main_win, &dock_win, false);
                set_win32_exclude_from_capture(&main_win, false);
            }
            let _ = main_win.set_always_on_top(false);
            let _ = main_win.set_ignore_cursor_events(false);
            let _ = main_win.show();
            let _ = main_win.set_focus();
        }
        "cursor" => {
            let _ = main_win.set_always_on_top(true);
            let _ = main_win.set_ignore_cursor_events(true);
            let _ = dock_win.show();
            let _ = dock_win.set_always_on_top(true);
            #[cfg(target_os = "windows")]
            {
                update_win32_main_cutout_region(&main_win, &dock_win, false);
                configure_win32_dock_and_owner(&main_win, &dock_win);
            }
        }
        "pen" | "eraser" | "crop" => {
            let _ = main_win.set_always_on_top(true);
            let _ = main_win.set_ignore_cursor_events(false);
            let _ = dock_win.show();
            let _ = dock_win.set_always_on_top(true);
            #[cfg(target_os = "windows")]
            {
                configure_win32_dock_and_owner(&main_win, &dock_win);
                update_win32_main_cutout_region(&main_win, &dock_win, true);
            }
        }
        _ => return Err(format!("Unsupported overlay mode: {mode}")),
    }

    let _ = app.emit("overlay-mode-changed", OverlayStatePayload { mode });
    Ok(())
}

#[tauri::command]
fn set_overlay_pen_color(app: AppHandle, color: String) -> Result<(), String> {
    let _ = app.emit("overlay-color-changed", OverlayColorPayload { color });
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
                biHeight: -height,
                biPlanes: 1,
                biBitCount: 32,
                biCompression: BI_RGB,
                biSizeImage: 0,
                biXPelsPerMeter: 0,
                biYPelsPerMeter: 0,
                biClrUsed: 0,
                biClrImportant: 0,
            },
            bmiColors: [std::mem::zeroed()],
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
        if let (Some(ref mw), Some(ref dw)) = (&main_win, &dock_win) {
            configure_win32_dock_and_owner(mw, dw);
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

#[tauri::command]
fn check_app_update() -> Result<UpdateCheckInfo, String> {
    let current_version = env!("CARGO_PKG_VERSION").to_string();
    let agent = ureq::AgentBuilder::new()
        .timeout(Duration::from_secs(6))
        .build();

    let rel: serde_json::Value = agent
        .get("https://api.github.com/repos/Jauysh/opennode/releases/latest")
        .set("User-Agent", "OpenNode-Desktop-Updater")
        .set("Accept", "application/vnd.github+json")
        .call()
        .map_err(|e| format!("Update check skipped: {e}"))?
        .into_json()
        .map_err(|e| e.to_string())?;

    let latest_version = rel["tag_name"]
        .as_str()
        .unwrap_or(&current_version)
        .trim_start_matches('v')
        .to_string();

    let release_url = rel["html_url"]
        .as_str()
        .unwrap_or("https://github.com/Jauysh/opennode/releases/latest")
        .to_string();

    let mut download_url: Option<String> = None;
    if let Some(assets) = rel["assets"].as_array() {
        for a in assets {
            let name = a["name"].as_str().unwrap_or("");
            if name == "OpenNode-x64-setup.exe" || name.ends_with("x64-setup.exe") {
                if let Some(u) = a["browser_download_url"].as_str() {
                    download_url = Some(u.to_string());
                    if name == "OpenNode-x64-setup.exe" {
                        break;
                    }
                }
            }
        }
    }

    Ok(UpdateCheckInfo {
        current_version,
        latest_version,
        download_url,
        release_url,
    })
}

#[tauri::command]
fn install_app_update(app: AppHandle, download_url: String) -> Result<(), String> {
    if !download_url.starts_with("https://github.com/Jauysh/opennode/releases/") {
        return Err("Untrusted update origin".into());
    }

    let agent = ureq::AgentBuilder::new()
        .timeout(Duration::from_secs(45))
        .build();

    let resp = agent
        .get(&download_url)
        .set("User-Agent", "OpenNode-Desktop-Updater")
        .call()
        .map_err(|e| format!("Download failed: {e}"))?;

    let mut bytes = Vec::new();
    resp.into_reader()
        .take(25 * 1024 * 1024)
        .read_to_end(&mut bytes)
        .map_err(|e| e.to_string())?;

    // Verify genuine Windows PE executable header ("MZ") to prevent captive portal HTML execution
    if bytes.len() < 400_000 || bytes[0] != b'M' || bytes[1] != b'Z' {
        return Err("Invalid installer binary received".into());
    }

    let installer_path = std::env::temp_dir().join("OpenNode-update-setup.exe");
    fs::write(&installer_path, &bytes).map_err(|e| e.to_string())?;

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;

        let script_path = std::env::temp_dir().join("opennode_apply_update.cmd");
        let current_exe = std::env::current_exe()
            .unwrap_or_else(|_| PathBuf::from(r"C:\Program Files\OpenNode\OpenNode.exe"));
        let script = format!(
            "@echo off\r\ntimeout /t 1 /nobreak >nul\r\nstart /wait \"\" \"{}\" /S\r\ndel /f /q \"{}\" >nul 2>&1\r\nstart \"\" \"{}\"\r\ndel /f /q \"%~f0\" >nul 2>&1\r\n",
            installer_path.to_string_lossy(),
            installer_path.to_string_lossy(),
            current_exe.to_string_lossy(),
        );
        fs::write(&script_path, script.as_bytes()).map_err(|e| e.to_string())?;

        Command::new("cmd.exe")
            .args(["/C", script_path.to_string_lossy().as_ref()])
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
            .map_err(|e| e.to_string())?;

        app.exit(0);
    }

    #[cfg(not(target_os = "windows"))]
    {
        let _ = app;
        open_url_in_browser("https://github.com/Jauysh/opennode/releases/latest");
    }

    Ok(())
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

    let html = "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\n\r\n<html><body style='background:#001d3d;color:#ffd600;font-family:sans-serif;text-align:center;padding-top:80px;'><h2>✓ OpenNode Connected</h2><p>You can return to the smartboard now.</p><script>window.close();</script></body></html>";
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
        .manage(OverlayRuntimeState {
            mode: Mutex::new("board".to_string()),
        })
        .on_window_event(|window, event| {
            #[cfg(not(target_os = "windows"))]
            let _ = (window, event);

            #[cfg(target_os = "windows")]
            if window.label() == "dock" {
                if let WindowEvent::Moved(_) | WindowEvent::Resized(_) = event {
                    let app = window.app_handle();
                    let state = app.state::<OverlayRuntimeState>();
                    let active_mode = state
                        .mode
                        .lock()
                        .map(|m| m.clone())
                        .unwrap_or_else(|_| "board".to_string());
                    let cutout = matches!(active_mode.as_str(), "pen" | "eraser" | "crop");
                    if let (Some(mw), Some(dw)) =
                        (app.get_webview_window("main"), app.get_webview_window("dock"))
                    {
                        update_win32_main_cutout_region(&mw, &dw, cutout);
                    }
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            set_desktop_overlay_mode,
            set_overlay_pen_color,
            capture_screen_region,
            check_app_update,
            install_app_update,
            save_autosave,
            load_autosave,
            save_pdf_and_open_classroom,
            google_oauth_pkce_login,
        ])
        .run(tauri::generate_context!())
        .expect("error while running OpenNode application");
}
