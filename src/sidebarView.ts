import * as crypto from 'crypto';
import * as vscode from 'vscode';
import { ContestTimerManager, TimerMode, TimerSnapshot } from './contestTimer';
import { ExamModeManager } from './examMode';
import { getMessages, resolveLang } from './i18n';
import { resolveUiTheme, UiThemeMode } from './themePalette';

const LAST_TIME_LIMIT_KEY = 'cpRunner.lastNonZeroTimeLimit';
const VALID_STANDARDS = new Set(['c++14', 'c++17', 'c++20', 'c++23']);
const MEMORY_OPTIONS = [
  { value: 256, label: '256M' },
  { value: 512, label: '512M' },
  { value: 1024, label: '1G' },
  { value: 2048, label: '2G' },
  { value: 4096, label: '4G' },
  { value: 8192, label: '8G' },
];
const STACK_OPTIONS = [
  { value: 64, label: '64M' },
  { value: 128, label: '128M' },
  { value: 256, label: '256M' },
  { value: 512, label: '512M' },
];

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildCompactSelectOptions(
  options: readonly { value: number; label: string }[],
  current: number
): string {
  const hasCurrent = options.some((o) => o.value === current);
  const list = hasCurrent
    ? [...options]
    : [...options, { value: current, label: `${current}M` }].sort((a, b) => a.value - b.value);

  return list
    .map((opt) => {
      const selected = opt.value === current ? ' selected' : '';
      return `<option value="${opt.value}"${selected}>${escapeHtml(opt.label)}</option>`;
    })
    .join('');
}

interface SidebarMessage {
  command?: string;
  value?: unknown;
  mode?: unknown;
  minutes?: unknown;
}

export class CpRunnerSidebarProvider implements vscode.WebviewViewProvider, vscode.Disposable {
  public static readonly viewType = 'cpRunner.sidebarView';

  private view?: vscode.WebviewView;
  private readonly disposables: vscode.Disposable[] = [];

  constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly examMode: ExamModeManager,
    private readonly contestTimer: ContestTimerManager
  ) {
    this.disposables.push(
      this.examMode.onDidChange(() => this.refresh()),
      this.contestTimer.onDidTick((snapshot) => {
        void this.postTimerTick(snapshot);
      }),
      vscode.workspace.onDidChangeConfiguration((e) => {
        if (e.affectsConfiguration('cpRunner')) {
          this.refresh();
        }
      })
    );
  }

  private async postTimerTick(snapshot: TimerSnapshot): Promise<void> {
    if (!this.view) {
      return;
    }
    try {
      await this.view.webview.postMessage({ type: 'timerTick', snapshot });
    } catch {
      // Ignore if view was disposed mid-post
    }
  }

  public resolveWebviewView(
    webviewView: vscode.WebviewView,
    _context: vscode.WebviewViewResolveContext,
    _token: vscode.CancellationToken
  ): void {
    this.view = webviewView;
    webviewView.webview.options = {
      enableScripts: true,
    };

    webviewView.webview.onDidReceiveMessage(
      async (message: SidebarMessage) => {
        if (!message || typeof message.command !== 'string') {
          return;
        }
        await this.handleMessage(message);
      },
      null,
      this.disposables
    );

    webviewView.onDidDispose(
      () => {
        this.view = undefined;
      },
      null,
      this.disposables
    );

    this.refresh();
  }

  private async handleMessage(message: SidebarMessage): Promise<void> {
    const config = vscode.workspace.getConfiguration('cpRunner');

    switch (message.command) {
      case 'run':
        await vscode.commands.executeCommand('cpRunner.run');
        break;
      case 'stop':
        await vscode.commands.executeCommand('cpRunner.stop');
        break;
      case 'toggleExamMode':
        await vscode.commands.executeCommand('cpRunner.toggleExamMode');
        break;
      case 'toggleUnlimitedTime':
        await vscode.commands.executeCommand('cpRunner.toggleUnlimitedTime');
        break;
      case 'openSetupWizard':
        await vscode.commands.executeCommand('cpRunner.openSetupWizard');
        break;
      case 'openSettings':
        await vscode.commands.executeCommand('workbench.action.openSettings', 'cpRunner');
        break;
      case 'setUiTheme':
        if (message.value === 'dark' || message.value === 'light') {
          await config.update(
            'uiTheme',
            message.value as UiThemeMode,
            vscode.ConfigurationTarget.Global
          );
        }
        break;
      case 'setTimeLimit': {
        const parsed = Number(message.value);
        if (Number.isFinite(parsed)) {
          const clamped = Math.max(0, Math.min(300, Math.round(parsed)));
          if (clamped > 0) {
            await this.context.globalState.update(LAST_TIME_LIMIT_KEY, clamped);
          }
          await config.update('timeLimit', clamped, vscode.ConfigurationTarget.Global);
        }
        break;
      }
      case 'setMemoryLimit': {
        const parsed = Number(message.value);
        if (Number.isFinite(parsed)) {
          const clamped = Math.max(64, Math.min(16384, Math.round(parsed)));
          await config.update('memoryLimitMB', clamped, vscode.ConfigurationTarget.Global);
        }
        break;
      }
      case 'setStackLimit': {
        const parsed = Number(message.value);
        if (Number.isFinite(parsed)) {
          const clamped = Math.max(8, Math.min(1024, Math.round(parsed)));
          await config.update('stackLimitMB', clamped, vscode.ConfigurationTarget.Global);
        }
        break;
      }
      case 'setCppStandard':
        if (typeof message.value === 'string' && VALID_STANDARDS.has(message.value)) {
          await config.update('cppStandard', message.value, vscode.ConfigurationTarget.Global);
        }
        break;
      case 'timerToggle':
        this.contestTimer.toggleStartPause();
        break;
      case 'timerReset':
        this.contestTimer.reset();
        break;
      case 'timerSetMode':
        if (message.mode === 'countdown' || message.mode === 'stopwatch') {
          await this.contestTimer.setMode(message.mode as TimerMode);
        }
        break;
      case 'timerSetMinutes': {
        const mins = Number(message.minutes);
        if (Number.isFinite(mins)) {
          await this.contestTimer.setCountdownMinutes(mins);
        }
        break;
      }
    }
  }

  public refresh(): void {
    if (!this.view) {
      return;
    }

    const config = vscode.workspace.getConfiguration('cpRunner');
    const lang = resolveLang(config.get<string>('language', 'auto'));
    const m = getMessages(lang).sidebar;
    const theme = resolveUiTheme(config);

    const timeLimit = config.get<number>('timeLimit', 5);
    const isUnlimited = timeLimit <= 0;
    const memoryLimitMB = config.get<number>('memoryLimitMB', 1024);
    const stackLimitMB = config.get<number>('stackLimitMB', 64);
    const cppStd = config.get<string>('cppStandard', 'c++17');
    const examEnabled = this.examMode.isEnabled();
    const timer = this.contestTimer.getSnapshot();
    const nonce = crypto.randomBytes(16).toString('hex');

    const timerClass = timer.isFinished
      ? 'timer-display timer-finished'
      : timer.isWarning
        ? 'timer-display timer-warning'
        : timer.running
          ? 'timer-display timer-running'
          : 'timer-display';

    const timePillsHtml = [
      { val: 1, label: '1s' },
      { val: 2, label: '2s' },
      { val: 5, label: '5s' },
      { val: 0, label: '∞' },
    ]
      .map((item) => {
        const active = isUnlimited ? item.val === 0 : timeLimit === item.val;
        return `<button class="pill${active ? ' active' : ''}" data-cmd="setTimeLimit" data-value="${item.val}">${item.label}</button>`;
      })
      .join('');

    const stdPillsHtml = [
      { val: 'c++14', label: '14' },
      { val: 'c++17', label: '17' },
      { val: 'c++20', label: '20' },
      { val: 'c++23', label: '23' },
    ]
      .map((item) => {
        const active = cppStd === item.val;
        return `<button class="pill${active ? ' active' : ''}" data-cmd="setCppStandard" data-value="${item.val}" title="${item.val.toUpperCase()}">${item.label}</button>`;
      })
      .join('');

    const timerPresetsHtml = [
      { mins: 120, label: '2h' },
      { mins: 180, label: '3h' },
      { mins: 300, label: '5h' },
    ]
      .map((p) => {
        const active = timer.countdownMinutes === p.mins;
        return `<button class="micro-pill timer-preset${active ? ' active' : ''}" data-mins="${p.mins}">${p.label}</button>`;
      })
      .join('');

    this.view.webview.html = `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    :root {
      --bg: ${theme.bg};
      --surface: ${theme.surface};
      --surface-hover: ${theme.surfaceHover};
      --surface-active: ${theme.surfaceActive};
      --fg: ${theme.fg};
      --fg-muted: ${theme.fgMuted};
      --fg-inv: ${theme.fgInverse};
      --border: ${theme.border};
      --border-strong: ${theme.borderStrong};
      --neon-glow: ${theme.neonGlow};
      --neon-soft: ${theme.neonSoft};
      --input-bg: ${theme.inputBg};
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: var(--bg);
      color: var(--fg);
      font-family: var(--vscode-font-family, -apple-system, BlinkMacSystemFont, sans-serif);
      font-size: 12px;
      line-height: 1.3;
      overflow-x: hidden;
    }
    .wrap {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 10px 8px 12px;
      width: 100%;
    }
    button, input, select {
      font-family: inherit;
      color: inherit;
    }
    button {
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--fg);
      border-radius: 6px;
      cursor: pointer;
      padding: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      min-width: 0;
      transition: background 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease, transform 0.1s ease;
    }
    button:hover {
      background: var(--surface-hover);
      border-color: var(--border-strong);
    }
    button:active {
      transform: scale(0.985);
    }
    .trunc {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      min-width: 0;
    }

    /* Header */
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      padding: 2px 2px 6px;
      border-bottom: 1px solid var(--border);
    }
    .logo-wrap {
      display: inline-flex;
      align-items: center;
      min-width: 0;
    }
    .theme-seg {
      display: inline-flex;
      padding: 2px;
      gap: 2px;
      border-radius: 6px;
      background: var(--surface);
      border: 1px solid var(--border);
      flex-shrink: 0;
    }
    .theme-btn {
      width: 22px;
      height: 20px;
      border: none;
      border-radius: 4px;
      background: transparent;
      color: var(--fg-muted);
    }
    .theme-btn:hover {
      background: var(--surface-hover);
      color: var(--fg);
    }
    .theme-btn.active {
      background: var(--surface-active);
      color: var(--fg-inv);
      box-shadow: var(--neon-soft);
    }

    /* Primary Actions */
    .row-run {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 34px;
      gap: 6px;
    }
    .btn-run {
      height: 34px;
      padding: 0 10px;
      background: var(--surface-active);
      color: var(--fg-inv);
      border-color: var(--surface-active);
      font-weight: 700;
      font-size: 12.5px;
      justify-content: space-between;
      box-shadow: var(--neon-glow);
    }
    .btn-run:hover {
      background: var(--surface-active);
      border-color: var(--surface-active);
      filter: brightness(0.94);
    }
    .btn-run-left {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
    }
    .kbd {
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 10px;
      font-weight: 700;
      padding: 1px 5px;
      border-radius: 4px;
      border: 1px solid currentColor;
      opacity: 0.72;
      flex-shrink: 0;
    }
    .btn-icon {
      width: 34px;
      height: 34px;
      flex-shrink: 0;
    }

    /* Mode Toggles */
    .row-2 {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      gap: 6px;
    }
    .btn-toggle {
      height: 30px;
      padding: 0 7px;
      font-size: 11px;
      font-weight: 600;
    }
    .btn-toggle.on {
      background: var(--surface-active);
      color: var(--fg-inv);
      border-color: var(--surface-active);
      box-shadow: var(--neon-soft);
    }

    /* Cards */
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 8px;
      display: flex;
      flex-direction: column;
      gap: 7px;
    }

    /* Timer */
    .timer-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 4px;
      flex-wrap: wrap;
    }
    .seg-mini {
      display: inline-flex;
      padding: 2px;
      gap: 2px;
      background: var(--bg);
      border: 1px solid var(--border);
      border-radius: 5px;
    }
    .seg-mini button {
      border: none;
      background: transparent;
      color: var(--fg-muted);
      font-size: 10.5px;
      font-weight: 600;
      padding: 2px 7px;
      border-radius: 3px;
    }
    .seg-mini button.active {
      background: var(--surface-active);
      color: var(--fg-inv);
    }
    .micro-row {
      display: inline-flex;
      gap: 3px;
    }
    .micro-pill {
      padding: 2px 6px;
      font-size: 10px;
      font-weight: 600;
      border-radius: 4px;
      background: var(--bg);
      color: var(--fg-muted);
    }
    .micro-pill.active {
      background: var(--surface-active);
      color: var(--fg-inv);
      border-color: var(--surface-active);
    }
    .timer-display {
      font-family: var(--vscode-editor-font-family, monospace);
      font-variant-numeric: tabular-nums;
      font-size: clamp(18px, 11.5vw, 24px);
      font-weight: 800;
      letter-spacing: 0.05em;
      text-align: center;
      padding: 7px 4px;
      border-radius: 6px;
      background: var(--bg);
      border: 1px solid var(--border);
      color: var(--fg);
      white-space: nowrap;
      overflow: hidden;
    }
    .timer-display.timer-running {
      border-color: var(--border-strong);
      box-shadow: var(--neon-soft);
    }
    .timer-display.timer-warning {
      border-style: dashed;
      border-color: var(--border-strong);
      animation: monoPulse 1.4s ease-in-out infinite;
    }
    .timer-display.timer-finished {
      background: var(--surface-active);
      color: var(--fg-inv);
      border-color: var(--surface-active);
      box-shadow: var(--neon-glow);
    }
    @keyframes monoPulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.55; }
    }
    .timer-actions {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 30px;
      gap: 5px;
    }
    .btn-sm {
      height: 28px;
      padding: 0 8px;
      font-size: 11.5px;
      font-weight: 600;
    }
    .btn-sm.active-solid {
      background: var(--surface-active);
      color: var(--fg-inv);
      border-color: var(--surface-active);
      box-shadow: var(--neon-soft);
    }
    .btn-sm-icon {
      width: 30px;
      height: 28px;
    }
    .timer-custom-row {
      display: flex;
      gap: 5px;
      align-items: center;
    }
    .hidden {
      display: none !important;
    }

    /* Inputs & Selects */
    input[type="number"], select {
      background: var(--input-bg);
      color: var(--fg);
      border: 1px solid var(--border);
      border-radius: 5px;
      height: 26px;
      padding: 0 6px;
      font-size: 11px;
      font-family: var(--vscode-editor-font-family, monospace);
      outline: none;
    }
    input[type="number"]:focus, select:focus {
      border-color: var(--border-strong);
    }
    .num-flex {
      flex: 1;
      min-width: 0;
      text-align: center;
    }
    .btn-set {
      height: 26px;
      padding: 0 9px;
      font-size: 11px;
      font-weight: 600;
      flex-shrink: 0;
    }

    /* Limits */
    .field-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 11px;
      color: var(--fg-muted);
      margin-bottom: 4px;
    }
    .field-val {
      font-family: var(--vscode-editor-font-family, monospace);
      font-weight: 700;
      color: var(--fg);
    }
    .grid-4 {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 4px;
    }
    .pill {
      height: 25px;
      font-size: 11px;
      font-weight: 600;
      border-radius: 5px;
      background: var(--bg);
      color: var(--fg-muted);
    }
    .pill.active {
      background: var(--surface-active);
      color: var(--fg-inv);
      border-color: var(--surface-active);
      box-shadow: var(--neon-soft);
    }
    .inline-sec {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      margin-top: 5px;
      font-size: 10.5px;
      color: var(--fg-muted);
    }
    .num-fixed {
      width: 56px;
      text-align: center;
      flex-shrink: 0;
    }
    .sel-col {
      display: flex;
      flex-direction: column;
      gap: 3px;
      min-width: 0;
    }
    .sel-col label {
      font-size: 10.5px;
      color: var(--fg-muted);
    }
    .sel-col select {
      width: 100%;
      min-width: 0;
    }

    /* Footer */
    .btn-foot {
      height: 28px;
      padding: 0 8px;
      font-size: 11px;
      font-weight: 600;
      background: transparent;
      color: var(--fg-muted);
    }
    .btn-foot:hover {
      color: var(--fg);
    }

    @media (max-width: 195px) {
      .kbd { display: none; }
      .wrap { padding: 8px 6px; }
      .card { padding: 6px; }
    }
  </style>
</head>
<body>
  <div class="wrap">
    <!-- Minimal Header: Hand-drawn APCP Wordmark + Dark/Light Switch -->
    <div class="header">
      <div class="logo-wrap" title="APCP">
        <svg width="52" height="22" viewBox="0 0 46 22" fill="none" aria-label="APCP">
          <path d="M5.2 17.5C6.8 13.1 8.5 8.2 9.7 4.9C11.2 8.3 12.8 13 12.8 17C12.8 17.5 12.4 17.8 12 18" stroke="var(--fg)" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M4 13.5C5.9 11.9 8.9 11.9 11 12.2" stroke="var(--fg)" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M17.2 16.5C17 12.8 16.5 9.2 15.8 6.4" stroke="var(--fg)" stroke-width="2.3" stroke-linecap="round"/>
          <path d="M14.3 5.9C17 4.4 21.3 4.8 21.7 7.5C22 9.9 19.5 11.6 17 12.5" stroke="var(--fg)" stroke-width="2.3" stroke-linecap="round"/>
          <path d="M29.4 9.9C29.3 7.9 26.8 7.8 25.1 9.4C23.5 11.2 23 14.6 24.5 16.2C26 17.6 28.8 17 30.3 15.3" stroke="var(--fg)" stroke-width="2.3" stroke-linecap="round"/>
          <path d="M35.4 17C35 13.2 34.4 9.7 33.6 7.2" stroke="var(--fg)" stroke-width="2.3" stroke-linecap="round"/>
          <path d="M31.9 6.7C34.8 5.4 39.7 5.6 40.2 8.3C40.5 10.7 38 12.4 35.1 13.2" stroke="var(--fg)" stroke-width="2.3" stroke-linecap="round"/>
        </svg>
      </div>
      <div class="theme-seg">
        <button class="theme-btn${theme.mode === 'dark' ? ' active' : ''}" data-cmd="setUiTheme" data-value="dark" title="${escapeHtml(m.darkTooltip)}" aria-label="${escapeHtml(m.darkTooltip)}">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
        </button>
        <button class="theme-btn${theme.mode === 'light' ? ' active' : ''}" data-cmd="setUiTheme" data-value="light" title="${escapeHtml(m.lightTooltip)}" aria-label="${escapeHtml(m.lightTooltip)}">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
        </button>
      </div>
    </div>

    <!-- Primary Run + Stop -->
    <div class="row-run">
      <button class="btn-run" data-cmd="run">
        <span class="btn-run-left">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" style="flex-shrink:0"><polygon points="6 4 20 12 6 20 6 4"/></svg>
          <span class="trunc">${escapeHtml(m.runBtn)}</span>
        </span>
        <span class="kbd">F9</span>
      </button>
      <button class="btn-icon" data-cmd="stop" title="${escapeHtml(m.stopTooltip)}" aria-label="${escapeHtml(m.stopTooltip)}">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="5" width="14" height="14" rx="2"/></svg>
      </button>
    </div>

    <!-- Quick Mode Toggles -->
    <div class="row-2">
      <button class="btn-toggle${isUnlimited ? ' on' : ''}" data-cmd="toggleUnlimitedTime" title="${escapeHtml(m.unlimitedTooltip)}">
        <span style="font-size:13px;line-height:1;flex-shrink:0">∞</span>
        <span class="trunc">${escapeHtml(m.unlimitedLabel)}</span>
      </button>
      <button class="btn-toggle${examEnabled ? ' on' : ''}" data-cmd="toggleExamMode" title="${escapeHtml(m.examTooltip)}">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
        <span class="trunc">${escapeHtml(m.examLabel)}</span>
      </button>
    </div>

    <!-- Minimalist Timer Card -->
    <div class="card">
      <div class="timer-top">
        <div class="seg-mini">
          <button id="tab-countdown" class="${timer.mode === 'countdown' ? 'active' : ''}" data-timer-mode="countdown">${escapeHtml(m.countdownTab)}</button>
          <button id="tab-stopwatch" class="${timer.mode === 'stopwatch' ? 'active' : ''}" data-timer-mode="stopwatch">${escapeHtml(m.stopwatchTab)}</button>
        </div>
        <div id="timer-presets-wrap" class="micro-row${timer.mode === 'stopwatch' ? ' hidden' : ''}">
          ${timerPresetsHtml}
        </div>
      </div>

      <div id="timer-display" class="${timerClass}">${escapeHtml(timer.displayText)}</div>

      <div class="timer-actions">
        <button id="timer-toggle-btn" class="btn-sm${timer.running ? ' active-solid' : ''}" data-cmd="timerToggle">
          <span class="trunc">${escapeHtml(timer.running ? m.pauseBtn : m.startBtn)}</span>
        </button>
        <button class="btn-sm-icon" data-cmd="timerReset" title="${escapeHtml(m.resetTooltip)}" aria-label="${escapeHtml(m.resetTooltip)}">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>
        </button>
      </div>

      <div id="timer-countdown-controls" class="timer-custom-row${timer.mode === 'stopwatch' ? ' hidden' : ''}">
        <input id="timer-custom-min" class="num-flex" type="number" min="1" max="600" value="${timer.countdownMinutes}" placeholder="${escapeHtml(m.customMinutesPlaceholder)}" />
        <button id="timer-set-btn" class="btn-set">${escapeHtml(m.setBtn)}</button>
      </div>
    </div>

    <!-- Compact Judge Limits Card -->
    <div class="card">
      <div>
        <div class="field-head">
          <span>${escapeHtml(m.timeLabel)}</span>
          <span class="field-val">${escapeHtml(isUnlimited ? '∞' : `${timeLimit}s`)}</span>
        </div>
        <div class="grid-4">${timePillsHtml}</div>
        <div class="inline-sec">
          <span class="trunc">${escapeHtml(m.secHint)}</span>
          <input id="cfg-time-limit" class="num-fixed" type="number" min="0" max="300" value="${timeLimit}" />
        </div>
      </div>

      <div class="row-2">
        <div class="sel-col">
          <label for="cfg-memory-limit">${escapeHtml(m.ramLabel)}</label>
          <select id="cfg-memory-limit">
            ${buildCompactSelectOptions(MEMORY_OPTIONS, memoryLimitMB)}
          </select>
        </div>
        <div class="sel-col">
          <label for="cfg-stack-limit">${escapeHtml(m.stackLabel)}</label>
          <select id="cfg-stack-limit">
            ${buildCompactSelectOptions(STACK_OPTIONS, stackLimitMB)}
          </select>
        </div>
      </div>

      <div>
        <div class="field-head">
          <span>${escapeHtml(m.stdLabel)}</span>
          <span class="field-val">${escapeHtml(cppStd)}</span>
        </div>
        <div class="grid-4">${stdPillsHtml}</div>
      </div>
    </div>

    <!-- Footer Tools -->
    <div class="row-2">
      <button class="btn-foot" data-cmd="openSetupWizard">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>
        <span class="trunc">${escapeHtml(m.setupBtn)}</span>
      </button>
      <button class="btn-foot" data-cmd="openSettings">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>
        <span class="trunc">${escapeHtml(m.settingsBtn)}</span>
      </button>
    </div>
  </div>

  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    const START_LABEL = ${JSON.stringify(m.startBtn)};
    const PAUSE_LABEL = ${JSON.stringify(m.pauseBtn)};

    document.addEventListener('click', (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;

      const cmdBtn = target.closest('[data-cmd]');
      if (cmdBtn) {
        const cmd = cmdBtn.getAttribute('data-cmd');
        const value = cmdBtn.getAttribute('data-value');
        vscode.postMessage(value !== null ? { command: cmd, value } : { command: cmd });
        return;
      }

      const modeBtn = target.closest('[data-timer-mode]');
      if (modeBtn) {
        vscode.postMessage({
          command: 'timerSetMode',
          mode: modeBtn.getAttribute('data-timer-mode'),
        });
        return;
      }

      const presetBtn = target.closest('.timer-preset[data-mins]');
      if (presetBtn) {
        vscode.postMessage({
          command: 'timerSetMinutes',
          minutes: Number(presetBtn.getAttribute('data-mins')),
        });
      }
    });

    const setMinBtn = document.getElementById('timer-set-btn');
    const customMinInput = document.getElementById('timer-custom-min');
    if (setMinBtn && customMinInput) {
      const submitMinutes = () => {
        const val = Number(customMinInput.value);
        if (Number.isFinite(val) && val >= 1) {
          vscode.postMessage({ command: 'timerSetMinutes', minutes: val });
        }
      };
      setMinBtn.addEventListener('click', submitMinutes);
      customMinInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') submitMinutes();
      });
    }

    const timeInput = document.getElementById('cfg-time-limit');
    if (timeInput) {
      timeInput.addEventListener('change', () => {
        const val = Number(timeInput.value);
        if (Number.isFinite(val)) {
          vscode.postMessage({ command: 'setTimeLimit', value: val });
        }
      });
    }

    const memSelect = document.getElementById('cfg-memory-limit');
    if (memSelect) {
      memSelect.addEventListener('change', () => {
        vscode.postMessage({ command: 'setMemoryLimit', value: Number(memSelect.value) });
      });
    }

    const stackSelect = document.getElementById('cfg-stack-limit');
    if (stackSelect) {
      stackSelect.addEventListener('change', () => {
        vscode.postMessage({ command: 'setStackLimit', value: Number(stackSelect.value) });
      });
    }

    window.addEventListener('message', (event) => {
      const msg = event.data;
      if (!msg || msg.type !== 'timerTick' || !msg.snapshot) return;
      const snap = msg.snapshot;

      const display = document.getElementById('timer-display');
      if (display) {
        display.textContent = snap.displayText;
        display.className = snap.isFinished
          ? 'timer-display timer-finished'
          : snap.isWarning
            ? 'timer-display timer-warning'
            : snap.running
              ? 'timer-display timer-running'
              : 'timer-display';
      }

      const toggleBtn = document.getElementById('timer-toggle-btn');
      if (toggleBtn) {
        const labelSpan = toggleBtn.querySelector('.trunc');
        if (labelSpan) {
          labelSpan.textContent = snap.running ? PAUSE_LABEL : START_LABEL;
        }
        toggleBtn.classList.toggle('active-solid', Boolean(snap.running));
      }

      const tabCd = document.getElementById('tab-countdown');
      const tabSw = document.getElementById('tab-stopwatch');
      if (tabCd && tabSw) {
        tabCd.classList.toggle('active', snap.mode === 'countdown');
        tabSw.classList.toggle('active', snap.mode === 'stopwatch');
      }

      const presetsWrap = document.getElementById('timer-presets-wrap');
      if (presetsWrap) {
        presetsWrap.classList.toggle('hidden', snap.mode !== 'countdown');
      }

      const cdControls = document.getElementById('timer-countdown-controls');
      if (cdControls) {
        cdControls.classList.toggle('hidden', snap.mode !== 'countdown');
      }

      if (customMinInput && document.activeElement !== customMinInput) {
        customMinInput.value = String(snap.countdownMinutes);
      }

      document.querySelectorAll('.timer-preset[data-mins]').forEach((el) => {
        const mins = Number(el.getAttribute('data-mins'));
        el.classList.toggle('active', mins === snap.countdownMinutes);
      });
    });
  </script>
</body>
</html>`;
  }

  public dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
  }
}
