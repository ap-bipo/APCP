import { execFile } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { getMessages, Lang } from './i18n';

export type CheckStatus = 'ok' | 'warn' | 'missing';

export interface EnvItem {
  id: string;
  name: string;
  description: string;
  status: CheckStatus;
  detail: string;
  installCmd: string;
  required: boolean;
}

export interface EnvReport {
  platform: NodeJS.Platform;
  arch: string;
  items: EnvItem[];
  compilerPath: string | null;
  gitBashPath: string | null;
  ready: boolean;
}

export interface VerifyResult {
  ok: boolean;
  stdout: string;
  stderr: string;
  durationMs: number;
  compilerUsed: string;
}

interface ExecResult {
  ok: boolean;
  code: number | null;
  stdout: string;
  stderr: string;
}

function execQuiet(
  cmd: string,
  args: string[],
  env?: NodeJS.ProcessEnv
): Promise<ExecResult> {
  return new Promise((resolve) => {
    execFile(
      cmd,
      args,
      {
        env: env ?? process.env,
        timeout: 8000,
        maxBuffer: 1024 * 1024,
      },
      (error, stdout, stderr) => {
        if (error) {
          const code =
            typeof (error as NodeJS.ErrnoException).code === 'number'
              ? ((error as NodeJS.ErrnoException).code as unknown as number)
              : null;
          resolve({
            ok: false,
            code,
            stdout: stdout ? stdout.toString().trim() : '',
            stderr: stderr ? stderr.toString().trim() : error.message,
          });
          return;
        }
        resolve({
          ok: true,
          code: 0,
          stdout: stdout ? stdout.toString().trim() : '',
          stderr: stderr ? stderr.toString().trim() : '',
        });
      }
    );
  });
}

export function getAugmentedEnv(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env };
  if (process.platform === 'darwin') {
    const currentPath = env.PATH ?? '';
    const extra = ['/opt/homebrew/bin', '/usr/local/bin'].filter(
      (p) => !currentPath.split(':').includes(p)
    );
    if (extra.length > 0) {
      env.PATH = `${extra.join(':')}:${currentPath}`;
    }
  }
  return env;
}

export async function findMacGcc(): Promise<{
  found: boolean;
  compilerPath: string | null;
  version: string;
  isAppleClangOnly: boolean;
}> {
  const env = getAugmentedEnv();
  const versions = ['g++-16', 'g++-15', 'g++-14', 'g++-13', 'g++-12'];
  const prefixes = ['/opt/homebrew/bin', '/usr/local/bin'];

  const candidates: string[] = [];
  for (const v of versions) {
    for (const dir of prefixes) {
      candidates.push(path.join(dir, v));
    }
  }
  for (const v of versions) {
    candidates.push(v);
  }
  candidates.push('g++');

  let sawAppleClang = false;
  let clangVersion = '';

  for (const cand of candidates) {
    if (path.isAbsolute(cand) && !fs.existsSync(cand)) {
      continue;
    }
    const res = await execQuiet(cand, ['--version'], env);
    if (!res.ok) {
      continue;
    }
    const output = `${res.stdout}\n${res.stderr}`.trim();
    const firstLine = output.split(/\r?\n/)[0] ?? output;
    if (/clang/i.test(output)) {
      sawAppleClang = true;
      clangVersion = firstLine;
      continue;
    }
    return {
      found: true,
      compilerPath: cand,
      version: firstLine,
      isAppleClangOnly: false,
    };
  }

  return {
    found: false,
    compilerPath: null,
    version: clangVersion,
    isAppleClangOnly: sawAppleClang,
  };
}

export async function findWindowsGitBash(): Promise<string | null> {
  const localAppData = process.env.LOCALAPPDATA ?? '';
  const candidates = [
    'C:\\Program Files\\Git\\bin\\bash.exe',
    'C:\\Program Files (x86)\\Git\\bin\\bash.exe',
    ...(localAppData ? [path.join(localAppData, 'Programs', 'Git', 'bin', 'bash.exe')] : []),
  ];

  for (const p of candidates) {
    if (fs.existsSync(p)) {
      return p;
    }
  }

  const whereRes = await execQuiet('where', ['bash']);
  if (whereRes.ok && whereRes.stdout) {
    const lines = whereRes.stdout
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    const gitBash = lines.find((l) => /git/i.test(l) && fs.existsSync(l));
    if (gitBash) {
      return gitBash;
    }
    const nonWsl = lines.find((l) => !/system32\\bash\.exe/i.test(l) && fs.existsSync(l));
    if (nonWsl) {
      return nonWsl;
    }
  }
  return null;
}

