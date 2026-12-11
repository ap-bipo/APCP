# Changelog

All notable changes to **APCP — macOS & Windows C++ Judge** will be documented in this file.

## [1.1.0] - 2026-12-11

### Added
- **Rebranded to APCP** with exclusive hand-lettered black-on-white **APCP** logo (`assets/icon.png` & monochrome `assets/sidebar-icon.svg`).
- **Unlimited Time Mode (`Time Limit = 0 / ∞`) for Heuristic & Output-Only Problems**:
  - 1-click **No Time Limit (Heuristic)** toggle in Sidebar and Command Palette (`cpRunner.toggleUnlimitedTime`).
  - Disables the TLE watchdog with zero extra RAM overhead while keeping `memoryLimitMB` active as a RAM safety net.
  - Process-group `SIGINT` / `SIGTERM` cleanup (`set -m`) guarantees zero orphan `.exe` processes on manual stop (`Ctrl+C` / Stop button) while still reporting exact Elapsed Time, Peak RAM, and `⏹ Stopped by user` verdict.
- **Contest & Practice Timer (`src/contestTimer.ts`)**:
  - Countdown mode (presets `120m` Codeforces, `180m` HSGQG, `300m` ICPC, or custom `1–600` minutes) and Stopwatch mode.
  - Synced live between the Status Bar (with Quick Menu on click) and Sidebar, with warning highlight at `≤ 15 min` remaining and time-up notification.
- **Custom Accent Colors (`src/themePalette.ts`)**:
  - 5 built-in presets (**Cyan Neon**, **Cyber Purple**, **Matrix Green**, **Amber Gold**, **Crimson Rose**) plus custom `#RRGGBB` HEX picker applied live to the APCP Sidebar, Setup Wizard, and Terminal Judge output (TrueColor ANSI) without touching your VS Code theme.
- **Quick Inline Sidebar Controls**:
  - Change `Time Limit` (`1s / 2s / 5s / ∞`), `Memory Limit`, `Stack Size`, and `C++14/17/20/23` directly from the Sidebar.
- **Improved Input Detection**:
  - Auto-detects both `freopen("task.INP", "r", stdin)` and `fopen("task.INP", "r")` (including macro patterns like `#define task "ABC"`).

## [1.0.0] - 2026-12-05

### Added
- **Online Judge C++ Runner (`F9` / `Cmd+Alt+N` / Play button)**:
  - Measures execution time to millisecond precision and tracks peak memory (`AC`, `TLE`, `MLE`, `RTE`).
  - Automatic Time Limit watchdog (kills infinite loops cleanly on macOS, Windows, and Linux).
  - 64 MB stack support (`ulimit -s` on macOS/Linux and `-Wl,--stack` linker flag on Windows MinGW).
  - Auto-detects `fopen("task.INP", "r")` or `fopen(task".INP", "r")` macro patterns; seamlessly switches to interactive terminal input when no `.INP` file is present.
- **Code::Blocks Stress-Test Compatibility on macOS & Linux (`win_compat.h`)**:
  - Automatically translates `system("code.exe")`, `system("fc code.out code.ans")`, `cls`, and `> nul` so Windows/Code::Blocks test generators run unmodified on macOS and Linux.
  - Auto-disables the Time Limit watchdog when `system(...)` is detected.
- **Exam Mode Toggle (`Status Bar`)**:
  - 1-click toggle on the bottom-right status bar to disable autocomplete, snippets, IntelliSense, and hover hints during contest practice, and cleanly restore your exact previous settings afterward.
- **C++17 Setup Wizard**:
  - Interactive Webview panel checking Xcode CLT, Homebrew, GNU GCC (`<bits/stdc++.h>`), MinGW-w64, Git Bash, and Python 3 with 1-click terminal installation and live `<bits/stdc++.h>` verification.
- **Bilingual UI (English & Vietnamese)**:
  - Automatic or configurable via `cpRunner.language` (`auto`, `en`, `vi`).
