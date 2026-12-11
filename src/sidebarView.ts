import * as crypto from 'crypto';
import * as vscode from 'vscode';
import { ContestTimerManager, TimerMode, TimerSnapshot } from './contestTimer';
import { ExamModeManager } from './examMode';
import { getMessages, resolveLang } from './i18n';
import {
  ACCENT_PRESETS,
  AccentThemeId,
  normalizeHexColor,
  resolveAccentTheme,
} from './themePalette';

const LAST_TIME_LIMIT_KEY = 'cpRunner.lastNonZeroTimeLimit';
const VALID_STANDARDS = new Set(['c++14', 'c++17', 'c++20', 'c++23']);
const VALID_ACCENT_IDS = new Set<AccentThemeId>([
  'cyan',
  'purple',
  'emerald',
  'amber',
  'rose',
  'custom',
]);
const MEMORY_OPTIONS = [256, 512, 1024, 2048, 4096, 8192];
const STACK_OPTIONS = [64, 128, 256, 512];

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildSelectOptions(options: number[], current: number, unit: string): string {
  const list = options.includes(current)
    ? options
    : [...options, current].sort((a, b) => a - b);

  return list
    .map((val) => {
      const selected = val === current ? ' selected' : '';
      return `<option value="${val}"${selected}>${val} ${unit}</option>`;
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
      case 'setCppStandard': {
        if (typeof message.value === 'string' && VALID_STANDARDS.has(message.value)) {
          await config.update('cppStandard', message.value, vscode.ConfigurationTarget.Global);
        }
        break;
      }
      case 'setAccentTheme': {
        if (
          typeof message.value === 'string' &&
          VALID_ACCENT_IDS.has(message.value as AccentThemeId)
        ) {
          await config.update('accentTheme', message.value, vscode.ConfigurationTarget.Global);
        }
        break;
      }
      case 'setCustomAccentColor': {
        if (typeof message.value === 'string') {
          const normalized = normalizeHexColor(message.value);
          await config.update(
            'customAccentColor',
            normalized,
            vscode.ConfigurationTarget.Global
          );
          await config.update('accentTheme', 'custom', vscode.ConfigurationTarget.Global);
        }
        break;
      }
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
    const accent = resolveAccentTheme(config);

    const timeLimit = config.get<number>('timeLimit', 5);
    const isUnlimited = timeLimit <= 0;
    const memoryLimitMB = config.get<number>('memoryLimitMB', 1024);
    const stackLimitMB = config.get<number>('stackLimitMB', 64);
    const cppStd = config.get<string>('cppStandard', 'c++17');
    const examEnabled = this.examMode.isEnabled();
    const timer = this.contestTimer.getSnapshot();
    const nonce = crypto.randomBytes(16).toString('hex');

    const timeLimitBadge = isUnlimited ? m.heuristicBadge : `${timeLimit}s · ${cppStd}`;
    const timerClass = timer.isFinished
      ? 'timer-display timer-finished'
      : timer.isWarning
        ? 'timer-display timer-warning'
        : 'timer-display';

    const swatchesHtml = ACCENT_PRESETS.map((preset) => {
      const label = lang === 'vi' ? preset.labelVi : preset.labelEn;
      const activeClass = accent.id === preset.id ? ' swatch-active' : '';
      return `<button class="swatch${activeClass}" data-cmd="setAccentTheme" data-value="${preset.id}" title="${escapeHtml(label)}" style="background: linear-gradient(135deg, ${preset.hex}, ${preset.secondaryHex});"></button>`;
    }).join('');

    const stdPillsHtml = ['c++14', 'c++17', 'c++20', 'c++23']
      .map((std) => {
        const active = cppStd === std ? ' pill-active' : '';
        return `<button class="pill-btn${active}" data-cmd="setCppStandard" data-value="${std}">${std}</button>`;
      })
      .join('');

    const timePresets = [
      { val: 1, label: '1s' },
      { val: 2, label: '2s' },
      { val: 5, label: '5s' },
      { val: 0, label: '∞' },
    ];
    const timePillsHtml = timePresets
      .map((item) => {
        const isActive = isUnlimited ? item.val === 0 : timeLimit === item.val;
        return `<button class="pill-btn${isActive ? ' pill-active' : ''}" data-cmd="setTimeLimit" data-value="${item.val}">${item.label}</button>`;
      })
      .join('');

    const timerPresets = [
      { mins: 120, label: '2h' },
      { mins: 180, label: '3h' },
      { mins: 300, label: '5h' },
    ];
    const timerPresetsHtml = timerPresets
      .map((p) => {
        const active = timer.countdownMinutes === p.mins ? ' pill-active' : '';
        return `<button class="pill-btn timer-preset${active}" data-mins="${p.mins}">${p.label}</button>`;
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
      --cp-accent: ${accent.hex};
      --cp-accent-secondary: ${accent.secondaryHex};
      --cp-accent-rgb: ${accent.rgb};
      --cp-accent-fg: ${accent.foreground};
      --cp-border: var(--vscode-panel-border, rgba(128,128,128,0.26));
      --cp-card: var(--vscode-editorWidget-background, rgba(128,128,128,0.08));
      --cp-muted: var(--vscode-descriptionForeground);
    }
    * { box-sizing: border-box; }
    body {
      font-family: var(--vscode-font-family, -apple-system, BlinkMacSystemFont, sans-serif);
      color: var(--vscode-foreground);
      padding: 10px;
      margin: 0;
      font-size: 12.5px;
    }
    .brand-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 8px 10px;
      margin-bottom: 12px;
      border-radius: 8px;
      border: 1px solid rgba(var(--cp-accent-rgb), 0.35);
      background: linear-gradient(135deg, rgba(var(--cp-accent-rgb), 0.14), rgba(139, 92, 246, 0.08));
    }
    .brand-left {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }
    .brand-name {
      font-size: 14px;
      font-weight: 800;
      letter-spacing: 0.06em;
    }
    .brand-badge {
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 10.5px;
      font-weight: 700;
      padding: 2px 7px;
      border-radius: 999px;
      border: 1px solid rgba(var(--cp-accent-rgb), 0.45);
      color: var(--cp-accent);
      background: rgba(var(--cp-accent-rgb), 0.12);
      white-space: nowrap;
    }
    .section-title {
      font-size: 10.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--cp-muted);
      margin: 12px 0 6px 0;
    }
    .btn-stack {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .btn-row-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
    }
    button {
      border: none;
      border-radius: 5px;
      padding: 7px 9px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      text-align: left;
      transition: filter 0.12s ease, background 0.12s ease, border-color 0.12s ease;
    }
    .btn-primary {
      background: linear-gradient(135deg, var(--cp-accent), var(--cp-accent-secondary));
      color: var(--cp-accent-fg);
    }
    .btn-primary:hover {
      filter: brightness(1.08);
    }
    .btn-secondary {
      background: var(--vscode-button-secondaryBackground);
      color: var(--vscode-button-secondaryForeground);
    }
    .btn-secondary:hover {
      background: var(--vscode-button-secondaryHoverBackground);
    }
    .btn-compact {
      text-align: center;
      font-size: 11.5px;
      padding: 6px 7px;
    }
    .btn-heuristic-on {
      background: rgba(var(--cp-accent-rgb), 0.18);
      color: var(--cp-accent);
      border: 1px solid rgba(var(--cp-accent-rgb), 0.6);
    }
    .btn-heuristic-on:hover {
      background: rgba(var(--cp-accent-rgb), 0.26);
    }
    .btn-exam-on {
      background: rgba(210, 153, 34, 0.22);
      color: #f0b429;
      border: 1px solid rgba(210, 153, 34, 0.5);
    }
    .btn-exam-on:hover {
      background: rgba(210, 153, 34, 0.32);
    }
    .card {
      border: 1px solid var(--cp-border);
      background: var(--cp-card);
      border-radius: 7px;
      padding: 9px;
    }
    .seg-tabs {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 4px;
      background: rgba(0, 0, 0, 0.18);
      border-radius: 6px;
      padding: 3px;
      margin-bottom: 8px;
    }
    .seg-tab {
      text-align: center;
      padding: 4px 6px;
      font-size: 11px;
      font-weight: 600;
      border-radius: 4px;
      background: transparent;
      color: var(--cp-muted);
    }
    .seg-tab.active {
      background: var(--cp-accent);
      color: var(--cp-accent-fg);
    }
    .timer-display {
      font-family: var(--vscode-editor-font-family, monospace);
      font-variant-numeric: tabular-nums;
      font-size: 23px;
      font-weight: 800;
      letter-spacing: 0.05em;
      text-align: center;
      padding: 6px 4px;
      margin-bottom: 8px;
      border-radius: 6px;
      background: rgba(0, 0, 0, 0.18);
      border: 1px solid var(--cp-border);
      color: var(--vscode-foreground);
    }
    .timer-display.timer-warning {
      color: #fbbf24;
      border-color: rgba(251, 191, 36, 0.55);
      background: rgba(251, 191, 36, 0.12);
    }
    .timer-display.timer-finished {
      color: #f87171;
      border-color: rgba(248, 113, 113, 0.6);
      background: rgba(248, 113, 113, 0.14);
    }
    .timer-presets-row {
      display: flex;
      gap: 4px;
      margin-top: 7px;
      align-items: center;
    }
    .hidden {
      display: none !important;
    }
    .pill-row {
      display: flex;
      gap: 4px;
      flex-wrap: wrap;
    }
    .pill-btn {
      flex: 1;
      min-width: 0;
      text-align: center;
      padding: 4px 6px;
      font-size: 11px;
      font-weight: 600;
      border-radius: 4px;
      background: rgba(128, 128, 128, 0.16);
      color: var(--vscode-foreground);
      border: 1px solid transparent;
    }
    .pill-btn:hover {
      border-color: rgba(var(--cp-accent-rgb), 0.45);
    }
    .pill-btn.pill-active {
      background: rgba(var(--cp-accent-rgb), 0.2);
      color: var(--cp-accent);
      border-color: rgba(var(--cp-accent-rgb), 0.65);
    }
    .num-input, select {
      background: var(--vscode-input-background);
      color: var(--vscode-input-foreground);
      border: 1px solid var(--vscode-input-border, var(--cp-border));
      border-radius: 4px;
      padding: 3px 6px;
      font-size: 11.5px;
      font-family: var(--vscode-editor-font-family, monospace);
    }
    .num-input {
      width: 56px;
      text-align: center;
    }
    .cfg-group {
      margin-bottom: 8px;
    }
    .cfg-group:last-child {
      margin-bottom: 0;
    }
    .cfg-label-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 4px;
      font-size: 11.5px;
      color: var(--cp-muted);
    }
    .cfg-select-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      padding: 3px 0;
    }
    .cfg-select-row label {
      font-size: 11.5px;
      color: var(--cp-muted);
    }
    .cfg-select-row select {
      min-width: 96px;
    }
    .time-controls {
      display: flex;
      gap: 4px;
      align-items: center;
    }
    .time-controls .pill-row {
      flex: 1;
    }
    .accent-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .swatch-group {
      display: flex;
      align-items: center;
      gap: 7px;
    }
    .swatch {
      width: 20px;
      height: 20px;
      padding: 0;
      border-radius: 999px;
      border: 2px solid rgba(255, 255, 255, 0.18);
      flex-shrink: 0;
    }
    .swatch.swatch-active {
      border-color: #ffffff;
      box-shadow: 0 0 0 2px var(--cp-accent);
      transform: scale(1.08);
    }
    .custom-color-wrap {
      display: flex;
      align-items: center;
      gap: 5px;
    }
    input[type="color"] {
      width: 24px;
      height: 22px;
      padding: 0;
      border: 1px solid var(--cp-border);
      border-radius: 4px;
      background: transparent;
      cursor: pointer;
    }
    .hex-readout {
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 10.5px;
      color: var(--cp-muted);
    }
    .hint {
      margin-top: 10px;
      font-size: 11px;
      color: var(--cp-muted);
      line-height: 1.4;
    }
  </style>
