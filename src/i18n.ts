import * as vscode from 'vscode';

export type Lang = 'en' | 'vi';

export function resolveLang(setting?: string): Lang {
  if (setting === 'vi') {
    return 'vi';
  }
  if (setting === 'en') {
    return 'en';
  }
  return vscode.env.language.toLowerCase().startsWith('vi') ? 'vi' : 'en';
}

export interface Messages {
  runner: {
    noActiveCpp: string;
    saveFailed: string;
    missingGitBash: string;
    missingGccWarning: string;
    openSetupWizard: string;
    runAnyway: string;
    stoppedProcess: string;
    noRunningTerminal: string;
    unlimitedEnabled: string;
    unlimitedDisabled: (seconds: number) => string;
  };
  exam: {
    statusOn: string;
    statusOff: string;
    tooltipOn: string;
    tooltipOff: string;
    enabledNotice: string;
    disabledNotice: string;
  };
  timer: {
    modeCountdown: string;
    modeStopwatch: string;
    statusTooltipIdle: (mode: string) => string;
    statusTooltipRunning: (mode: string) => string;
    statusTooltipWarning: (remaining: string) => string;
    statusTooltipFinished: string;
    timeUpWarning: string;
    quickMenuTitle: string;
    quickMenuPlaceholder: string;
    actionStart: string;
    actionPause: string;
    actionReset: string;
    actionSwitchCountdown: string;
    actionSwitchStopwatch: string;
    actionPreset120: string;
    actionPreset180: string;
    actionPreset300: string;
    actionCustom: string;
    customPrompt: string;
    customInvalid: string;
  };
  sidebar: {
    runBtn: string;
    stopTooltip: string;
    unlimitedLabel: string;
    unlimitedTooltip: string;
    examLabel: string;
    examTooltip: string;
    countdownTab: string;
    stopwatchTab: string;
    startBtn: string;
    pauseBtn: string;
    resetTooltip: string;
    customMinutesPlaceholder: string;
    setBtn: string;
    timeLabel: string;
    secHint: string;
    ramLabel: string;
    stackLabel: string;
    stdLabel: string;
    setupBtn: string;
    settingsBtn: string;
    darkTooltip: string;
    lightTooltip: string;
  };
  wizard: {
    title: string;
    subtitle: string;
    recheckBtn: string;
    verifyBtn: string;
    verifyingBtn: string;
    installBtn: string;
    reinstallBtn: string;
    installStarted: (name: string) => string;
    readyBanner: string;
    notReadyBanner: string;
    statusOk: string;
    statusWarn: string;
    statusMissing: string;
    requiredTag: string;
    optionalTag: string;
    verifyTitle: string;
    verifyDesc: string;
    verifySuccess: string;
    verifyFail: string;
    platformLabels: {
      macArm: string;
      macIntel: string;
      windows: string;
      linux: string;
    };
    guideNoteMac: string;
    guideNoteWin: string;
    items: {
      xcodeClt: { name: string; desc: string };
      homebrew: { name: string; desc: string };
      gnuGcc: { name: string; desc: string; clangWarn: string };
      mingwGcc: { name: string; desc: string };
      gitBash: { name: string; desc: string };
      linuxGcc: { name: string; desc: string };
      python: { name: string; desc: string };
    };
  };
}

