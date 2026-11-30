# OpenNode — Classroom Interactive Smartboard Suite (`v0.5.0`)

**STANDARD:** `ASD-STE100` (Simplified Technical Documentation)

Ultra-lightweight, zero-license interactive whiteboard and desktop overlay software built with **Tauri v2 (Rust) + HTML5 Canvas**. Designed specifically to replace heavy OEM software (`Note 3 / Note 5`) on classroom smartboards (`EMKOTECH OPS42A-SHA`, `Intel Core i5-8265U`, `4 GB RAM`, `Windows 10 IoT Enterprise LTSC 21H2`, both `Legacy BIOS/MBR` and `UEFI`).

---

## 1. Key Capabilities

| Module | Specification |
| :--- | :--- |
| **Chalkboard Engine** | Default dark-green school chalkboard (`#1B3B2B`), matte black, warm paper, and white themes; square grid, ruled lines, 4-line English, and $X/Y$ axes. |
| **IR Touch & Palm Erase** | `< 10 ms` calligraphic ink (`perfect-freehand` + coalesced PointerEvents); automatic **Palm / Fist Erase** via IR touch patch width; 2-finger pinch-zoom & pan; Note 5 slide-to-clear guard. |
| **Dual-Window Desktop Overlay** | Separate native `Board` and `Floating Dock` (`WS_EX_NOACTIVATE`) windows so the first touch on an IR panel never misses. Instant toggle between `Cursor` (`WS_EX_TRANSPARENT` click-through), `Pen` over live apps, and `Snip / Crop` (`WDA_EXCLUDEFROMCAPTURE` + `BitBlt`) directly onto a new board page. |
| **Multi-Student Split-Board** | Splits 75"–86" panels into **2 or 3 isolated student columns** with independent color/eraser bars and cross-border stroke clamping. |
| **Classroom Magic Box** | Magnetic straight-edge **Ruler** (cm ticks + live angle snap), **Protractor** (`0°–180°` measurement ray), **Compass** (arc drawing), **Timer** (with chime), **Random Student Picker**, **Spotlight**, and **Screen Curtain**. |
| **Google Classroom & PDF** | Import multi-page PDF textbooks (`locked` slides preserved during page clear); export vector PDFs (original chalkboard or print-friendly white mode); 1-tap local Google Classroom launch or 2-tap direct Google Classroom API publish with **45-minute RAM-only session guard** for shared classroom boards. |
| **Languages** | Instant 1-tap switch: **Română (`RO`)**, **Русский (`RU`)**, **English (`EN`)**, **Türkçe (`TR`)**. |

---

## 2. Remote Silent Deployment via MeshCentral (`CT 100`)

No branch technician intervention is required. In **MeshCentral (`https://192.168.0.237`)**, select target `*-SMART` boards → **Group Actions → Run Commands → PowerShell**:

```powershell
$url = "https://github.com/Jauysh/opennode/releases/latest/download/OpenNode_0.5.0_x64-setup.exe"
$installer = "$env:TEMP\OpenNode-setup.exe"
Invoke-WebRequest -Uri $url -OutFile $installer -UseBasicParsing
Start-Process -FilePath $installer -ArgumentList "/S" -Wait
Remove-Item $installer -Force -ErrorAction SilentlyContinue
```

> **Note:** On `Windows 10 IoT Enterprise LTSC 21H2`, `Microsoft Edge WebView2 Runtime` is already preinstalled across Orizont smartboards, so the `< 6 MB` NSIS installer finishes silently in ~3 seconds with zero reboots.

---

## 3. Local Development & Build

```bash
# Run unit tests (Vitest)
npm test

# Start web/canvas dev server (http://localhost:1420)
npm run dev

# Start native Tauri v2 desktop window
npm run tauri dev

# Build production bundle
npm run build
```