async function findWindowsGcc(): Promise<{
  found: boolean;
  compilerPath: string | null;
  version: string;
}> {
  const ver = await execQuiet('g++', ['--version']);
  if (!ver.ok) {
    return { found: false, compilerPath: null, version: '' };
  }
  const whereRes = await execQuiet('where', ['g++']);
  const firstLine = ver.stdout.split(/\r?\n/)[0] ?? 'g++';
  const exePath = whereRes.ok ? whereRes.stdout.split(/\r?\n/)[0]?.trim() || 'g++' : 'g++';
  return { found: true, compilerPath: exePath, version: firstLine };
}

async function findHomebrew(env: NodeJS.ProcessEnv): Promise<{
  found: boolean;
  brewPath: string | null;
  version: string;
}> {
  const candidates = ['/opt/homebrew/bin/brew', '/usr/local/bin/brew', 'brew'];
  for (const c of candidates) {
    if (path.isAbsolute(c) && !fs.existsSync(c)) {
      continue;
    }
    const res = await execQuiet(c, ['--version'], env);
    if (res.ok) {
      return {
        found: true,
        brewPath: c,
        version: res.stdout.split(/\r?\n/)[0] ?? c,
      };
    }
  }
  return { found: false, brewPath: null, version: '' };
}

async function findPython(env: NodeJS.ProcessEnv): Promise<{
  found: boolean;
  cmd: string | null;
  version: string;
}> {
  const candidates = process.platform === 'win32' ? ['python', 'python3', 'py'] : ['python3', 'python'];
  for (const c of candidates) {
    const res = await execQuiet(c, ['--version'], env);
    if (res.ok) {
      const out = (res.stdout || res.stderr).split(/\r?\n/)[0] ?? c;
      if (/python/i.test(out)) {
        return { found: true, cmd: c, version: out };
      }
    }
  }
  return { found: false, cmd: null, version: '' };
}

export async function detectEnvironment(lang: Lang): Promise<EnvReport> {
  const m = getMessages(lang);
  const env = getAugmentedEnv();
  const platform = process.platform;
  const arch = process.arch;
  const items: EnvItem[] = [];
  let compilerPath: string | null = null;
  let gitBashPath: string | null = null;

  if (platform === 'darwin') {
    const xcodeRes = await execQuiet('xcode-select', ['-p'], env);
    items.push({
      id: 'xcodeClt',
      name: m.wizard.items.xcodeClt.name,
      description: m.wizard.items.xcodeClt.desc,
      status: xcodeRes.ok ? 'ok' : 'missing',
      detail: xcodeRes.ok ? xcodeRes.stdout : 'xcode-select -p returned not installed',
      installCmd: 'xcode-select --install',
      required: true,
    });

    const brewRes = await findHomebrew(env);
    const brewBin = arch === 'arm64' ? '/opt/homebrew/bin/brew' : '/usr/local/bin/brew';
    const brewInstallCmd =
      `/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)" && ` +
      `(echo; echo 'eval "$(${brewBin} shellenv)"') >> ~/.zprofile && eval "$(${brewBin} shellenv)"`;
    items.push({
      id: 'homebrew',
      name: m.wizard.items.homebrew.name,
      description: m.wizard.items.homebrew.desc,
      status: brewRes.found ? 'ok' : 'missing',
      detail: brewRes.found ? `${brewRes.version} (${brewRes.brewPath})` : 'brew not found',
      installCmd: brewInstallCmd,
      required: true,
    });

    const gccRes = await findMacGcc();
    compilerPath = gccRes.compilerPath;
    items.push({
      id: 'gnuGcc',
      name: m.wizard.items.gnuGcc.name,
      description: m.wizard.items.gnuGcc.desc,
      status: gccRes.found ? 'ok' : gccRes.isAppleClangOnly ? 'warn' : 'missing',
      detail: gccRes.found
        ? `${gccRes.version} (${gccRes.compilerPath})`
        : gccRes.isAppleClangOnly
          ? `${m.wizard.items.gnuGcc.clangWarn} [${gccRes.version}]`
          : 'GNU g++ (g++-16 / g++-15 / g++-14) not found',
      installCmd: 'brew install gcc',
      required: true,
    });

    const pyRes = await findPython(env);
    items.push({
      id: 'python',
      name: m.wizard.items.python.name,
      description: m.wizard.items.python.desc,
      status: pyRes.found ? 'ok' : 'warn',
      detail: pyRes.found ? `${pyRes.version} (${pyRes.cmd})` : 'python3 not found',
      installCmd: 'brew install python',
      required: false,
    });
  } else if (platform === 'win32') {
    const gccRes = await findWindowsGcc();
    compilerPath = gccRes.compilerPath;
    items.push({
      id: 'mingwGcc',
      name: m.wizard.items.mingwGcc.name,
      description: m.wizard.items.mingwGcc.desc,
      status: gccRes.found ? 'ok' : 'missing',
      detail: gccRes.found ? `${gccRes.version} (${gccRes.compilerPath})` : 'g++ not found in PATH',
      installCmd: 'winget install --id BrechtSanders.WinLibs.POSIX.UCRT -e',
      required: true,
    });

    gitBashPath = await findWindowsGitBash();
    items.push({
      id: 'gitBash',
      name: m.wizard.items.gitBash.name,
      description: m.wizard.items.gitBash.desc,
      status: gitBashPath ? 'ok' : 'missing',
      detail: gitBashPath ?? 'bash.exe (Git for Windows) not found',
      installCmd: 'winget install --id Git.Git -e',
      required: true,
    });

    const pyRes = await findPython(env);
    items.push({
      id: 'python',
      name: m.wizard.items.python.name,
      description: m.wizard.items.python.desc,
      status: pyRes.found ? 'ok' : 'warn',
      detail: pyRes.found ? `${pyRes.version} (${pyRes.cmd})` : 'python not found',
      installCmd: 'winget install --id Python.Python.3.12 -e',
      required: false,
    });
  } else {
    const gccRes = await execQuiet('g++', ['--version'], env);
    compilerPath = gccRes.ok ? 'g++' : null;
    items.push({
      id: 'linuxGcc',
      name: m.wizard.items.linuxGcc.name,
      description: m.wizard.items.linuxGcc.desc,
      status: gccRes.ok ? 'ok' : 'missing',
      detail: gccRes.ok ? gccRes.stdout.split(/\r?\n/)[0] ?? 'g++' : 'g++ not found',
      installCmd: 'sudo apt update && sudo apt install -y g++ time',
      required: true,
    });

    const pyRes = await findPython(env);
    items.push({
      id: 'python',
      name: m.wizard.items.python.name,
      description: m.wizard.items.python.desc,
      status: pyRes.found ? 'ok' : 'warn',
      detail: pyRes.found ? `${pyRes.version} (${pyRes.cmd})` : 'python3 not found',
      installCmd: 'sudo apt install -y python3',
      required: false,
    });
  }

  const ready = items.filter((i) => i.required).every((i) => i.status === 'ok');
  return {
    platform,
    arch,
    items,
    compilerPath,
    gitBashPath,
    ready,
  };
}

