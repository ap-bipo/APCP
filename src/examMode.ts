import * as vscode from 'vscode';
import { getMessages, resolveLang } from './i18n';

const EXAM_MODE_ENABLED_KEY = 'cpRunner.examMode.enabled';
const EXAM_MODE_SAVED_KEY = 'cpRunner.examMode.savedSettings';

interface ExamSettingOverride {
  key: string;
  examValue: unknown;
}

const EXAM_SETTINGS: ExamSettingOverride[] = [
  {
    key: 'editor.quickSuggestions',
    examValue: { other: 'off', comments: 'off', strings: 'off' },
  },
  { key: 'editor.suggestOnTriggerCharacters', examValue: false },
  { key: 'editor.parameterHints.enabled', examValue: false },
  { key: 'editor.wordBasedSuggestions', examValue: 'off' },
  { key: 'editor.acceptSuggestionOnEnter', examValue: 'off' },
  { key: 'editor.acceptSuggestionOnCommitCharacter', examValue: false },
  { key: 'editor.snippetSuggestions', examValue: 'none' },
  { key: 'editor.inlineSuggest.enabled', examValue: false },
  { key: 'editor.hover.enabled', examValue: 'off' },
  { key: 'C_Cpp.autocomplete', examValue: 'disabled' },
  { key: 'C_Cpp.intelliSenseEngine', examValue: 'disabled' },
  { key: 'C_Cpp.errorSquiggles', examValue: 'disabled' },
];

function splitSettingKey(fullKey: string): { section: string; prop: string } {
  const idx = fullKey.indexOf('.');
  if (idx === -1) {
    return { section: '', prop: fullKey };
  }
  return {
    section: fullKey.slice(0, idx),
    prop: fullKey.slice(idx + 1),
  };
}

export class ExamModeManager implements vscode.Disposable {
  private readonly statusBarItem: vscode.StatusBarItem;
  private readonly disposables: vscode.Disposable[] = [];
  private readonly _onDidChange = new vscode.EventEmitter<boolean>();
  public readonly onDidChange = this._onDidChange.event;

  constructor(private readonly context: vscode.ExtensionContext) {
    this.statusBarItem = vscode.window.createStatusBarItem(
      vscode.StatusBarAlignment.Right,
      100
    );
    this.statusBarItem.command = 'cpRunner.toggleExamMode';
    this.updateStatusBar();
    this.statusBarItem.show();

    this.disposables.push(
      this.statusBarItem,
      vscode.workspace.onDidChangeConfiguration((e) => {
        if (e.affectsConfiguration('cpRunner.language')) {
          this.updateStatusBar();
        }
      })
    );
  }

  public isEnabled(): boolean {
    return this.context.globalState.get<boolean>(EXAM_MODE_ENABLED_KEY, false);
  }

  public updateStatusBar(): void {
    const langSetting = vscode.workspace
      .getConfiguration('cpRunner')
      .get<string>('language', 'auto');
    const m = getMessages(resolveLang(langSetting));
    const enabled = this.isEnabled();

    this.statusBarItem.text = enabled ? m.exam.statusOn : m.exam.statusOff;
    this.statusBarItem.tooltip = enabled ? m.exam.tooltipOn : m.exam.tooltipOff;
    this.statusBarItem.backgroundColor = enabled
      ? new vscode.ThemeColor('statusBarItem.warningBackground')
      : undefined;
  }

  public async toggle(): Promise<void> {
    const langSetting = vscode.workspace
      .getConfiguration('cpRunner')
      .get<string>('language', 'auto');
    const m = getMessages(resolveLang(langSetting));

    if (!this.isEnabled()) {
      await this.enable();
      this.updateStatusBar();
      this._onDidChange.fire(true);
      vscode.window.showInformationMessage(m.exam.enabledNotice);
    } else {
      await this.disable();
      this.updateStatusBar();
      this._onDidChange.fire(false);
      vscode.window.showInformationMessage(m.exam.disabledNotice);
    }
  }

  private async enable(): Promise<void> {
    const saved: Record<string, { hadValue: boolean; value: unknown }> = {};

    for (const item of EXAM_SETTINGS) {
      const { section, prop } = splitSettingKey(item.key);
      const config = vscode.workspace.getConfiguration(section || undefined);
      const inspected = config.inspect(prop);
      const hasGlobal = inspected !== undefined && inspected.globalValue !== undefined;

      saved[item.key] = {
        hadValue: hasGlobal,
        value: hasGlobal ? inspected.globalValue : undefined,
      };

      try {
        await config.update(prop, item.examValue, vscode.ConfigurationTarget.Global);
      } catch {
        // Ignore unregistered keys (e.g., C_Cpp.* when C/C++ extension is not installed)
      }
    }

    await this.context.globalState.update(EXAM_MODE_SAVED_KEY, saved);
    await this.context.globalState.update(EXAM_MODE_ENABLED_KEY, true);
  }

  private async disable(): Promise<void> {
    const saved = this.context.globalState.get<
      Record<string, { hadValue: boolean; value: unknown }>
    >(EXAM_MODE_SAVED_KEY, {});

    for (const item of EXAM_SETTINGS) {
      const { section, prop } = splitSettingKey(item.key);
      const config = vscode.workspace.getConfiguration(section || undefined);
      const prev = saved[item.key];
      const restoreVal = prev && prev.hadValue ? prev.value : undefined;

      try {
        await config.update(prop, restoreVal, vscode.ConfigurationTarget.Global);
      } catch {
        // Ignore unregistered keys
      }
    }

    await this.context.globalState.update(EXAM_MODE_ENABLED_KEY, false);
    await this.context.globalState.update(EXAM_MODE_SAVED_KEY, undefined);
  }

  public dispose(): void {
    this._onDidChange.dispose();
    for (const d of this.disposables) {
      d.dispose();
    }
  }
}
