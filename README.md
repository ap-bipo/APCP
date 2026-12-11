<div align="center">

<img src="assets/icon.png" alt="APCP Logo" width="140" />

# APCP — macOS & Windows C++ Judge

**Zero-config Competitive Programming C++ Runner for VS Code, Cursor, Antigravity & VSCodium**  
Built for **HSGQG · OLP · ICPC · Codeforces · Heuristic / Output-Only** contestants on macOS, Windows, and Linux.

<p>
  <a href="https://github.com/ap-bipo/APCP/raw/main/releases/apcp-1.1.0.vsix">
    <img src="https://img.shields.io/badge/Download_VSIX-v1.1.0-111827?style=for-the-badge&logo=visualstudiocode&logoColor=white" alt="Download APCP v1.1.0 VSIX" />
  </a>
  <img src="https://img.shields.io/badge/macOS_%7C_Windows_%7C_Linux-0EA5E9?style=for-the-badge" alt="Cross-platform" />
  <img src="https://img.shields.io/badge/C%2B%2B14%2F17%2F20%2F23-00599C?style=for-the-badge&logo=cplusplus&logoColor=white" alt="C++14/17/20/23" />
  <img src="https://img.shields.io/badge/License-MIT-10B981?style=for-the-badge" alt="MIT License" />
</p>

