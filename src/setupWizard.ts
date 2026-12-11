import * as crypto from 'crypto';
import * as vscode from 'vscode';
import { detectEnvironment, EnvItem, EnvReport, verifyCpp17, VerifyResult } from './envCheck';
import { getMessages, Lang, resolveLang } from './i18n';
import { resolveAccentTheme } from './themePalette';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export class SetupWizardPanel {
  public static currentPanel: SetupWizardPanel | undefined;
  private static setupTerminal: vscode.Terminal | undefined;

  private readonly panel: vscode.WebviewPanel;
  private readonly disposables: vscode.Disposable[] = [];
  private lang: Lang;
  private lastReport: EnvReport | null = null;
  private lastVerify: VerifyResult | null = null;
  private isVerifying = false;

  public static createOrShow(context: vscode.ExtensionContext): void {
    const column = vscode.window.activeTextEditor
      ? vscode.window.activeTextEditor.viewColumn
      : undefined;

    if (SetupWizardPanel.currentPanel) {
      SetupWizardPanel.currentPanel.panel.reveal(column);
      void SetupWizardPanel.currentPanel.refresh();
      return;
    }

    const langSetting = vscode.workspace
      .getConfiguration('cpRunner')
      .get<string>('language', 'auto');
    const initialLang = resolveLang(langSetting);
    const m = getMessages(initialLang);

    const panel = vscode.window.createWebviewPanel(
      'cpRunner.setupWizard',
      m.wizard.title,
      column ?? vscode.ViewColumn.One,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
      }
    );

    SetupWizardPanel.currentPanel = new SetupWizardPanel(panel, context, initialLang);
  }

  private constructor(
    panel: vscode.WebviewPanel,
    _context: vscode.ExtensionContext,
    initialLang: Lang
  ) {
    this.panel = panel;
    this.lang = initialLang;

    this.disposables.push(
      vscode.window.onDidCloseTerminal((term) => {
        if (term === SetupWizardPanel.setupTerminal) {
          SetupWizardPanel.setupTerminal = undefined;
        }
      }),
      vscode.workspace.onDidChangeConfiguration((e) => {
        if (e.affectsConfiguration('cpRunner.accentTheme') || e.affectsConfiguration('cpRunner.customAccentColor')) {
          this.render();
        }
      })
    );

    this.panel.onDidDispose(() => this.dispose(), null, this.disposables);

    this.panel.webview.onDidReceiveMessage(
      async (message: { type?: string; id?: string; lang?: Lang }) => {
        if (!message || typeof message.type !== 'string') {
          return;
        }

        switch (message.type) {
          case 'recheck':
            await this.refresh();
            break;
          case 'switchLang':
            if (message.lang === 'en' || message.lang === 'vi') {
              this.lang = message.lang;
              await this.refresh();
            }
            break;
          case 'install':
            if (message.id) {
              this.runInstallCommand(message.id);
            }
            break;
          case 'verify':
            await this.runVerify();
            break;
        }
      },
      null,
      this.disposables
    );

    void this.refresh();
  }

  private runInstallCommand(itemId: string): void {
    if (!this.lastReport) {
      return;
    }
    const item = this.lastReport.items.find((i) => i.id === itemId);
    if (!item) {
      return;
    }

    if (!SetupWizardPanel.setupTerminal) {
      SetupWizardPanel.setupTerminal = vscode.window.createTerminal({
        name: 'APCP Setup',
      });
    }
    SetupWizardPanel.setupTerminal.show(true);
    SetupWizardPanel.setupTerminal.sendText(item.installCmd, true);

    const m = getMessages(this.lang);
    vscode.window.showInformationMessage(m.wizard.installStarted(item.name));
  }

  private async runVerify(): Promise<void> {
    if (this.isVerifying) {
      return;
    }
    this.isVerifying = true;
    this.render();

    try {
      const report = await detectEnvironment(this.lang);
      this.lastReport = report;
      this.lastVerify = await verifyCpp17(report.compilerPath ?? undefined);
    } finally {
      this.isVerifying = false;
      this.render();
    }
  }

  public async refresh(): Promise<void> {
    this.lastReport = await detectEnvironment(this.lang);
    this.render();
  }

  private getPlatformLabel(report: EnvReport): string {
    const labels = getMessages(this.lang).wizard.platformLabels;
    if (report.platform === 'darwin') {
      return report.arch === 'arm64' ? labels.macArm : labels.macIntel;
    }
    if (report.platform === 'win32') {
      return labels.windows;
    }
    return labels.linux;
  }

  private renderCard(item: EnvItem): string {
    const m = getMessages(this.lang).wizard;
    const badgeClass =
      item.status === 'ok' ? 'badge-ok' : item.status === 'warn' ? 'badge-warn' : 'badge-missing';
    const badgeIcon = item.status === 'ok' ? '✅' : item.status === 'warn' ? '⚠️' : '❌';
    const badgeText =
      item.status === 'ok'
        ? m.statusOk
        : item.status === 'warn'
          ? m.statusWarn
          : m.statusMissing;
    const tagText = item.required ? m.requiredTag : m.optionalTag;
    const btnText = item.status === 'ok' ? m.reinstallBtn : m.installBtn;
    const btnClass = item.status === 'ok' ? 'btn-secondary' : 'btn-primary';

    return `
      <div class="card">
        <div class="card-header">
          <div class="card-title-group">
            <h3>${escapeHtml(item.name)}</h3>
            <span class="tag">${escapeHtml(tagText)}</span>
          </div>
          <span class="badge ${badgeClass}">${badgeIcon} ${escapeHtml(badgeText)}</span>
        </div>
        <p class="desc">${escapeHtml(item.description)}</p>
        <div class="detail">${escapeHtml(item.detail)}</div>
        <div class="cmd-row">
          <code class="cmd">${escapeHtml(item.installCmd)}</code>
          <button class="btn ${btnClass}" data-action="install" data-id="${escapeHtml(item.id)}">
            ${escapeHtml(btnText)}
          </button>
        </div>
      </div>
    `;
  }

  private render(): void {
    const m = getMessages(this.lang);
    this.panel.title = m.wizard.title;

    const accent = resolveAccentTheme(vscode.workspace.getConfiguration('cpRunner'));
    const nonce = crypto.randomBytes(16).toString('hex');
    const report = this.lastReport;

    const platformBadge = report ? this.getPlatformLabel(report) : process.platform;
    const guideNote =
      report?.platform === 'win32'
        ? m.wizard.guideNoteWin
        : report?.platform === 'darwin'
          ? m.wizard.guideNoteMac
          : '';

    const summaryBanner = report
      ? report.ready
        ? `<div class="banner banner-ok">✅ ${escapeHtml(m.wizard.readyBanner)}</div>`
        : `<div class="banner banner-warn">⚠ ${escapeHtml(m.wizard.notReadyBanner)}</div>`
      : '';

    const cardsHtml = report ? report.items.map((item) => this.renderCard(item)).join('\n') : '';

    let verifyOutputHtml = '';
    if (this.lastVerify) {
      const v = this.lastVerify;
      const cls = v.ok ? 'verify-ok' : 'verify-fail';
      const msg = v.ok ? `✅ ${m.wizard.verifySuccess}` : `❌ ${m.wizard.verifyFail}`;
      const outputText = [
        `Compiler: ${v.compilerUsed} (${v.durationMs} ms)`,
        v.stdout ? `Stdout:\n${v.stdout}` : '',
        v.stderr ? `Stderr:\n${v.stderr}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      verifyOutputHtml = `
        <div class="verify-result ${cls}">
          <div class="verify-status">${escapeHtml(msg)}</div>
          <pre>${escapeHtml(outputText)}</pre>
        </div>
      `;
    }

    this.panel.webview.html = `<!DOCTYPE html>
<html lang="${this.lang}">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(m.wizard.title)}</title>
  <style>
    :root {
      --cp-accent: ${accent.hex};
      --cp-accent-secondary: ${accent.secondaryHex};
      --cp-accent-rgb: ${accent.rgb};
      --cp-accent-fg: ${accent.foreground};
      --border: var(--vscode-panel-border, rgba(128,128,128,0.28));
      --card-bg: var(--vscode-editorWidget-background, rgba(128,128,128,0.08));
      --muted: var(--vscode-descriptionForeground, #9aa0a6);
      --ok-fg: #3fb950;
      --ok-bg: rgba(63, 185, 80, 0.14);
      --warn-fg: #d29922;
      --warn-bg: rgba(210, 153, 34, 0.15);
      --err-fg: #f85149;
      --err-bg: rgba(248, 81, 73, 0.15);
    }
    * { box-sizing: border-box; }
    body {
      font-family: var(--vscode-font-family, -apple-system, BlinkMacSystemFont, sans-serif);
      color: var(--vscode-foreground);
      background: var(--vscode-editor-background);
      margin: 0;
      padding: 24px;
      line-height: 1.5;
    }
    .container {
      max-width: 860px;
      margin: 0 auto;
    }
    .topbar {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      flex-wrap: wrap;
      margin-bottom: 16px;
    }
    h1 {
      margin: 0 0 6px 0;
      font-size: 21px;
      font-weight: 600;
    }
    .subtitle {
      margin: 0;
      color: var(--muted);
      font-size: 13px;
    }
    .controls {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .pill {
      padding: 4px 10px;
      border-radius: 999px;
      border: 1px solid var(--border);
      font-size: 12px;
      color: var(--muted);
      background: var(--card-bg);
    }
    .lang-group {
      display: inline-flex;
      border: 1px solid var(--border);
      border-radius: 6px;
      overflow: hidden;
    }
    .lang-btn {
      background: transparent;
      color: var(--muted);
      border: none;
      padding: 5px 10px;
      cursor: pointer;
      font-size: 12px;
      font-weight: 600;
    }
    .lang-btn.active {
      background: var(--cp-accent);
      color: var(--cp-accent-fg);
    }
    .btn {
      border: none;
      border-radius: 5px;
      padding: 7px 13px;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
    }
    .btn:disabled {
      opacity: 0.6;
      cursor: wait;
    }
    .btn-primary {
      background: linear-gradient(135deg, var(--cp-accent), var(--cp-accent-secondary));
      color: var(--cp-accent-fg);
    }
    .btn-primary:hover:not(:disabled) {
      filter: brightness(1.08);
    }
    .btn-secondary {
      background: var(--vscode-button-secondaryBackground);
      color: var(--vscode-button-secondaryForeground);
    }
    .btn-secondary:hover:not(:disabled) {
      background: var(--vscode-button-secondaryHoverBackground);
    }
    .banner {
      padding: 12px 16px;
      border-radius: 8px;
      margin-bottom: 14px;
      font-weight: 600;
      font-size: 13.5px;
    }
    .banner-ok {
      background: var(--ok-bg);
      color: var(--ok-fg);
      border: 1px solid rgba(63, 185, 80, 0.35);
    }
    .banner-warn {
      background: var(--warn-bg);
      color: var(--warn-fg);
      border: 1px solid rgba(210, 153, 34, 0.35);
    }
    .note {
      font-size: 12.5px;
      color: var(--muted);
      margin-bottom: 18px;
      padding: 8px 12px;
      border-left: 3px solid var(--cp-accent);
      background: var(--card-bg);
      border-radius: 0 6px 6px 0;
    }
    .cards {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .card {
      background: var(--card-bg);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 14px 16px;
    }
    .card-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      margin-bottom: 6px;
    }
    .card-title-group {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .card h3 {
      margin: 0;
      font-size: 14.5px;
      font-weight: 600;
    }
    .tag {
      font-size: 11px;
      padding: 2px 7px;
      border-radius: 4px;
      border: 1px solid var(--border);
      color: var(--muted);
    }
    .badge {
      font-size: 12px;
      font-weight: 600;
      padding: 3px 9px;
      border-radius: 999px;
      white-space: nowrap;
    }
    .badge-ok { background: var(--ok-bg); color: var(--ok-fg); }
    .badge-warn { background: var(--warn-bg); color: var(--warn-fg); }
    .badge-missing { background: var(--err-bg); color: var(--err-fg); }
    .desc {
      margin: 0 0 6px 0;
      font-size: 13px;
      color: var(--vscode-foreground);
    }
    .detail {
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 12px;
      color: var(--muted);
      margin-bottom: 10px;
      word-break: break-word;
    }
    .cmd-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
    }
    .cmd {
      flex: 1;
      min-width: 220px;
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 12px;
      padding: 7px 10px;
      border-radius: 5px;
      background: var(--vscode-textCodeBlock-background, rgba(0,0,0,0.22));
      border: 1px solid var(--border);
      overflow-x: auto;
      white-space: nowrap;
    }
    .verify-box {
      margin-top: 18px;
      padding: 16px;
      border-radius: 8px;
      border: 1px solid var(--border);
      background: var(--card-bg);
    }
    .verify-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }
    .verify-box h3 {
      margin: 0 0 4px 0;
      font-size: 14.5px;
    }
    .verify-result {
      margin-top: 12px;
      padding: 10px 12px;
      border-radius: 6px;
    }
    .verify-ok {
      background: var(--ok-bg);
      border: 1px solid rgba(63, 185, 80, 0.35);
    }
    .verify-fail {
      background: var(--err-bg);
      border: 1px solid rgba(248, 81, 73, 0.35);
    }
    .verify-status {
      font-weight: 600;
      margin-bottom: 8px;
      font-size: 13px;
    }
    pre {
      margin: 0;
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 12px;
      white-space: pre-wrap;
      word-break: break-word;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="topbar">
      <div>
        <h1>${escapeHtml(m.wizard.title)}</h1>
        <p class="subtitle">${escapeHtml(m.wizard.subtitle)}</p>
      </div>
      <div class="controls">
        <span class="pill">${escapeHtml(platformBadge)}</span>
        <div class="lang-group">
          <button class="lang-btn ${this.lang === 'en' ? 'active' : ''}" data-action="lang" data-lang="en">EN</button>
          <button class="lang-btn ${this.lang === 'vi' ? 'active' : ''}" data-action="lang" data-lang="vi">VI</button>
        </div>
        <button class="btn btn-secondary" data-action="recheck">${escapeHtml(m.wizard.recheckBtn)}</button>
      </div>
    </div>

    ${summaryBanner}
    ${guideNote ? `<div class="note">${escapeHtml(guideNote)}</div>` : ''}

    <div class="cards">
      ${cardsHtml}
    </div>

    <div class="verify-box">
      <div class="verify-header">
        <div>
          <h3>${escapeHtml(m.wizard.verifyTitle)}</h3>
          <p class="desc">${escapeHtml(m.wizard.verifyDesc)}</p>
        </div>
        <button class="btn btn-primary" data-action="verify" ${this.isVerifying ? 'disabled' : ''}>
          ${escapeHtml(this.isVerifying ? m.wizard.verifyingBtn : m.wizard.verifyBtn)}
        </button>
      </div>
      ${verifyOutputHtml}
    </div>
  </div>

  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    document.addEventListener('click', (event) => {
      const target = event.target.closest('button[data-action]');
      if (!target) return;
      const action = target.getAttribute('data-action');
      if (action === 'recheck') {
        vscode.postMessage({ type: 'recheck' });
      } else if (action === 'verify') {
        vscode.postMessage({ type: 'verify' });
      } else if (action === 'install') {
        vscode.postMessage({ type: 'install', id: target.getAttribute('data-id') });
      } else if (action === 'lang') {
        vscode.postMessage({ type: 'switchLang', lang: target.getAttribute('data-lang') });
      }
    });
  </script>
</body>
</html>`;
  }

  public dispose(): void {
    SetupWizardPanel.currentPanel = undefined;
    this.panel.dispose();
    while (this.disposables.length) {
      const d = this.disposables.pop();
      if (d) {
        d.dispose();
      }
    }
  }
}