const EN_MESSAGES: Messages = {
  runner: {
    noActiveCpp: 'Open a C++ file (.cpp, .cc, .cxx) before running APCP.',
    saveFailed: 'Could not save the active C++ file before running.',
    missingGitBash:
      'Git Bash (bash.exe) was not found on Windows. Open Setup Wizard to install Git for Windows.',
    missingGccWarning:
      'GNU GCC (g++ with <bits/stdc++.h>) was not detected on your Mac. Open Setup Wizard for 1-click installation?',
    openSetupWizard: 'Open Setup Wizard',
    runAnyway: 'Run Anyway',
    stoppedProcess: 'Sent stop signal (Ctrl+C) to APCP terminal.',
    noRunningTerminal: 'No active APCP terminal is currently open.',
    unlimitedEnabled:
      'APCP: Unlimited Time (Heuristic Mode) ON — Memory Limit active; press Ctrl+C / Stop to interrupt.',
    unlimitedDisabled: (seconds: number) =>
      `APCP: Time Limit restored to ${seconds}s.`,
  },
  exam: {
    statusOn: '$(shield) Exam: ON',
    statusOff: '$(mortar-board) Exam',
    tooltipOn:
      'Exam Mode is ON (autocomplete & IntelliSense disabled). Click to restore your original settings.',
    tooltipOff:
      'Exam Mode is OFF. Click to disable autocomplete & IntelliSense for contest practice.',
    enabledNotice:
      'Exam Mode enabled: autocomplete, snippets, and hover hints are now hidden.',
    disabledNotice: 'Exam Mode disabled: your original editor settings have been restored.',
  },
  timer: {
    modeCountdown: 'Countdown',
    modeStopwatch: 'Stopwatch',
    statusTooltipIdle: (mode: string) =>
      `APCP Timer (${mode}) — paused. Click to start, reset, or configure.`,
    statusTooltipRunning: (mode: string) =>
      `APCP Timer (${mode}) — running. Click for timer controls.`,
    statusTooltipWarning: (remaining: string) =>
      `APCP Timer: ${remaining} remaining (≤ 15 min warning). Click for controls.`,
    statusTooltipFinished: 'APCP Timer: Time is up! Click to reset or choose a new duration.',
    timeUpWarning: 'APCP Contest Timer: Time is up!',
    quickMenuTitle: 'APCP Contest Timer',
    quickMenuPlaceholder: 'Choose a timer action or contest preset',
    actionStart: '$(play) Start Timer',
    actionPause: '$(debug-pause) Pause Timer',
    actionReset: '$(debug-restart) Reset Timer',
    actionSwitchCountdown: '$(history) Switch to Countdown Mode',
    actionSwitchStopwatch: '$(watch) Switch to Stopwatch Mode',
    actionPreset120: '$(clock) Preset: 120 min (Codeforces — 2h)',
    actionPreset180: '$(clock) Preset: 180 min (HSGQG — 3h)',
    actionPreset300: '$(clock) Preset: 300 min (ICPC — 5h)',
    actionCustom: '$(edit) Custom Countdown Minutes...',
    customPrompt: 'Enter countdown duration in minutes (1–600):',
    customInvalid: 'Please enter a whole number between 1 and 600.',
  },
  sidebar: {
    runBtn: 'Run',
    stopTooltip: 'Stop running process (Ctrl+C)',
    unlimitedLabel: 'No Limit',
    unlimitedTooltip: 'Toggle Unlimited Time (Heuristic / Output-Only mode — keeps Memory Limit active)',
    examLabel: 'Exam',
    examTooltip: 'Toggle Exam Mode (disables autocomplete & IntelliSense)',
    countdownTab: 'Down',
    stopwatchTab: 'Up',
    startBtn: 'Start',
    pauseBtn: 'Pause',
    resetTooltip: 'Reset timer',
    customMinutesPlaceholder: 'Min',
    setBtn: 'Set',
    timeLabel: 'Time',
    secHint: 'sec (0=∞)',
    ramLabel: 'RAM',
    stackLabel: 'Stack',
    stdLabel: 'C++',
    setupBtn: 'Setup',
    settingsBtn: 'Config',
    darkTooltip: 'Dark Mode (B&W)',
    lightTooltip: 'Light Mode (B&W)',
  },
  wizard: {
    title: 'APCP — C++17 Setup',
    subtitle:
      'Check prerequisites, install missing tools, and verify <bits/stdc++.h> compilation.',
    recheckBtn: 'Re-check',
    verifyBtn: 'Verify C++17',
    verifyingBtn: 'Verifying...',
    installBtn: 'Install',
    reinstallBtn: 'Re-run',
    installStarted: (name: string) =>
      `Opened "APCP Setup" terminal to install ${name}. Click "Re-check" when finished.`,
    readyBanner: 'Environment is ready for C++17 Competitive Programming.',
    notReadyBanner:
      'Some required tools are missing. Install them from top to bottom.',
    statusOk: 'Installed',
    statusWarn: 'Warning',
    statusMissing: 'Missing',
    requiredTag: 'Required',
    optionalTag: 'Recommended',
    verifyTitle: 'Verification — Compile & Run <bits/stdc++.h>',
    verifyDesc:
      'Compiles a temporary C++17 program using #include <bits/stdc++.h> to confirm everything works.',
    verifySuccess: 'C++17 & <bits/stdc++.h> compiled and ran successfully.',
    verifyFail: 'Verification failed. Check compiler output below:',
    platformLabels: {
      macArm: 'macOS (Apple Silicon)',
      macIntel: 'macOS (Intel)',
      windows: 'Windows',
      linux: 'Linux',
    },
    guideNoteMac:
      'Note: macOS default `g++` is Apple Clang and does NOT include `<bits/stdc++.h>`. Installing Homebrew GCC solves this cleanly.',
    guideNoteWin:
      'Note: APCP uses Git Bash (`bash.exe`) + MinGW-w64 (`g++`) with automatic 64MB stack (`-Wl,--stack`).',
    items: {
      xcodeClt: {
        name: '1. Xcode Command Line Tools',
        desc: 'Provides macOS system headers, linker, and SDK needed by GCC.',
      },
      homebrew: {
        name: '2. Homebrew Package Manager',
        desc: 'Installs GNU GCC and Python on macOS cleanly (auto-configures ~/.zprofile PATH).',
      },
      gnuGcc: {
        name: '3. GNU GCC (g++ with <bits/stdc++.h>)',
        desc: 'Real GNU g++ (g++-16 / g++-15 / g++-14) supporting <bits/stdc++.h> & __gnu_pbds.',
        clangWarn:
          'Only Apple Clang was found (`g++` lacks <bits/stdc++.h>). Install GNU GCC via Homebrew below.',
      },
      mingwGcc: {
        name: '1. MinGW-w64 (GNU g++)',
        desc: 'Provides g++ with <bits/stdc++.h> and Windows POSIX UCRT support.',
      },
      gitBash: {
        name: '2. Git for Windows (Git Bash)',
        desc: 'Provides bash.exe required to run the APCP judge script on Windows.',
      },
      linuxGcc: {
        name: '1. GNU GCC (g++)',
        desc: 'Provides g++ with <bits/stdc++.h> support.',
      },
      python: {
        name: '4. Python 3 (Precision Timer & Memory)',
        desc: 'Enables 0.001s runtime measurement (and peak RAM tracking via psapi on Windows).',
      },
    },
  },
};

