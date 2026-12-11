import * as vscode from 'vscode';
import { getMessages, resolveLang } from './i18n';

export type TimerMode = 'countdown' | 'stopwatch';

export interface TimerSnapshot {
  mode: TimerMode;
  running: boolean;
  countdownMinutes: number;
  displayText: string;
  remainingMs: number;
  isWarning: boolean;
  isFinished: boolean;
}

const TIMER_MODE_KEY = 'cpRunner.timer.mode';
const TIMER_MINUTES_KEY = 'cpRunner.timer.countdownMinutes';
const WARNING_THRESHOLD_MS = 15 * 60 * 1000;

function clampMinutes(minutes: number): number {
  if (!Number.isFinite(minutes)) {
    return 180;
  }
  return Math.max(1, Math.min(600, Math.round(minutes)));
}

function formatSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return [hours, mins, secs].map((v) => String(v).padStart(2, '0')).join(':');
}

export class ContestTimerManager implements vscode.Disposable {
  private readonly statusBarItem: vscode.StatusBarItem;
  private readonly disposables: vscode.Disposable[] = [];
  private readonly _onDidTick = new vscode.EventEmitter<TimerSnapshot>();
  public readonly onDidTick = this._onDidTick.event;

  private mode: TimerMode;
  private countdownMinutes: number;
  private running = false;
  private accumulatedMs = 0;
  private startedAt: number | null = null;
  private finishedNotified = false;
  private intervalHandle: NodeJS.Timeout | undefined;
  private lastTickSignature = '';

  constructor(private readonly context: vscode.ExtensionContext) {
    const savedMode = context.globalState.get<string>(TIMER_MODE_KEY, 'countdown');
    this.mode = savedMode === 'stopwatch' ? 'stopwatch' : 'countdown';
    this.countdownMinutes = clampMinutes(
      context.globalState.get<number>(TIMER_MINUTES_KEY, 180)
    );

    this.statusBarItem = vscode.window.createStatusBarItem(
      vscode.StatusBarAlignment.Right,
      99
    );
    this.statusBarItem.command = 'cpRunner.timerQuickMenu';
    this.updateStatusBar(this.getSnapshot());
    this.statusBarItem.show();

    this.disposables.push(
      this.statusBarItem,
      vscode.workspace.onDidChangeConfiguration((e) => {
        if (e.affectsConfiguration('cpRunner.language')) {
          this.updateStatusBar(this.getSnapshot());
        }
      })
    );
  }

  private getElapsedMs(now = Date.now()): number {
    if (this.running && this.startedAt !== null) {
      return this.accumulatedMs + Math.max(0, now - this.startedAt);
    }
    return this.accumulatedMs;
  }

  public getSnapshot(now = Date.now()): TimerSnapshot {
    const elapsedMs = this.getElapsedMs(now);

    if (this.mode === 'countdown') {
      const totalMs = this.countdownMinutes * 60_000;
      const remainingMs = Math.max(0, totalMs - elapsedMs);
      const displaySeconds = remainingMs === 0 ? 0 : Math.ceil(remainingMs / 1000);
      const isFinished = remainingMs === 0;
      const isWarning =
        this.running && !isFinished && remainingMs <= WARNING_THRESHOLD_MS;

      return {
        mode: this.mode,
        running: this.running,
        countdownMinutes: this.countdownMinutes,
        displayText: formatSeconds(displaySeconds),
        remainingMs,
        isWarning,
        isFinished,
      };
    }

    const elapsedSeconds = Math.floor(elapsedMs / 1000);
    return {
      mode: this.mode,
      running: this.running,
      countdownMinutes: this.countdownMinutes,
      displayText: formatSeconds(elapsedSeconds),
      remainingMs: elapsedMs,
      isWarning: false,
      isFinished: false,
    };
  }

  public start(): void {
    if (this.running) {
      return;
    }
    if (this.mode === 'countdown') {
      const totalMs = this.countdownMinutes * 60_000;
      if (this.accumulatedMs >= totalMs) {
        this.accumulatedMs = 0;
        this.finishedNotified = false;
      }
    }

    this.startedAt = Date.now();
    this.running = true;
    this.startInterval();
    this.emitUpdate();
  }

  public pause(): void {
    if (!this.running) {
      return;
    }
    this.accumulatedMs = this.getElapsedMs();
    this.startedAt = null;
    this.running = false;
    this.stopInterval();
    this.emitUpdate();
  }

  public toggleStartPause(): void {
    if (this.running) {
      this.pause();
    } else {
      this.start();
    }
  }

  public reset(): void {
    this.stopInterval();
    this.running = false;
    this.accumulatedMs = 0;
    this.startedAt = null;
    this.finishedNotified = false;
    this.emitUpdate();
  }

  public async setMode(mode: TimerMode): Promise<void> {
    if (this.mode === mode) {
      return;
    }
    this.stopInterval();
    this.running = false;
    this.accumulatedMs = 0;
    this.startedAt = null;
    this.finishedNotified = false;
    this.mode = mode;
    await this.context.globalState.update(TIMER_MODE_KEY, mode);
    this.emitUpdate();
  }

  public async setCountdownMinutes(minutes: number): Promise<void> {
    const clamped = clampMinutes(minutes);
    this.stopInterval();
    this.running = false;
    this.accumulatedMs = 0;
    this.startedAt = null;
    this.finishedNotified = false;
    this.mode = 'countdown';
    this.countdownMinutes = clamped;
    await this.context.globalState.update(TIMER_MODE_KEY, 'countdown');
    await this.context.globalState.update(TIMER_MINUTES_KEY, clamped);
    this.emitUpdate();
  }

