<div align="center">

<img src="assets/icon.png" alt="APCP Logo" width="140" />

# APCP — macOS & Windows C++ Judge

**Minimalist Monochrome C++ Judge for VS Code, Cursor, Antigravity & VSCodium**  
Built for **HSGQG · OLP · ICPC · Codeforces · Heuristic / Output-Only** contestants on macOS, Windows, and Linux.

<p>
  <a href="https://github.com/ap-bipo/APCP/raw/main/releases/apcp-1.2.0.vsix">
    <img src="https://img.shields.io/badge/Download_VSIX-v1.2.0-09090B?style=for-the-badge&logo=visualstudiocode&logoColor=white" alt="Download APCP v1.2.0 VSIX" />
  </a>
  <img src="https://img.shields.io/badge/UI-Black_%26_White_Minimalist-18181B?style=for-the-badge" alt="Black & White Minimalist UI" />
  <img src="https://img.shields.io/badge/macOS_%7C_Windows_%7C_Linux-27272A?style=for-the-badge" alt="Cross-platform" />
  <img src="https://img.shields.io/badge/License-MIT-09090B?style=for-the-badge" alt="MIT License" />
</p>

[⬇️ Download & Install (English)](#-download--install-10-seconds) · [🇻🇳 Hướng dẫn Tải & Cài đặt (Tiếng Việt)](#-tiếng-việt--hướng-dẫn-tải--cài-đặt-từ-a--z) · [✨ Features](#-features) · [🧪 Stress-Testing](#-stress-testing-chấm-trâu-without-changing-code)

</div>

---

## ⬇️ Download & Install (10 Seconds)

Works on **VS Code**, **Cursor**, **Antigravity**, and **VSCodium** (no Node.js required).

### Method 1: Install from `.vsix` *(Recommended)*

1. **Download the latest package**:  
   👉 **[Download `apcp-1.2.0.vsix`](https://github.com/ap-bipo/APCP/raw/main/releases/apcp-1.2.0.vsix)**
2. **Install inside VS Code**:
   - Open the **Extensions** panel (`Cmd + Shift + X` on macOS, `Ctrl + Shift + X` on Windows/Linux).
   - Click the **`⋯`** (Views and More Actions) button at the top-right corner of the Extensions panel.
   - Select **`Install from VSIX...`** and pick the downloaded `apcp-1.2.0.vsix` file.
   - *(Alternative CLI)*:
     ```bash
     code --install-extension ~/Downloads/apcp-1.2.0.vsix
     ```
3. **Set up your C++17 compiler (if you don't have GNU `g++` yet)**:
   - Click the **APCP** icon on the left Activity Bar → click **`Setup`** (or press `Cmd/Ctrl + Shift + P` → run **`APCP: Setup C++17 Environment`**).
   - Click **Install** for any missing item, then click **Verify C++17**.
4. **Run your first C++ file**:
   - Open any `.cpp` file and press **`F9`** (or `Cmd + Alt + N` / `Ctrl + Alt + N` / click **Run**).

### Method 2: Build from Source *(For Developers)*

```bash
git clone https://github.com/ap-bipo/APCP.git
cd APCP
npm install
npm run package
npm run vsix
```

Then install the generated `.vsix` file via `Extensions → ⋯ → Install from VSIX...`.

---

## ✨ Features

- **Minimalist Monochrome UI (Dark & Light)**: Pure Black & White interface with subtle **white neon glow** in Dark mode, compact icon-first controls, and a responsive layout that stays crisp even in narrow sidebars — plus 1-click **Dark / Light** toggle in the header.
- **Online Judge Verdicts**: Clean monochrome terminal verdicts (**`AC`**, **`TLE`**, **`MLE`**, **`STOP`**, **`CE`**, and **`RTE`** details) with **millisecond runtime** and **peak memory usage**.
- **Unlimited Time / Heuristic & Output-Only Mode (`Time = 0 / ∞`)**: 1-click **`∞ No Limit`** toggle in the Sidebar so heuristic / simulated-annealing / output-only solvers run freely until you press `Ctrl+C` or **Stop** — zero extra RAM overhead, Memory Limit kept active as a safety net, and clean process-group cleanup with zero orphan `.exe` processes.
- **Contest & Practice Timer**: Built-in **Countdown** (`2h`, `3h`, `5h`, or custom `1–600` min) and **Stopwatch** synced between the **Status Bar** and **Sidebar**.
- **Quick Inline Sidebar Controls**: Change `Time` (`1s / 2s / 5s / ∞`), `RAM`, `Stack`, and `C++` standard (`14 / 17 / 20 / 23`) right in the Sidebar.
- **Auto `.INP` / `.OUT` Detection**: Parses `freopen("ABC.INP", "r", stdin)`, `fopen("ABC.INP", "r")`, and macro patterns like `#define task "ABC"`. Automatically enters **Interactive Terminal Mode** when no input file exists.
- **Code::Blocks Stress-Testing on macOS (`win_compat.h`)**: Keep Windows stress-test code **100% unchanged** (`system("code.exe")`, `system("code_trau.exe")`, `system("fc code.out code.ans")`).
- **64 MB Stack Size by Default** & **Exam Mode** (1-click toggle to disable autocomplete & IntelliSense during practice).
- **Interactive C++17 Setup Wizard** & **Bilingual (`EN` / `VI`)**.

---

## ⌨️ Keybindings & Commands

| Action | Shortcut (macOS) | Shortcut (Windows / Linux) | Command ID |
| :--- | :--- | :--- | :--- |
| **Build & Run C++** | `F9` or `Cmd + Alt + N` *(or click Run)* | `F9` or `Ctrl + Alt + N` *(or click Run)* | `cpRunner.run` |
| **Stop Running Process** | Sidebar Stop button (`Ctrl + C`) | Sidebar Stop button (`Ctrl + C`) | `cpRunner.stop` |
| **Toggle Unlimited Time (Heuristic)** | Sidebar `∞ No Limit` button | Sidebar `∞ No Limit` button | `cpRunner.toggleUnlimitedTime` |
| **Contest Timer Menu** | Click Timer on Status Bar | Click Timer on Status Bar | `cpRunner.timerQuickMenu` |
| **Toggle Exam Mode** | Click `Exam` on Status Bar / Sidebar | Click `Exam` on Status Bar / Sidebar | `cpRunner.toggleExamMode` |
| **Open Setup Wizard** | `APCP: Setup C++17 Environment` | `APCP: Setup C++17 Environment` | `cpRunner.openSetupWizard` |

---

## 🚀 C++17 Environment Setup (A → Z)

### macOS (Apple Silicon M1/M2/M3/M4 & Intel)

> **Why not default `g++` on macOS?**  
> macOS ships Apple Clang aliased as `g++`, which **does not include `<bits/stdc++.h>`**. Installing GNU GCC via Homebrew fixes this cleanly.

Run **`APCP: Setup C++17 Environment`** inside VS Code, or run these 3 steps in Terminal:

1. **Xcode Command Line Tools**: `xcode-select --install`
2. **Homebrew**: `/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"`
3. **GNU GCC**: `brew install gcc`

### Windows

1. **MinGW-w64 (`g++`)**: `winget install --id BrechtSanders.WinLibs.POSIX.UCRT -e`
2. **Git for Windows (`bash.exe`)**: `winget install --id Git.Git -e`
3. **Python 3** *(recommended)*: `winget install --id Python.Python.3.12 -e`

---

## 🧪 Stress-Testing (Chấm trâu) Without Changing Code

Write your generator (`code_sinh.cpp`) exactly like you do in Code::Blocks on Windows:

```cpp
ofstream fo("code.inp");
// write random test case...
fo.close();

system("code.exe");
system("code_trau.exe");
if (system("fc code.out code.ans") != 0) {
    cout << "WRONG\n";
    return 0;
}
cout << "OK\n";
```

1. Run `code.cpp` once (creates `code.exe`).
2. Run `code_trau.cpp` once (creates `code_trau.exe`).
3. Run `code_sinh.cpp` — on macOS/Linux, APCP automatically injects `win_compat.h` so `code.exe` resolves to `./code.exe` and `fc` maps to `diff -bB --strip-trailing-cr`, while disabling the Time Limit watchdog!

---

## ⚙️ Extension Settings

| Setting | Default | Description |
| :--- | :--- | :--- |
| `cpRunner.uiTheme` | `"dark"` | Minimalist monochrome theme (`"dark"` or `"light"` — pure Black & White). |
| `cpRunner.timeLimit` | `5` | Time limit in seconds (`0` = Unlimited Time for Heuristic / Output-Only). |
| `cpRunner.memoryLimitMB` | `1024` | Memory limit in MB (MLE threshold & RAM safety net). |
| `cpRunner.stackLimitMB` | `64` | Stack limit in MB for deep recursion. |
| `cpRunner.cppStandard` | `"c++17"` | C++ standard (`c++14`, `c++17`, `c++20`, `c++23`). |
| `cpRunner.compiler` | `"auto"` | Compiler binary (`"auto"` finds newest Homebrew `g++` on macOS or `g++` on Windows/Linux). |
| `cpRunner.extraFlags` | `"-O2 -Wall -Wextra -Wshadow"` | Extra compiler flags. |
| `cpRunner.keepExecutable` | `true` | Keep `.exe` binary after running (required for stress-testing). |
| `cpRunner.enableWindowsCompat` | `true` | Auto-inject `win_compat.h` on macOS/Linux when `system(...)` is used. |
| `cpRunner.clearTerminal` | `true` | Clear terminal output before each run. |
| `cpRunner.language` | `"auto"` | UI & runner output language (`"auto"`, `"en"`, `"vi"`). |

---

## 🇻🇳 Tiếng Việt — Hướng dẫn Tải & Cài đặt từ A → Z

**APCP** giúp học sinh/sinh viên luyện thi **HSGQG, OLP 30/4, OLP Sinh viên, ICPC, Heuristic / Output-Only** trên MacBook & Windows với giao diện **tối giản Đen – Trắng (Dark / Light)** gọn gàng, không rối mắt và không bị bể chữ khi thu nhỏ khung Sidebar.

### Bước 1: Tải file cài đặt (`.vsix`)
👉 Bấm vào đây để tải bản mới nhất: **[apcp-1.2.0.vsix](https://github.com/ap-bipo/APCP/raw/main/releases/apcp-1.2.0.vsix)**

### Bước 2: Cài đặt vào VS Code / Cursor / Antigravity (chỉ mất 10 giây)
**Cách 1 (Bằng giao diện — dễ nhất):**
1. Mở **VS Code** (hoặc Cursor / Antigravity).
2. Mở mục **Extensions** (`Cmd + Shift + X` trên Mac hoặc `Ctrl + Shift + X` trên Windows).
3. Bấm dấu **`⋯`** ở góc trên phải khung Extensions → chọn **`Install from VSIX...`** → chọn file **`apcp-1.2.0.vsix`** vừa tải về.

**Cách 2 (Bằng 1 dòng lệnh Terminal):**
```bash
code --install-extension ~/Downloads/apcp-1.2.0.vsix
```
*(Nếu dùng Cursor thay `code` bằng `cursor`.)*

### Bước 3: Cài môi trường C++17 (nếu máy chưa có `<bits/stdc++.h>`)
1. Bấm biểu tượng **APCP** trên thanh bên trái → bấm **`Cài đặt`** (hoặc `Cmd/Ctrl + Shift + P` → **`APCP: Setup C++17 Environment`**).
2. Bấm **Cài đặt** cho các mục báo thiếu (`brew install gcc` trên Mac, MinGW-w64 & Git Bash trên Windows), sau đó bấm **Chạy thử C++17**.

### Bước 4: Dùng nhanh khi luyện đề
- **Biên dịch & chấm**: Mở file `.cpp` bất kỳ rồi nhấn **`F9`** (hoặc bấm nút **Chạy**).
- **Bài Heuristic / Output-Only (`Time = ∞`)**: Bấm nút **`∞ Vô hạn`** trên Sidebar — chạy không giới hạn thời gian tới khi bạn tự bấm **Dừng / `Ctrl+C`**, không tốn thêm RAM và vẫn giữ giới hạn RAM an toàn.
- **Đồng hồ làm bài**: Chuyển giữa **Đếm** (`2h / 3h / 5h` hoặc nhập số phút) và **Bấm** giờ, đồng bộ ngay trên Status Bar & Sidebar.
- **Đổi Dark / Light (Đen – Trắng)**: Bấm nút **☾ / ☀** ngay góc trên phải của Sidebar.

---

## 📄 License

MIT © [ap-bipo](https://github.com/ap-bipo)
