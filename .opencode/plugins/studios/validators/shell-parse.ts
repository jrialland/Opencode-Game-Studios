export function tokenize(segment: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quote: string | null = null;
  let inTok = false;
  for (let i = 0; i < segment.length; i++) {
    const c = segment[i];
    if (quote) {
      if (c === quote) {
        quote = null;
      } else if (c === '\\' && quote === '"' && i + 1 < segment.length) {
        cur += segment[++i];
      } else {
        cur += c;
      }
      continue;
    }
    if (c === "'" || c === '"') {
      quote = c;
      inTok = true;
      continue;
    }
    if (c === '\\' && i + 1 < segment.length) {
      cur += segment[++i];
      inTok = true;
      continue;
    }
    if (/\s/.test(c)) {
      if (inTok) {
        out.push(cur);
        cur = '';
        inTok = false;
      }
      continue;
    }
    cur += c;
    inTok = true;
  }
  if (inTok) out.push(cur);
  return out;
}

function stripHeredocs(command: string): string {
  const lines = command.replace(/[ \t]*\\\r?\n[ \t]*/g, ' ').split(/\r?\n/);
  const out: string[] = [];
  let delim: string | null = null;
  for (const line of lines) {
    if (delim) {
      if (line.trim() === delim) delim = null;
      continue;
    }
    out.push(line);
    const m = line.match(/<<-?\s*(['"]?)([A-Za-z0-9_]+)\1/);
    if (m && !line.includes('<<<')) delim = m[2];
  }
  return out.join('\n');
}

export function commandSegments(command: string): string[] {
  const cleaned = stripHeredocs(command);
  const raw: string[] = [];
  let cur = '';
  let quote: string | null = null;
  const push = () => {
    const t = cur.trim();
    if (t) raw.push(t);
    cur = '';
  };
  for (let i = 0; i < cleaned.length; i++) {
    const c = cleaned[i];
    if (quote) {
      cur += c;
      if (c === quote && cleaned[i - 1] !== '\\') quote = null;
      continue;
    }
    if (c === "'" || c === '"') {
      quote = c;
      cur += c;
      continue;
    }
    if (c === '\\' && i + 1 < cleaned.length) {
      cur += c + cleaned[++i];
      continue;
    }
    if (c === '\n' || c === ';') {
      push();
      continue;
    }
    if ((c === '&' && cleaned[i + 1] === '&') || (c === '|' && cleaned[i + 1] === '|')) {
      push();
      i++;
      continue;
    }
    if (c === '|') {
      push();
      continue;
    }
    cur += c;
  }
  push();
  const expanded: string[] = [];
  for (const seg of raw) {
    const expandedShell = expandShellC(seg);
    if (expandedShell) expanded.push(...expandedShell);
    else expanded.push(seg);
  }
  return expanded;
}

function expandShellC(seg: string): string[] | null {
  const m = seg.match(/^(?:[^\s]*\/)?(?:bash|sh|zsh)(?:\.exe)?\s+-c\s+([\s\S]+)$/i);
  if (!m) return null;
  const toks = tokenize(m[1]);
  if (toks.length === 1) return commandSegments(toks[0]);
  return null;
}

export interface GitCommand {
  sub: string;
  args: string[];
  dir: string | null;
}

export function parseGitSegment(segment: string): GitCommand | null {
  let toks = tokenize(segment);
  let i = 0;
  const skipFlags = new Set(['env', 'sudo', 'command', 'stdbuf', 'winpty', 'time', 'nohup', 'nice']);
  while (i < toks.length) {
    const t = toks[i];
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(t)) {
      i++;
      continue;
    }
    const base = t.replace(/\\/g, '/').split('/').pop()!.toLowerCase();
    if (skipFlags.has(base)) {
      i++;
      while (i < toks.length && toks[i].startsWith('-')) {
        const flag = toks[i];
        i++;
        if (['-u', '-g', '-n', '-p', '-C', '-c', '-T', '--user', '--group'].includes(flag) && i < toks.length) i++;
      }
      continue;
    }
    break;
  }
  if (i >= toks.length) return null;
  const prog = toks[i].replace(/\\/g, '/').split('/').pop()!.toLowerCase();
  if (prog !== 'git' && prog !== 'git.exe') return null;
  i++;
  let dir: string | null = null;
  while (i < toks.length && toks[i].startsWith('-')) {
    const t = toks[i++];
    if (t === '-C' && i < toks.length) dir = toks[i++];
    else if (t === '-c' && i < toks.length) i++;
    else if (t === '--git-dir' || t === '--work-tree' || t === '--namespace') i++;
    else if (t.startsWith('--git-dir=') || t.startsWith('--work-tree=') || t.startsWith('--namespace=')) {
      if (t.startsWith('--work-tree=')) dir = t.slice('--work-tree='.length) || dir;
    }
  }
  if (i >= toks.length) return null;
  return { sub: toks[i], args: toks.slice(i + 1), dir };
}