  public async showQuickMenu(): Promise<void> {
    const lang = resolveLang(
      vscode.workspace.getConfiguration('cpRunner').get<string>('language', 'auto')
    );
    const m = getMessages(lang).timer;
    const snap = this.getSnapshot();

    interface TimerQuickItem extends vscode.QuickPickItem {
      action: string;
    }

    const items: TimerQuickItem[] = [
      {
        label: snap.running ? m.actionPause : m.actionStart,
        description: `${snap.displayText} (${snap.mode === 'countdown' ? m.modeCountdown : m.modeStopwatch})`,
        action: 'toggle',
      },
      {
        label: m.actionReset,
        action: 'reset',
      },
      {
        label: snap.mode === 'countdown' ? m.actionSwitchStopwatch : m.actionSwitchCountdown,
        action: 'switchMode',
      },
      {
        label: m.actionPreset120,
        action: 'preset120',
      },
      {
        label: m.actionPreset180,
        action: 'preset180',
      },
      {
        label: m.actionPreset300,
        action: 'preset300',
      },
      {
        label: m.actionCustom,
        action: 'custom',
      },
    ];

    const picked = await vscode.window.showQuickPick(items, {
      title: `${m.quickMenuTitle} — ${snap.displayText}`,
      placeHolder: m.quickMenuPlaceholder,
    });

    if (!picked) {
      return;
    }

    switch (picked.action) {
      case 'toggle':
        this.toggleStartPause();
        break;
      case 'reset':
        this.reset();
        break;
      case 'switchMode':
        await this.setMode(snap.mode === 'countdown' ? 'stopwatch' : 'countdown');
        break;
      case 'preset120':
        await this.setCountdownMinutes(120);
        break;
      case 'preset180':
        await this.setCountdownMinutes(180);
        break;
      case 'preset300':
        await this.setCountdownMinutes(300);
        break;
      case 'custom': {
        const input = await vscode.window.showInputBox({
          prompt: m.customPrompt,
          value: String(this.countdownMinutes),
          validateInput: (val) => {
            const num = Number(val.trim());
            if (!Number.isInteger(num) || num < 1 || num > 600) {
              return m.customInvalid;
            }
            return null;
          },
        });
        if (input !== undefined) {
          await this.setCountdownMinutes(Number(input.trim()));
        }
        break;
      }
    }
  }

  private startInterval(): void {
    this.stopInterval();
    this.intervalHandle = setInterval(() => {
      this.handleTick();
    }, 250);
  }

  private stopInterval(): void {
    if (this.intervalHandle) {
      clearInterval(this.intervalHandle);
      this.intervalHandle = undefined;
    }
  }

  private handleTick(): void {
    if (!this.running) {
      return;
    }
    const snap = this.getSnapshot();

    if (snap.isFinished) {
      this.accumulatedMs = this.countdownMinutes * 60_000;
      this.startedAt = null;
      this.running = false;
      this.stopInterval();
      this.emitUpdate();

      if (!this.finishedNotified) {
        this.finishedNotified = true;
        const lang = resolveLang(
          vscode.workspace.getConfiguration('cpRunner').get<string>('language', 'auto')
        );
        const m = getMessages(lang).timer;
        void vscode.window.showWarningMessage(m.timeUpWarning);
      }
      return;
    }

    const sig = `${snap.displayText}|${snap.running}|${snap.isWarning}|${snap.isFinished}|${snap.mode}`;
    if (sig !== this.lastTickSignature) {
      this.lastTickSignature = sig;
      this.updateStatusBar(snap);
      this._onDidTick.fire(snap);
    }
  }

  private emitUpdate(): void {
    const snap = this.getSnapshot();
    this.lastTickSignature = `${snap.displayText}|${snap.running}|${snap.isWarning}|${snap.isFinished}|${snap.mode}`;
    this.updateStatusBar(snap);
    this._onDidTick.fire(snap);
  }

  private updateStatusBar(snap: TimerSnapshot): void {
    const lang = resolveLang(
      vscode.workspace.getConfiguration('cpRunner').get<string>('language', 'auto')
    );
    const m = getMessages(lang).timer;

    if (snap.isFinished) {
      this.statusBarItem.text = `$(bell-dot) ${snap.displayText}`;
      this.statusBarItem.tooltip = m.statusTooltipFinished;
      this.statusBarItem.backgroundColor = new vscode.ThemeColor(
        'statusBarItem.errorBackground'
      );
      return;
    }

    if (snap.isWarning) {
      this.statusBarItem.text = `$(warning) ${snap.displayText}`;
      this.statusBarItem.tooltip = m.statusTooltipWarning(snap.displayText);
      this.statusBarItem.backgroundColor = new vscode.ThemeColor(
        'statusBarItem.warningBackground'
      );
      return;
    }

    if (snap.running) {
      this.statusBarItem.text = `$(clock) ${snap.displayText}`;
      this.statusBarItem.tooltip = m.statusTooltipRunning(
        snap.mode === 'countdown' ? m.modeCountdown : m.modeStopwatch
      );
      this.statusBarItem.backgroundColor = undefined;
      return;
    }

    this.statusBarItem.text = `$(watch) ${snap.displayText}`;
    this.statusBarItem.tooltip = m.statusTooltipIdle(
      snap.mode === 'countdown' ? m.modeCountdown : m.modeStopwatch
    );
    this.statusBarItem.backgroundColor = undefined;
  }

  public dispose(): void {
    this.stopInterval();
    this._onDidTick.dispose();
    for (const d of this.disposables) {
      d.dispose();
    }
  }
}
