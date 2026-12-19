import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { GuardResult, StudioContext } from '../context.ts';
import { readYamlValue } from './util.ts';

function stamp(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function ensureDir(p: string): void {
  try {
    fs.mkdirSync(p, { recursive: true });
  } catch {
    /* ignore */
  }
}

function sessionStateEnabled(ctx: StudioContext): boolean {
  return readYamlValue(ctx, 'features.session_state') !== 'off';
}

function logsDir(ctx: StudioContext): string {
  const dir = path.join(ctx.root, 'production', 'session-logs');
  ensureDir(dir);
  return dir;
}

export function logCompaction(ctx: StudioContext, sessionID: string): void {
  if (!sessionStateEnabled(ctx)) return;
  const dir = logsDir(ctx);
  try {
    fs.appendFileSync(path.join(dir, 'compaction-log.txt'), `${stamp()} | ${sessionID || 'unknown'} | context compacted\n`, 'utf8');
  } catch {
    /* ignore */
  }
}

export function logAgentStart(ctx: StudioContext, sessionID: string, agent: string): void {
  if (!sessionStateEnabled(ctx)) return;
  const dir = logsDir(ctx);
  const name = agent || 'unknown';
  try {
    fs.appendFileSync(
      path.join(dir, 'agent-audit.log'),
      `${stamp()} | ${sessionID || 'unknown'} | Agent invoked: ${name}\n`,
      'utf8',
    );
  } catch {
    /* ignore */
  }
}

export function extractArtifactPath(messages: readonly unknown[]): string | null {
  const textOf = (v: unknown): string => {
    if (typeof v === 'string') return v;
    if (Array.isArray(v)) return v.map(textOf).join('\n');
    if (v && typeof v === 'object') {
      const o = v as Record<string, unknown>;
      if (typeof o.text === 'string') return o.text;
      return Object.values(o).map(textOf).join('\n');
    }
    return '';
  };
  for (const msg of messages) {
    if (!msg || typeof msg !== 'object') continue;
    const m = msg as Record<string, unknown>;
    const info = (m.info ?? m) as Record<string, unknown>;
    const role = info.role ?? info.Role ?? info.type ?? (m as Record<string, unknown>).type;
    if (role !== 'user') continue;
    const text = textOf(m.text ?? m.parts ?? m.content ?? m);
    const re = /Write your full output to `([^`]+)`/g;
    let match: RegExpExecArray | null;
    while ((match = re.exec(text))) {
      const p = match[1].trim();
      if (!p) continue;
      if (/\[[^\]]*\]|<[^>]*>|\{[^}]*\}/.test(p)) continue;
      return p;
    }
  }
  return null;
}

export function logAgentStop(
  ctx: StudioContext,
  sessionID: string,
  agent: string,
  artifactPath: string | null,
): GuardResult {
  const warnings: string[] = [];
  if (sessionStateEnabled(ctx)) {
    const dir = logsDir(ctx);
    try {
      fs.appendFileSync(
        path.join(dir, 'agent-audit.log'),
        `${stamp()} | ${sessionID || 'unknown'} | Agent stopped: ${agent || 'unknown'}\n`,
        'utf8',
      );
    } catch {
      /* ignore */
    }
  }
  if (artifactPath) {
    const res = ctx.run('.opencode/scripts/write-guard.sh', ['artifact', artifactPath]);
    let missing = false;
    if (res.code === 0 && res.stdout.trim()) {
      missing = /ARTIFACT\t.*\tmissing/.test(res.stdout);
      if (!/ARTIFACT\t/.test(res.stdout)) missing = !ctx.exists(artifactPath);
    } else {
      missing = !ctx.exists(artifactPath);
    }
    if (missing) {
      warnings.push(
        `Subagent ${agent} stopped, and the file its return contract named is not on disk: ${artifactPath}. Treat that phase as not done (error-recovery protocol, Trigger 0): resume the agent and tell it to write the file.`,
      );
    }
  }
  return { warnings };
}

export function archiveSession(ctx: StudioContext, sessionID: string): void {
  if (!sessionStateEnabled(ctx)) return;
  const dir = logsDir(ctx);
  const ts = stamp();
  const stateFile = path.join(ctx.root, 'production', 'session-state', 'active.md');
  const logFile = path.join(dir, 'session-log.md');

  if (fs.existsSync(stateFile)) {
    let content = '';
    try {
      content = fs.readFileSync(stateFile, 'utf8');
    } catch {
      content = '';
    }
    const hash = crypto.createHash('sha1').update(content).digest('hex');
    const hashFile = path.join(dir, '.active-state.hash');
    let prev = '';
    try {
      prev = fs.readFileSync(hashFile, 'utf8').trim();
    } catch {
      prev = '';
    }
    if (hash !== prev) {
      try {
        fs.appendFileSync(logFile, `## Archived Session State: ${ts}\n${content}\n---\n\n`, 'utf8');
        fs.writeFileSync(hashFile, hash + '\n', 'utf8');
      } catch {
        /* ignore */
      }
    }
  }

  const commits = ctx.git(['log', '--oneline', '--since=8 hours ago']);
  const diff = ctx.git(['diff', '--name-only']);
  const summary = `${commits.stdout.trim()}\n---\n${diff.stdout.trim()}`;
  if (commits.stdout.trim() || diff.stdout.trim()) {
    const hash = crypto.createHash('sha1').update(summary).digest('hex');
    const hashFile = path.join(dir, '.session-end.hash');
    let prev = '';
    try {
      prev = fs.readFileSync(hashFile, 'utf8').trim();
    } catch {
      prev = '';
    }
    if (hash !== prev) {
      const parts: string[] = [`## Session End: ${ts}`];
      if (commits.stdout.trim()) parts.push('### Commits', commits.stdout.trim());
      if (diff.stdout.trim()) parts.push('### Uncommitted Changes', diff.stdout.trim());
      parts.push('---', '');
      try {
        fs.appendFileSync(logFile, parts.join('\n') + '\n', 'utf8');
        fs.writeFileSync(hashFile, hash + '\n', 'utf8');
      } catch {
        /* ignore */
      }
    }
  }

  const auditFile = path.join(dir, 'agent-audit.log');
  let total = 0;
  const byAgent = new Map<string, number>();
  if (fs.existsSync(auditFile)) {
    let audit = '';
    try {
      audit = fs.readFileSync(auditFile, 'utf8');
    } catch {
      audit = '';
    }
    const needle = ` | ${sessionID} | Agent invoked: `;
    for (const line of audit.split(/\r?\n/)) {
      const idx = line.indexOf(needle);
      if (idx < 0) continue;
      const agent = line.slice(idx + needle.length).trim();
      total++;
      byAgent.set(agent, (byAgent.get(agent) ?? 0) + 1);
    }
  }
  if (sessionID) {
    const rows = [`Agent spawns this session (${sessionID}): ${total}`];
    for (const [agent, n] of [...byAgent.entries()].sort()) rows.push(`  ${agent}: ${n}`);
    try {
      fs.writeFileSync(path.join(dir, 'session-cost.md'), rows.join('\n') + '\n', 'utf8');
    } catch {
      /* ignore */
    }
  }
}
