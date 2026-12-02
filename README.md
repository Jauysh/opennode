# OpenNote — Interactive Smartboard Suite

Ultra-lightweight (`~2.3 MB` installer), zero-bloat interactive whiteboard and live desktop annotation software built with **Tauri v2 (Rust) + HTML5 Canvas**.

Created by **[Jauysh](https://github.com/Jauysh)** to replace heavy, crash-prone OEM smartboard suites (`Note 3 / Note 5`) on 65"–86" infrared touch panels — running smoothly even on `4 GB RAM` OPS modules, `Windows 10 IoT Enterprise LTSC`, and `Legacy BIOS/MBR` or `UEFI` systems.

[![Download Latest Windows x64 Installer](https://img.shields.io/badge/Download-Windows_x64_(.exe_2.3_MB)-004B93?style=for-the-badge&logo=windows)](https://github.com/Jauysh/opennote/releases/latest/download/OpenNote-x64-setup.exe)

---

## 1. Key Features

| Module | Capabilities |
| :--- | :--- |
| **Chalkboard & Primary Notebooks** | Eye-friendly dark-green chalkboard (`#1B3B2B`), matte black, warm paper, and white school notebook (`#FCFDFF`) themes. Authentic primary rulings: **1st-Grade 65° Slanted Cursive (`Tip I`)**, **Double-Line (`Tip II`)**, **Large Math Grid (`1st Grade`)**, standard grid, 4-line English, 5-line Music Staff, red margins, bold-line toggle, and 7 locked 1-tap worksheets (*Number House, Clock Dial, Number Lines, Venn, Columns*). |
| **IR Touch & Palm Erase** | `< 10 ms` calligraphic ink (`perfect-freehand` + coalesced `PointerEvents`); automatic **Palm / Fist Erase** via IR touch contact width; 2-finger pinch-zoom & pan; accidental-tap-proof slide-to-clear bar. |
| **Dual-Window Desktop Overlay** | Separate native `Board` and `Floating Dock` (`WS_EX_NOACTIVATE`) windows so the first touch on an IR panel never misses. Instant toggle between `Cursor` (`WS_EX_TRANSPARENT` click-through), live `Pen` over PowerPoint/browsers, and **`Snip / Crop`** (`WDA_EXCLUDEFROMCAPTURE` + `BitBlt`) directly onto a new board slide. |
| **Multi-Student Split-Board** | Splits large panels into **2 or 3 isolated student columns** with independent color/eraser bars and cross-border stroke clamping. |
| **Classroom Geometry & Tools** | Magnetic straight-edge **Ruler** (cm ticks + live angle snap), **Protractor** (`0°–180°` ray), **Compass** (arc drawing), **Timer** (with chime), **Random Student Picker**, **Spotlight**, **Screen Curtain**, and built-in **4-Language Interactive Teacher Guide (`RO / RU / EN / TR`)** + printable A4 cheat-sheet. |
| **Google Classroom & Vector PDF** | Import multi-page PDF textbooks (`locked` slides preserved during ink erase); export 1:1 vector PDFs (chalkboard or print-friendly white mode); 1-tap local Google Classroom launch or 2-tap direct API publish with **45-minute RAM-only session guard** for shared boards. |

---

## 2. Licensing (Free for Individuals / Commercial License for Organizations)

OpenNote uses a **WinRAR-style Dual License** — see [LICENSE.md](./LICENSE.md):

| User Type | License Terms |
| :--- | :--- |
| **Individuals, Students & Independent Teachers** | **100% Free** for personal & individual classroom teaching use. Source code is publicly available to study, build, and customize personally. |
| **Companies, Schools/Networks & Hardware OEMs** | **40-Day Uninterrupted Evaluation**, followed by a **Commercial Site / Fleet / OEM License** for multi-device organizational deployments or hardware bundling. Contact via [GitHub](https://github.com/Jauysh/opennote). |

---

## 3. Silent Fleet Deployment (MeshCentral / GPO / Intune)

The Windows NSIS installer uses `perMachine` mode (`C:\Program Files\OpenNote\OpenNote.exe` + `Public Desktop` shortcut for all users) and installs silently in ~3 seconds:

```powershell
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$url = "https://github.com/Jauysh/opennote/releases/latest/download/OpenNote-x64-setup.exe"
$installer = "$env:TEMP\OpenNote-x64-setup.exe"
Invoke-WebRequest -Uri $url -OutFile $installer -UseBasicParsing
Start-Process -FilePath $installer -ArgumentList "/S" -Wait
Remove-Item $installer -Force -ErrorAction SilentlyContinue
```

Full RMM guide: **[docs/MESHCENTRAL_DEPLOYMENT.md](./docs/MESHCENTRAL_DEPLOYMENT.md)**

---

## 4. Local Development

```bash
npm install
npm test          # Run Vitest unit suite
npm run dev       # Launch web/canvas dev server (http://localhost:1420)
npm run tauri dev # Launch native Tauri v2 desktop app
```
