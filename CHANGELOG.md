# Changelog

All notable changes to **APCP — macOS & Windows C++ Judge** will be documented in this file.

## [1.2.0] - 2026-12-11

### Changed
- **Minimalist Monochrome Redesign (Pure Black & White — Dark & Light)**:
  - Replaced multi-color accent themes with a clean, distraction-free **Black & White** palette (`cpRunner.uiTheme`: `dark` / `light`), featuring subtle **white neon glow** on Dark mode active controls.
  - Compact 1–2 word labels, crisp monochrome SVG icons, and fluid narrow-width grid layouts (`minmax(0, 1fr)`, tabular clock, responsive breakpoints) prevent text wrapping or overflow even in narrow sidebars.
  - Updated **Setup Wizard** and **Status Bar** items to match the pure monochrome aesthetic.
  - Updated terminal judge output (`scripts/run_cpp.sh`) to clean monochrome ANSI styling with compact 40-char hairlines that fit split terminals cleanly.

## [1.1.0] - 2026-12-11

### Added
- **Rebranded to APCP** with exclusive hand-lettered black-on-white **APCP** logo (`assets/icon.png` & monochrome `assets/sidebar-icon.svg`).
- **Unlimited Time Mode (`Time Limit = 0 / ∞`) for Heuristic & Output-Only Problems**:
  - 1-click **No Limit** toggle in Sidebar and Command Palette (`cpRunner.toggleUnlimitedTime`).
  - Disables the TLE watchdog with zero extra RAM overhead while keeping `memoryLimitMB` active as a RAM safety net.
  - Process-group `SIGINT` / `SIGTERM` cleanup (`set -m`) guarantees zero orphan `.exe` processes on manual stop (`Ctrl+C` / Stop button) while still reporting exact Elapsed Time, Peak RAM, and `STOP` verdict.
- **Contest & Practice Timer (`src/contestTimer.ts`)**:
  - Countdown mode (presets `120m` Codeforces, `180m` HSGQG, `300m` ICPC, or custom `1–600` minutes) and Stopwatch mode.
  - Synced live between the Status Bar (with Quick Menu on click) and Sidebar.
- **Quick Inline Sidebar Controls**:
  - Change `Time Limit` (`1s / 2s / 5s / ∞`), `Memory Limit`, `Stack Size`, and `C++14/17/20/23` directly from the Sidebar.
- **Improved Input Detection**:
  - Auto-detects both `freopen("task.INP", "r", stdin)` and `fopen("task.INP", "r")` (including macro patterns like `#define task "ABC"`).

## [1.0.0] - 2026-12-05

### Added
- **Online Judge C++ Runner (`F9` / `Cmd+Alt+N` / Play button)** with millisecond runtime, peak RAM, `AC`/`TLE`/`MLE`/`RTE`, and 64 MB stack support.
- **Code::Blocks Stress-Test Compatibility (`win_compat.h`)** on macOS & Linux.
- **Exam Mode Toggle**, **C++17 Setup Wizard**, and **Bilingual UI (`EN` / `VI`)**.