[⬇️ Download & Install (English)](#-download--install-10-seconds) · [🇻🇳 Hướng dẫn Tải & Cài đặt (Tiếng Việt)](#-tiếng-việt--hướng-dẫn-tải--cài-đặt-từ-a--z) · [✨ Features](#-features) · [🧪 Stress-Testing](#-stress-testing-chấm-trâu-without-changing-code)

</div>

---

## ⬇️ Download & Install (10 Seconds)

Works on **VS Code**, **Cursor**, **Antigravity**, and **VSCodium** (no Node.js required).

### Method 1: Install from `.vsix` *(Recommended)*

1. **Download the latest package**:  
   👉 **[Download `apcp-1.1.0.vsix`](https://github.com/ap-bipo/APCP/raw/main/releases/apcp-1.1.0.vsix)**
2. **Install inside VS Code**:
   - Open the **Extensions** panel (`Cmd + Shift + X` on macOS, `Ctrl + Shift + X` on Windows/Linux).
   - Click the **`⋯`** (Views and More Actions) button at the top-right corner of the Extensions panel.
   - Select **`Install from VSIX...`** and pick the downloaded `apcp-1.1.0.vsix` file.
   - *(Alternative CLI)*:
     ```bash
     code --install-extension ~/Downloads/apcp-1.1.0.vsix
     ```
3. **Set up your C++17 compiler (if you don't have GNU `g++` yet)**:
   - Click the **APCP** icon on the left Activity Bar → click **`🛠️ Setup C++17`** (or press `Cmd/Ctrl + Shift + P` → run **`APCP: Setup C++17 Environment`**).
   - Click **Install in Terminal** for any item marked ❌, then click **Verify C++17 & `<bits/stdc++.h>`**.
4. **Run your first C++ file**:
   - Open any `.cpp` file and press **`F9`** (or `Cmd + Alt + N` / `Ctrl + Alt + N` / click **▶**).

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

- **Online Judge Verdicts**: Automatically reports **`AC`**, **`TLE`** (watchdog kills infinite loops), **`MLE`**, **`Stopped by user`**, and detailed **`RTE`** (Segmentation Fault, Stack Overflow, Division by Zero, Assertion Failed) with **millisecond runtime** and **peak memory usage**.
- **Unlimited Time / Heuristic & Output-Only Mode (`Time Limit = 0 / ∞`)**: Toggle **`∞ No Time Limit (Heuristic)`** in 1 click on the Sidebar (or set `cpRunner.timeLimit = 0`) so long-running heuristic / simulated-annealing / output-only solvers run freely until you stop them manually (`Ctrl+C` or **Stop**). Uses **0 extra RAM**, keeps **Memory Limit** active as a RAM safety net, and cleanly terminates the entire child process group with zero orphan `.exe` processes left behind.
- **Contest & Practice Timer**: Built-in **Countdown** (presets `2h` Codeforces, `3h` HSGQG, `5h` ICPC, or custom `1–600` min) and **Stopwatch** synced between the **Status Bar** and **Sidebar**, with yellow warning at `≤ 15 min` remaining and time-up alert.
- **Custom Accent Colors**: 5 tech presets (**Cyan Neon**, **Cyber Purple**, **Matrix Green**, **Amber Gold**, **Crimson Rose**) + **custom HEX picker** applied live to the APCP Sidebar, Setup Wizard, and Terminal Judge output — without modifying your VS Code theme.
- **Quick Inline Sidebar Controls**: Change `Time Limit` (`1s / 2s / 5s / ∞`), `Memory Limit`, `Stack Size`, and `C++ Standard` (`c++14/17/20/23`) directly from the Sidebar.
- **Auto `.INP` / `.OUT` Detection**: Parses `freopen("ABC.INP", "r", stdin)`, `fopen("ABC.INP", "r")`, and macro patterns like `#define task "ABC"` + `freopen(task".INP", "r", stdin)`. Automatically switches to **Interactive Terminal Mode** if no input file exists.
- **Code::Blocks Stress-Testing on macOS (`win_compat.h`)**: Keep Windows stress-test code **100% unchanged** (`system("code.exe")`, `system("code_trau.exe")`, `system("fc code.out code.ans")`).
- **64 MB Stack Size by Default**: Prevents Stack Overflow on deep DFS / Tree DP on both macOS (`ulimit -s`) and Windows (`-Wl,--stack`).
- **Exam Mode (`Status Bar` 1-Click Toggle)**: Disables autocomplete, snippets, hover hints, and IntelliSense squiggles for contest simulation — restores your exact original settings in 1 click.
- **Interactive C++17 Setup Wizard (A → Z)** & **Bilingual UI (`EN` / `VI`)**.

---

## ⌨️ Keybindings & Commands

| Action | Shortcut (macOS) | Shortcut (Windows / Linux) | Command ID |
| :--- | :--- | :--- | :--- |
| **Build & Run C++** | `F9` or `Cmd + Alt + N` *(or click ▶)* | `F9` or `Ctrl + Alt + N` *(or click ▶)* | `cpRunner.run` |
| **Stop Running Process** | Sidebar / Command Palette (`Ctrl + C`) | Sidebar / Command Palette (`Ctrl + C`) | `cpRunner.stop` |
| **Toggle Unlimited Time (Heuristic)** | Sidebar button or Command Palette | Sidebar button or Command Palette | `cpRunner.toggleUnlimitedTime` |
| **Contest Timer Menu** | Click Timer on Status Bar | Click Timer on Status Bar | `cpRunner.timerQuickMenu` |
| **Toggle Exam Mode** | Click `Exam Mode` on Status Bar | Click `Exam Mode` on Status Bar | `cpRunner.toggleExamMode` |
| **Open Setup Wizard** | `APCP: Setup C++17 Environment` | `APCP: Setup C++17 Environment` | `cpRunner.openSetupWizard` |

---

## 🚀 C++17 Environment Setup (A → Z)

### macOS (Apple Silicon M1/M2/M3/M4 & Intel)

> **Why not default `g++` on macOS?**  
> macOS ships Apple Clang aliased as `g++`, which **does not include `<bits/stdc++.h>`**. Installing GNU GCC via Homebrew fixes this cleanly.

Run **`APCP: Setup C++17 Environment`** inside VS Code for 1-click setup, or run these 3 steps in Terminal:

1. **Install Xcode Command Line Tools**:
   ```bash
   xcode-select --install
   ```
2. **Install Homebrew**:
   ```bash
   /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
   ```
   *(On Apple Silicon Macs, follow the prompt to add `eval "$(/opt/homebrew/bin/brew shellenv)"` to `~/.zprofile`.)*
3. **Install GNU GCC (`g++` with `<bits/stdc++.h>`)**:
   ```bash
   brew install gcc
   ```

APCP automatically detects `g++-16` / `g++-15` / `g++-14` / `g++-13` and passes `-isysroot $(xcrun --show-sdk-path)`.

### Windows

1. **Install MinGW-w64 (`g++`)** (WinLibs):
   ```powershell
   winget install --id BrechtSanders.WinLibs.POSIX.UCRT -e
   ```
2. **Install Git for Windows** (provides `bash.exe` for the judge script):
   ```powershell
   winget install --id Git.Git -e
   ```
3. *(Recommended)* **Install Python** for millisecond timing & Peak RAM tracking:
   ```powershell
   winget install --id Python.Python.3.12 -e
   ```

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
| `cpRunner.timeLimit` | `5` | Time limit in seconds (`0` = Unlimited Time for Heuristic / Output-Only). |
| `cpRunner.memoryLimitMB` | `1024` | Memory limit in MB (MLE threshold & RAM safety net). |
| `cpRunner.stackLimitMB` | `64` | Stack limit in MB for deep recursion. |
| `cpRunner.cppStandard` | `"c++17"` | C++ standard (`c++14`, `c++17`, `c++20`, `c++23`). |
| `cpRunner.compiler` | `"auto"` | Compiler binary (`"auto"` finds newest Homebrew `g++` on macOS or `g++` on Windows/Linux). |
| `cpRunner.extraFlags` | `"-O2 -Wall -Wextra -Wshadow"` | Extra compiler flags. |
| `cpRunner.keepExecutable` | `true` | Keep `.exe` binary after running (required for stress-testing). |
| `cpRunner.enableWindowsCompat` | `true` | Auto-inject `win_compat.h` on macOS/Linux when `system(...)` is used. |
| `cpRunner.clearTerminal` | `true` | Clear terminal output before each run. |
| `cpRunner.accentTheme` | `"cyan"` | Accent color preset (`cyan`, `purple`, `emerald`, `amber`, `rose`, `custom`). |
| `cpRunner.customAccentColor` | `"#00E5FF"` | Custom HEX accent color (`#RRGGBB`) when `accentTheme` is `"custom"`. |
| `cpRunner.language` | `"auto"` | UI & runner output language (`"auto"`, `"en"`, `"vi"`). |

---

## 🇻🇳 Tiếng Việt — Hướng dẫn Tải & Cài đặt từ A → Z

**APCP** giúp học sinh/sinh viên luyện thi **HSGQG, OLP 30/4, OLP Sinh viên, ICPC, Heuristic / Output-Only** trên MacBook & Windows có trải nghiệm giống hệt máy chấm và Code::Blocks ngay trong VS Code.

### Bước 1: Tải file cài đặt (`.vsix`)
👉 Bấm vào đây để tải bản mới nhất: **[apcp-1.1.0.vsix](https://github.com/ap-bipo/APCP/raw/main/releases/apcp-1.1.0.vsix)**

### Bước 2: Cài đặt vào VS Code / Cursor / Antigravity (chỉ mất 10 giây)
**Cách 1 (Bằng giao diện — dễ nhất):**
1. Mở **VS Code** (hoặc Cursor / Antigravity).
2. Mở mục **Extensions** ở thanh bên trái (phím tắt `Cmd + Shift + X` trên Mac hoặc `Ctrl + Shift + X` trên Windows).
3. Bấm vào biểu tượng dấu **`⋯`** (ba chấm ngang) ở góc trên cùng bên phải của khung Extensions.
4. Chọn **`Install from VSIX...`** → chọn file **`apcp-1.1.0.vsix`** bạn vừa tải về → xong!

**Cách 2 (Bằng 1 dòng lệnh Terminal):**
```bash
code --install-extension ~/Downloads/apcp-1.1.0.vsix
```
*(Nếu dùng Cursor thay `code` bằng `cursor`.)*

### Bước 3: Cài môi trường C++17 trong 1 phút (nếu máy chưa có `<bits/stdc++.h>`)
1. Bấm vào biểu tượng **APCP** trên thanh bên trái VS Code → bấm **`🛠️ Cài C++17`** (hoặc nhấn `Cmd + Shift + P` / `Ctrl + Shift + P` → gõ **`APCP: Setup C++17 Environment`**).
2. Bấm lần lượt các nút **Cài trong Terminal** cho các mục báo ❌:
   - **Trên macOS**: Xcode Command Line Tools → Homebrew → **GNU GCC (`brew install gcc`)** *(lưu ý: `g++` mặc định của macOS là Apple Clang, không có `<bits/stdc++.h>`, cài GNU GCC sẽ khắc phục hoàn toàn)* → Python 3 *(khuyên dùng)*.
   - **Trên Windows**: MinGW-w64 (`g++`) → Git for Windows (Git Bash) → Python 3 *(khuyên dùng)*.
3. Bấm **Chạy thử C++17 & `<bits/stdc++.h>`** để kiểm chứng biên dịch thành công ✅.

### Bước 4: Cách sử dụng nhanh khi làm bài
- **Chạy & chấm bài**: Mở bất kỳ file `.cpp` nào và nhấn **`F9`** (hoặc `Cmd + Alt + N` / `Ctrl + Alt + N` / nút **▶** góc trên phải).
- **Chế độ Heuristic / Output-Only (`Time Limit = ∞`)**: Bấm nút **`∞ Không giới hạn (Heuristic)`** ngay trên Sidebar (hoặc đặt `Time Limit = 0`). Chương trình sẽ chạy tự do tới khi bạn bấm `Ctrl + C` hoặc **Stop** — không tốn thêm RAM, vẫn giữ giới hạn RAM an toàn và tự dọn sạch tiến trình con.
- **Đồng hồ làm bài (Contest Timer)**: Chuyển giữa **Đếm ngược** (`2h` CF, `3h` HSGQG, `5h` ICPC hoặc tự nhập số phút) và **Bấm giờ**, hiển thị liên tục trên Status Bar góc dưới phải, tự đổi màu cảnh báo vàng khi còn `≤ 15 phút`.
- **Chỉnh màu & Cấu hình nhanh**: Đổi nhanh bảng màu nhấn (5 preset + chọn mã HEX tùy thích) cho Sidebar & Terminal chấm bài, và chỉnh trực tiếp `Time Limit`, `Memory Limit`, `Stack Size`, `C++14/17/20/23` ngay trong Sidebar.
- **Tự nhận `.INP` / `.OUT`**: Hỗ trợ `freopen("tenbai.INP", "r", stdin)`, `fopen("tenbai.INP", "r")`, hoặc `#define task "tenbai"`. Nếu chưa có file `.INP`, tự chuyển sang nhập tay trên Terminal.
- **Chế độ phòng thi (Exam Mode)**: Bấm **`Exam Mode: OFF`** ở góc dưới bên phải VS Code để tắt sạch gợi ý code; bấm lại để khôi phục cài đặt cũ.
- **Chấm trâu (Stress Test)**: Giữ nguyên `system("code.exe")`, `system("code_trau.exe")`, `system("fc code.out code.ans")` chạy mượt trên cả MacBook lẫn Windows!

---

## 📄 License

MIT © [ap-bipo](https://github.com/ap-bipo)
