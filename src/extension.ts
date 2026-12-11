import * as path from 'path';
import * as vscode from 'vscode';
import { ContestTimerManager } from './contestTimer';
import { findMacGcc, findWindowsGitBash } from './envCheck';
import { ExamModeManager } from './examMode';
import { getMessages, resolveLang } from './i18n';
import { SetupWizardPanel } from './setupWizard';
import { CpRunnerSidebarProvider } from './sidebarView';
import { resolveAccentTheme } from './themePalette';

const CPP_EXTENSIONS = new Set(['.cpp', '.cc', '.cxx', '.c++', '.cp']);
const LAST_TIME_LIMIT_KEY = 'cpRunner.lastNonZeroTimeLimit';

function shQuote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

function toBashPath(filePath: string): string {
  if (process.platform === 'win32') {
    return filePath.replace(/\\/g, '/');
  }
  return filePath;
}

function isCppDocument(doc: vscode.TextDocument): boolean {
  if (doc.languageId === 'cpp') {
    return true;
  }
  const ext = path.extname(doc.fileName).toLowerCase();
  return CPP_EXTENSIONS.has(ext);
}

export function activate(context: vscode.ExtensionContext): void {
  const examMode = new ExamModeManager(context);
  const contestTimer = new ContestTimerManager(context);
  const sidebarProvider = new CpRunnerSidebarProvider(context, examMode, contestTimer);
  const sidebarRegistration = vscode.window.registerWebviewViewProvider(
    CpRunnerSidebarProvider.viewType,
    sidebarProvider
  );
  let runnerTerminal: vscode.Terminal | undefined;
  let warnedMissingMacGcc = false;

  const closeListener = vscode.window.onDidCloseTerminal((term) => {
    if (term === runnerTerminal) {
      runnerTerminal = undefined;
    }
  });

  const runCmd = vscode.commands.registerCommand('cpRunner.run', async () => {
    const config = vscode.workspace.getConfiguration('cpRunner');
    const lang = resolveLang(config.get<string>('language', 'auto'));
    const m = getMessages(lang);

    const editor = vscode.window.activeTextEditor;
    if (!editor || editor.document.isUntitled || !isCppDocument(editor.document)) {
      vscode.window.showWarningMessage(m.runner.noActiveCpp);
      return;
    }

    const saved = await editor.document.save();
    if (!saved) {
      vscode.window.showErrorMessage(m.runner.saveFailed);
      return;
    }

    const compilerSetting = config.get<string>('compiler', 'auto').trim() || 'auto';

    if (process.platform === 'darwin' && compilerSetting === 'auto' && !warnedMissingMacGcc) {
      const macGcc = await findMacGcc();
      if (!macGcc.found) {
        warnedMissingMacGcc = true;
        const choice = await vscode.window.showWarningMessage(
          m.runner.missingGccWarning,
          m.runner.openSetupWizard,
          m.runner.runAnyway
        );
        if (choice === m.runner.openSetupWizard) {
          await vscode.commands.executeCommand('cpRunner.openSetupWizard');
          return;
        }
      }
    }

    if (!runnerTerminal) {
      if (process.platform === 'win32') {
        const gitBash = await findWindowsGitBash();
        if (!gitBash) {
          const choice = await vscode.window.showErrorMessage(
            m.runner.missingGitBash,
            m.runner.openSetupWizard
          );
          if (choice === m.runner.openSetupWizard) {
            await vscode.commands.executeCommand('cpRunner.openSetupWizard');
          }
          return;
        }
        runnerTerminal = vscode.window.createTerminal({
          name: 'APCP',
          shellPath: gitBash,
        });
      } else {
        runnerTerminal = vscode.window.createTerminal({
          name: 'APCP',
          shellPath: '/bin/bash',
        });
      }
    }

    const timeLimit = config.get<number>('timeLimit', 5);
    const memoryLimitMB = config.get<number>('memoryLimitMB', 1024);
    const stackLimitMB = config.get<number>('stackLimitMB', 64);
    const stackLimitKB = Math.round(stackLimitMB * 1024);
    const cppStandard = config.get<string>('cppStandard', 'c++17');
    const extraFlags = config.get<string>('extraFlags', '-O2 -Wall -Wextra -Wshadow');
    const keepExecutable = config.get<boolean>('keepExecutable', true);
    const enableWinCompat = config.get<boolean>('enableWindowsCompat', true);
    const clearTerminal = config.get<boolean>('clearTerminal', true);
    const accent = resolveAccentTheme(config);

    const scriptPath = toBashPath(
      path.join(context.extensionPath, 'scripts', 'run_cpp.sh')
    );
    const sourcePath = toBashPath(editor.document.fileName);

    const envAssignments = [
      `CP_TIME_LIMIT=${shQuote(String(timeLimit))}`,
      `CP_MEMORY_LIMIT_MB=${shQuote(String(memoryLimitMB))}`,
      `CP_STACK_LIMIT_KB=${shQuote(String(stackLimitKB))}`,
      `CP_CPP_STD=${shQuote(cppStandard)}`,
      `CP_COMPILER=${shQuote(compilerSetting)}`,
      `CP_EXTRA_FLAGS=${shQuote(extraFlags)}`,
      `CP_KEEP_EXE=${shQuote(String(keepExecutable))}`,
      `CP_WIN_COMPAT=${shQuote(String(enableWinCompat))}`,
      `CP_LANG=${shQuote(lang)}`,
      `CP_ACCENT_RGB=${shQuote(accent.ansiRgb)}`,
    ].join(' ');

    const prefix = clearTerminal ? 'clear && ' : '';
    const cmd = `${prefix}${envAssignments} bash ${shQuote(scriptPath)} ${shQuote(sourcePath)}`;

    runnerTerminal.show(true);
    runnerTerminal.sendText(cmd, true);
  });

  const stopCmd = vscode.commands.registerCommand('cpRunner.stop', () => {
    const lang = resolveLang(
      vscode.workspace.getConfiguration('cpRunner').get<string>('language', 'auto')
    );
    const m = getMessages(lang);

    if (runnerTerminal) {
      runnerTerminal.show(true);
      runnerTerminal.sendText('\u0003', false);
      vscode.window.setStatusBarMessage(m.runner.stoppedProcess, 2500);
    } else {
      vscode.window.showInformationMessage(m.runner.noRunningTerminal);
    }
  });

  const examCmd = vscode.commands.registerCommand('cpRunner.toggleExamMode', async () => {
    await examMode.toggle();
  });

  const toggleUnlimitedCmd = vscode.commands.registerCommand(
    'cpRunner.toggleUnlimitedTime',
    async () => {
      const config = vscode.workspace.getConfiguration('cpRunner');
      const lang = resolveLang(config.get<string>('language', 'auto'));
      const m = getMessages(lang);
      const current = config.get<number>('timeLimit', 5);

      if (current <= 0) {
        const saved = context.globalState.get<number>(LAST_TIME_LIMIT_KEY, 5);
        const restored = Math.max(1, Math.min(300, Math.round(saved || 5)));
        await config.update('timeLimit', restored, vscode.ConfigurationTarget.Global);
        vscode.window.setStatusBarMessage(m.runner.unlimitedDisabled(restored), 3000);
      } else {
        await context.globalState.update(LAST_TIME_LIMIT_KEY, current);
        await config.update('timeLimit', 0, vscode.ConfigurationTarget.Global);
        vscode.window.setStatusBarMessage(m.runner.unlimitedEnabled, 3500);
      }
    }
  );

  const timerMenuCmd = vscode.commands.registerCommand('cpRunner.timerQuickMenu', async () => {
    await contestTimer.showQuickMenu();
  });

  const wizardCmd = vscode.commands.registerCommand('cpRunner.openSetupWizard', () => {
    SetupWizardPanel.createOrShow(context);
  });

  context.subscriptions.push(
    examMode,
    contestTimer,
    sidebarProvider,
    sidebarRegistration,
    closeListener,
    runCmd,
    stopCmd,
    examCmd,
    toggleUnlimitedCmd,
    timerMenuCmd,
    wizardCmd
  );
}

export function deactivate(): void {
  // Handled via context.subscriptions
}