</head>
<body>
  <div class="brand-bar">
    <div class="brand-left">
      <svg width="46" height="22" viewBox="0 0 46 22" fill="none" aria-hidden="true">
        <rect x="0.5" y="0.5" width="45" height="21" rx="5.5" fill="#FFFFFF" stroke="${escapeHtml(accent.hex)}" stroke-opacity="0.6" stroke-width="1"/>
        <path d="M6.2 16.2C7.6 12.5 9.1 8.4 10.1 5.6C11.4 8.5 12.8 12.4 12.8 15.8C12.8 16.2 12.5 16.5 12.1 16.6" stroke="#000000" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M5.2 12.8C6.8 11.4 9.4 11.4 11.2 11.7" stroke="#000000" stroke-width="2" stroke-linecap="round"/>
        <path d="M16.9 15.3C16.7 12.2 16.3 9.2 15.7 6.9" stroke="#000000" stroke-width="2.1" stroke-linecap="round"/>
        <path d="M14.4 6.5C16.7 5.2 20.4 5.5 20.7 7.8C20.9 9.8 18.8 11.3 16.7 12" stroke="#000000" stroke-width="2.1" stroke-linecap="round"/>
        <path d="M27.3 9.9C27.2 8.2 25.1 8.1 23.6 9.5C22.2 11 21.8 13.8 23.1 15.1C24.4 16.3 26.8 15.8 28.1 14.4" stroke="#000000" stroke-width="2.1" stroke-linecap="round"/>
        <path d="M32.4 15.8C32.1 12.6 31.6 9.7 30.9 7.6" stroke="#000000" stroke-width="2.1" stroke-linecap="round"/>
        <path d="M29.4 7.1C31.9 6 36.1 6.2 36.5 8.5C36.8 10.5 34.6 11.9 32.2 12.6" stroke="#000000" stroke-width="2.1" stroke-linecap="round"/>
      </svg>
      <span class="brand-name">APCP</span>
    </div>
    <span class="brand-badge">${escapeHtml(timeLimitBadge)}</span>
  </div>

  <div class="section-title">${escapeHtml(m.quickActionsTitle)}</div>
  <div class="btn-stack">
    <button class="btn-primary" data-cmd="run">${escapeHtml(m.runBtn)}</button>
    <button class="btn-secondary" data-cmd="stop">${escapeHtml(m.stopBtn)}</button>
    <button class="${isUnlimited ? 'btn-heuristic-on' : 'btn-secondary'}" data-cmd="toggleUnlimitedTime">
      ${escapeHtml(isUnlimited ? m.heuristicOnBtn : m.heuristicOffBtn)}
    </button>
    <button class="${examEnabled ? 'btn-exam-on' : 'btn-secondary'}" data-cmd="toggleExamMode">
      ${escapeHtml(examEnabled ? m.examOnBtn : m.examOffBtn)}
    </button>
    <div class="btn-row-2">
      <button class="btn-secondary btn-compact" data-cmd="openSetupWizard">${escapeHtml(m.setupShortBtn)}</button>
      <button class="btn-secondary btn-compact" data-cmd="openSettings">${escapeHtml(m.settingsShortBtn)}</button>
    </div>
  </div>

  <div class="section-title">${escapeHtml(m.timerTitle)}</div>
  <div class="card">
    <div class="seg-tabs">
      <button id="tab-countdown" class="seg-tab ${timer.mode === 'countdown' ? 'active' : ''}" data-timer-mode="countdown">${escapeHtml(m.countdownTab)}</button>
      <button id="tab-stopwatch" class="seg-tab ${timer.mode === 'stopwatch' ? 'active' : ''}" data-timer-mode="stopwatch">${escapeHtml(m.stopwatchTab)}</button>
    </div>
    <div id="timer-display" class="${timerClass}">${escapeHtml(timer.displayText)}</div>
    <div class="btn-row-2">
      <button id="timer-toggle-btn" class="btn-primary btn-compact" data-cmd="timerToggle">
        ${escapeHtml(timer.running ? m.pauseBtn : m.startBtn)}
      </button>
      <button class="btn-secondary btn-compact" data-cmd="timerReset">${escapeHtml(m.resetBtn)}</button>
    </div>
    <div id="timer-countdown-controls" class="timer-presets-row${timer.mode === 'stopwatch' ? ' hidden' : ''}">
      ${timerPresetsHtml}
      <input id="timer-custom-min" class="num-input" type="number" min="1" max="600" value="${timer.countdownMinutes}" placeholder="${escapeHtml(m.customMinutesPlaceholder)}" />
      <button id="timer-set-btn" class="pill-btn" style="flex:0 0 auto;padding:4px 8px;">${escapeHtml(m.setBtn)}</button>
    </div>
  </div>

  <div class="section-title">${escapeHtml(m.currentConfigTitle)}</div>
  <div class="card">
    <div class="cfg-group">
      <div class="cfg-label-row">
        <span>${escapeHtml(m.timeLimitLabel)}</span>
        <span>${escapeHtml(isUnlimited ? m.unlimitedLabel : `${timeLimit}s`)}</span>
      </div>
      <div class="time-controls">
        <div class="pill-row">${timePillsHtml}</div>
        <input id="cfg-time-limit" class="num-input" type="number" min="0" max="300" value="${timeLimit}" />
      </div>
    </div>

    <div class="cfg-select-row">
      <label for="cfg-memory-limit">${escapeHtml(m.memoryLimitLabel)}</label>
      <select id="cfg-memory-limit">
        ${buildSelectOptions(MEMORY_OPTIONS, memoryLimitMB, 'MB')}
      </select>
    </div>

    <div class="cfg-select-row">
      <label for="cfg-stack-limit">${escapeHtml(m.stackLimitLabel)}</label>
      <select id="cfg-stack-limit">
        ${buildSelectOptions(STACK_OPTIONS, stackLimitMB, 'MB')}
      </select>
    </div>

    <div class="cfg-group" style="margin-top:6px;">
      <div class="cfg-label-row">
        <span>${escapeHtml(m.standardLabel)}</span>
      </div>
      <div class="pill-row">${stdPillsHtml}</div>
    </div>
  </div>

  <div class="section-title">${escapeHtml(m.accentColorTitle)}</div>
  <div class="card">
    <div class="accent-row">
      <div class="swatch-group">${swatchesHtml}</div>
      <div class="custom-color-wrap" title="${escapeHtml(m.customHexLabel)}">
        <input id="custom-hex-picker" type="color" value="${escapeHtml(accent.hex)}" />
        <span id="hex-readout" class="hex-readout">${escapeHtml(accent.hex)}</span>
      </div>
    </div>
  </div>

  <div class="hint">${escapeHtml(m.shortcutHint)}</div>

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

    const hexPicker = document.getElementById('custom-hex-picker');
    const hexReadout = document.getElementById('hex-readout');
    if (hexPicker) {
      hexPicker.addEventListener('input', () => {
        if (hexReadout) {
          hexReadout.textContent = hexPicker.value.toUpperCase();
        }
      });
      hexPicker.addEventListener('change', () => {
        vscode.postMessage({ command: 'setCustomAccentColor', value: hexPicker.value });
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
            : 'timer-display';
      }

      const toggleBtn = document.getElementById('timer-toggle-btn');
      if (toggleBtn) {
        toggleBtn.textContent = snap.running ? PAUSE_LABEL : START_LABEL;
      }

      const tabCd = document.getElementById('tab-countdown');
      const tabSw = document.getElementById('tab-stopwatch');
      if (tabCd && tabSw) {
        tabCd.classList.toggle('active', snap.mode === 'countdown');
        tabSw.classList.toggle('active', snap.mode === 'stopwatch');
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
        el.classList.toggle('pill-active', mins === snap.countdownMinutes);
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
