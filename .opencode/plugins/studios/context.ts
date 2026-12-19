import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export interface CommandResult {
  code: number;
  stdout: string;
  stderr: string;
}

export interface GuardResult {
  block?: string;
  warnings: string[];
}

export function ok(): GuardResult {
  return { warnings: [] };
}

export interface StudioContext {
  root: string;
  readFile(p: string): string | null;
  exists(p: string): boolean;
  run(scriptRel: string, args: string[], input?: string, cwd?: string): CommandResult;
  git(args: string[]): CommandResult;
}

export function resolveProjectRoot(dir: string): string {
  const abs = path.resolve(dir);
  if (fs.existsSync(path.join(abs, 'project.yaml')) || fs.existsSync(path.join(abs, '.opencode'))) {
    return abs;
  }
  try {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const fallback = path.resolve(here, '../../..');
    if (fs.existsSync(path.join(fallback, 'project.yaml')) || fs.existsSync(path.join(fallback, '.opencode'))) {
      return fallback;
    }
  } catch {
    /* ignore */
  }
  return abs;
}

function toPosix(p: string): string {
  return p.replace(/\\/g, '/');
}

function msysToWindows(p: string): string | null {
  const m = p.match(/^\/([A-Za-z])\/(.*)$/);
  if (!m) return null;
  return `${m[1].toUpperCase()}:/${m[2]}`;
}

export function relPath(root: string, p: string): string | null {
  let raw = p ?? '';
  if (/^\/[A-Za-z]\//.test(raw)) raw = msysToWindows(raw) ?? raw;
  const winStyle = /^[A-Za-z]:/.test(root) || /^[A-Za-z]:/.test(raw);
  const rootAbs = path.resolve(root);
  const rootPosix = toPosix(rootAbs).replace(/\/+$/, '');
  let targetPosix: string;
  if (/^[A-Za-z]:/.test(raw)) {
    targetPosix = toPosix(path.win32.normalize(raw));
  } else if (path.isAbsolute(raw)) {
    targetPosix = toPosix(path.posix.normalize(raw));
  } else {
    targetPosix = toPosix(path.resolve(rootAbs, raw.replace(/\//g, path.sep))).replace(/\\/g, '/');
  }
  targetPosix = targetPosix.replace(/\/+$/, '');
  const cmpRoot = winStyle ? rootPosix.toLowerCase() : rootPosix;
  const cmpTarget = winStyle ? targetPosix.toLowerCase() : targetPosix;
  if (cmpTarget === cmpRoot) return '';
  const prefix = cmpRoot + '/';
  if (!cmpTarget.startsWith(prefix)) return null;
  return targetPosix.slice(rootPosix.length + 1);
}

export class NoticeQueue {
  private map = new Map<string, string[]>();

  push(sessionID: string, text: string): void {
    if (!sessionID || !text) return;
    const arr = this.map.get(sessionID) ?? [];
    arr.push(text);
    this.map.set(sessionID, arr);
  }

  drain(sessionID: string): string[] {
    const arr = this.map.get(sessionID) ?? [];
    this.map.delete(sessionID);
    return arr;
  }
}

function findBash(): string {
  const env = process.env;
  const candidates: string[] = [];
  if (env.OPENCODE_GIT_BASH_PATH) candidates.push(env.OPENCODE_GIT_BASH_PATH);
  const pf = env.ProgramFiles || 'C:/Program Files';
  candidates.push(path.join(pf, 'Git', 'bin', 'bash.exe'));
  candidates.push(path.join(pf, 'Git', 'usr', 'bin', 'bash.exe'));
  for (const c of candidates) {
    try {
      if (fs.existsSync(c)) return c;
    } catch {
      /* ignore */
    }
  }
  return 'bash';
}

export function createStudioContext(root: string): StudioContext {
  const absRoot = path.resolve(root);
  const bash = findBash();
  const resolveInput = (p: string): string => {
    if (/^[A-Za-z]:[\\/]/.test(p) || path.isAbsolute(p)) return p;
    return path.join(absRoot, p);
  };
  return {
    root: absRoot,
    readFile(p: string): string | null {
      try {
        return fs.readFileSync(resolveInput(p), 'utf8');
      } catch {
        return null;
      }
    },
    exists(p: string): boolean {
      try {
        return fs.existsSync(resolveInput(p));
      } catch {
        return false;
      }
    },
    run(scriptRel: string, args: string[], input?: string, cwd?: string): CommandResult {
      const script = path.isAbsolute(scriptRel) ? scriptRel : path.join(absRoot, scriptRel);
      if (!fs.existsSync(script)) return { code: 127, stdout: '', stderr: `helper not found: ${scriptRel}` };
      const res = spawnSync(bash, [script, ...args], {
        cwd: cwd ?? absRoot,
        input: input ?? '',
        encoding: 'utf8',
        timeout: 15000,
        env: { ...process.env, OGS_ROOT: absRoot },
        windowsHide: true,
      });
      return {
        code: res.status ?? (res.error ? 127 : 1),
        stdout: res.stdout ?? '',
        stderr: res.stderr ?? (res.error ? String(res.error.message) : ''),
      };
    },
    git(args: string[]): CommandResult {
      const res = spawnSync('git', args, {
        cwd: absRoot,
        encoding: 'utf8',
        timeout: 15000,
        windowsHide: true,
      });
      return {
        code: res.status ?? (res.error ? 127 : 1),
        stdout: res.stdout ?? '',
        stderr: res.stderr ?? (res.error ? String(res.error.message) : ''),
      };
    },
  };
}