export async function verifyCpp17(compilerOverride?: string): Promise<VerifyResult> {
  const env = getAugmentedEnv();
  let compiler = compilerOverride;
  if (!compiler) {
    if (process.platform === 'darwin') {
      const macGcc = await findMacGcc();
      compiler = macGcc.compilerPath ?? 'g++';
    } else {
      compiler = 'g++';
    }
  }

  const stamp = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const srcPath = path.join(os.tmpdir(), `cp_runner_verify_${stamp}.cpp`);
  const exePath = path.join(os.tmpdir(), `cp_runner_verify_${stamp}.exe`);

  const testSource = [
    '#include <bits/stdc++.h>',
    'using namespace std;',
    'int main() {',
    '    vector<int> v = {3, 1, 2};',
    '    sort(v.begin(), v.end());',
    '    cout << "CP Runner C++17 OK | __cplusplus=" << __cplusplus << "\\n";',
    '    return 0;',
    '}',
    '',
  ].join('\n');

  const start = Date.now();
  try {
    fs.writeFileSync(srcPath, testSource, 'utf8');

    const args = ['-std=c++17', '-O2'];
    if (process.platform === 'darwin') {
      const sdkRes = await execQuiet('xcrun', ['--show-sdk-path'], env);
      if (sdkRes.ok && sdkRes.stdout) {
        args.push('-isysroot', sdkRes.stdout);
      }
    }
    args.push(srcPath, '-o', exePath);

    const compRes = await execQuiet(compiler, args, env);
    if (!compRes.ok) {
      return {
        ok: false,
        stdout: compRes.stdout,
        stderr: compRes.stderr || 'Compilation failed',
        durationMs: Date.now() - start,
        compilerUsed: compiler,
      };
    }

    const runRes = await execQuiet(exePath, [], env);
    return {
      ok: runRes.ok,
      stdout: runRes.stdout,
      stderr: runRes.stderr,
      durationMs: Date.now() - start,
      compilerUsed: compiler,
    };
  } finally {
    try {
      if (fs.existsSync(srcPath)) fs.unlinkSync(srcPath);
    } catch {
      // ignore cleanup error
    }
    try {
      if (fs.existsSync(exePath)) fs.unlinkSync(exePath);
    } catch {
      // ignore cleanup error
    }
  }
}