const VI_MESSAGES: Messages = {
  runner: {
    noActiveCpp: 'Hãy mở một file C++ (.cpp, .cc, .cxx) trước khi chạy APCP.',
    saveFailed: 'Không thể tự động lưu file C++ trước khi biên dịch.',
    missingGitBash:
      'Không tìm thấy Git Bash (bash.exe) trên Windows. Hãy mở Setup Wizard để cài Git for Windows.',
    missingGccWarning:
      'Chưa phát hiện GNU GCC (g++ hỗ trợ <bits/stdc++.h>) trên máy Mac của bạn. Mở Setup Wizard để cài trong 1 click?',
    openSetupWizard: 'Mở Setup Wizard',
    runAnyway: 'Vẫn chạy thử',
    stoppedProcess: 'Đã gửi tín hiệu dừng (Ctrl+C) tới terminal APCP.',
    noRunningTerminal: 'Hiện không có terminal APCP nào đang mở.',
    unlimitedEnabled:
      'APCP: Đã bật Không giới hạn thời gian (Heuristic) — vẫn giữ Memory Limit; nhấn Ctrl+C / Stop để dừng.',
    unlimitedDisabled: (seconds: number) =>
      `APCP: Đã khôi phục Time Limit về ${seconds}s.`,
  },
  exam: {
    statusOn: '$(shield) Thi: ON',
    statusOff: '$(mortar-board) Thi',
    tooltipOn:
      'Chế độ thi đang BẬT (đã tắt hết gợi ý code & IntelliSense). Bấm để khôi phục cài đặt cũ.',
    tooltipOff:
      'Chế độ thi đang TẮT. Bấm để tắt toàn bộ gợi ý code khi luyện đề HSGQG/ICPC.',
    enabledNotice:
      'Đã bật Exam Mode: toàn bộ gợi ý code, snippet và hover đã được tạm ẩn.',
    disabledNotice: 'Đã tắt Exam Mode: cài đặt gợi ý code ban đầu của bạn đã được khôi phục.',
  },
  timer: {
    modeCountdown: 'Đếm ngược',
    modeStopwatch: 'Bấm giờ',
    statusTooltipIdle: (mode: string) =>
      `Đồng hồ APCP (${mode}) — đang dừng. Bấm để chạy, đặt lại hoặc chọn thời gian.`,
    statusTooltipRunning: (mode: string) =>
      `Đồng hồ APCP (${mode}) — đang chạy. Bấm để điều khiển nhanh.`,
    statusTooltipWarning: (remaining: string) =>
      `Đồng hồ APCP: Còn ${remaining} (cảnh báo ≤ 15 phút). Bấm để điều khiển.`,
    statusTooltipFinished: 'Đồng hồ APCP: Đã hết giờ! Bấm để đặt lại hoặc chọn mốc mới.',
    timeUpWarning: 'Đồng hồ thi APCP: Đã hết thời gian làm bài!',
    quickMenuTitle: 'Đồng hồ làm bài APCP',
    quickMenuPlaceholder: 'Chọn thao tác đồng hồ hoặc mốc thời gian thi',
    actionStart: '$(play) Bắt đầu chạy đồng hồ',
    actionPause: '$(debug-pause) Tạm dừng đồng hồ',
    actionReset: '$(debug-restart) Đặt lại đồng hồ',
    actionSwitchCountdown: '$(history) Chuyển sang Đếm ngược (Countdown)',
    actionSwitchStopwatch: '$(watch) Chuyển sang Bấm giờ tăng dần (Stopwatch)',
    actionPreset120: '$(clock) Mốc: 120 phút (Codeforces — 2h)',
    actionPreset180: '$(clock) Mốc: 180 phút (HSGQG — 3h)',
    actionPreset300: '$(clock) Mốc: 300 phút (ICPC — 5h)',
    actionCustom: '$(edit) Nhập số phút tùy chỉnh...',
    customPrompt: 'Nhập số phút đếm ngược (1–600):',
    customInvalid: 'Vui lòng nhập số nguyên từ 1 đến 600.',
  },
  sidebar: {
    runBtn: 'Chạy',
    stopTooltip: 'Dừng chương trình (Ctrl+C)',
    unlimitedLabel: 'Vô hạn',
    unlimitedTooltip: 'Bật/tắt chế độ Không giới hạn thời gian (Heuristic / Output-Only — vẫn giữ giới hạn RAM)',
    examLabel: 'Thi',
    examTooltip: 'Bật/tắt chế độ phòng thi (tắt toàn bộ gợi ý code & IntelliSense)',
    countdownTab: 'Đếm',
    stopwatchTab: 'Bấm',
    startBtn: 'Chạy',
    pauseBtn: 'Dừng',
    resetTooltip: 'Đặt lại đồng hồ',
    customMinutesPlaceholder: 'Phút',
    setBtn: 'Đặt',
    timeLabel: 'Thời gian',
    secHint: 'giây (0=∞)',
    ramLabel: 'RAM',
    stackLabel: 'Stack',
    stdLabel: 'C++',
    setupBtn: 'Cài đặt',
    settingsBtn: 'Tùy chọn',
    darkTooltip: 'Chế độ Tối (Đen & Trắng)',
    lightTooltip: 'Chế độ Sáng (Trắng & Đen)',
  },
  wizard: {
    title: 'APCP — Cài đặt C++17',
    subtitle:
      'Kiểm tra, cài đặt công cụ còn thiếu và chạy thử <bits/stdc++.h>.',
    recheckBtn: 'Kiểm tra',
    verifyBtn: 'Chạy thử C++17',
    verifyingBtn: 'Đang chạy...',
    installBtn: 'Cài đặt',
    reinstallBtn: 'Chạy lại',
    installStarted: (name: string) =>
      `Đã mở terminal "APCP Setup" để cài ${name}. Cài xong hãy bấm "Kiểm tra".`,
    readyBanner: 'Môi trường đã sẵn sàng cho lập trình thi đấu C++17.',
    notReadyBanner:
      'Một số thành phần bắt buộc còn thiếu. Hãy cài đặt lần lượt từ trên xuống.',
    statusOk: 'Đã cài',
    statusWarn: 'Cảnh báo',
    statusMissing: 'Chưa có',
    requiredTag: 'Bắt buộc',
    optionalTag: 'Khuyên dùng',
    verifyTitle: 'Kiểm chứng — Biên dịch & Chạy <bits/stdc++.h>',
    verifyDesc:
      'Biên dịch và chạy thử một file C++17 có #include <bits/stdc++.h> để xác nhận môi trường.',
    verifySuccess: 'Biên dịch & chạy C++17 (<bits/stdc++.h>) thành công.',
    verifyFail: 'Kiểm chứng thất bại. Xem chi tiết lỗi biên dịch bên dưới:',
    platformLabels: {
      macArm: 'macOS (Apple Silicon)',
      macIntel: 'macOS (Intel)',
      windows: 'Windows',
      linux: 'Linux',
    },
    guideNoteMac:
      'Lưu ý: Lệnh `g++` mặc định trên macOS là Apple Clang (KHÔNG có `<bits/stdc++.h>`). Cài GCC qua Homebrew sẽ khắc phục triệt để.',
    guideNoteWin:
      'Lưu ý: Trên Windows, APCP dùng Git Bash (`bash.exe`) + MinGW-w64 (`g++`) và tự cấp 64MB Stack (`-Wl,--stack`).',
    items: {
      xcodeClt: {
        name: '1. Xcode Command Line Tools',
        desc: 'Cung cấp header hệ thống, linker và macOS SDK cần thiết cho GCC.',
      },
      homebrew: {
        name: '2. Trình quản lý gói Homebrew',
        desc: 'Dùng để cài GNU GCC và Python chuẩn trên macOS (tự cấu hình PATH trong ~/.zprofile).',
      },
      gnuGcc: {
        name: '3. GNU GCC (g++ hỗ trợ <bits/stdc++.h>)',
        desc: 'Trình biên dịch GNU g++ thật (g++-16 / g++-15 / g++-14) hỗ trợ <bits/stdc++.h> & __gnu_pbds.',
        clangWarn:
          'Chỉ tìm thấy Apple Clang (g++ mặc định không có <bits/stdc++.h>). Hãy cài GNU GCC qua Homebrew ở nút bên cạnh.',
      },
      mingwGcc: {
        name: '1. MinGW-w64 (GNU g++)',
        desc: 'Cung cấp g++ hỗ trợ <bits/stdc++.h> cho Windows.',
      },
      gitBash: {
        name: '2. Git for Windows (Git Bash)',
        desc: 'Cung cấp bash.exe để chạy script chấm bài APCP trên Windows.',
      },
      linuxGcc: {
        name: '1. GNU GCC (g++)',
        desc: 'Cung cấp g++ hỗ trợ <bits/stdc++.h>.',
      },
      python: {
        name: '4. Python 3 (Đo Time 0.001s & Memory)',
        desc: 'Giúp đo thời gian chính xác tới mili-giây (và đo Peak RAM qua psapi trên Windows).',
      },
    },
  },
};

export function getMessages(lang: Lang): Messages {
  return lang === 'vi' ? VI_MESSAGES : EN_MESSAGES;
}
