import type { StudioContext } from '../context.ts';

export function readYamlValue(ctx: StudioContext, keyPath: string): string | null {
  for (const rel of ['project.local.yaml', 'project.yaml']) {
    const text = ctx.readFile(rel);
    if (!text) continue;
    const lines = text.split(/\r?\n/);
    const stack: { indent: number; key: string }[] = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line.trim() || line.trim().startsWith('#')) continue;
      const m = line.match(/^(\s*)([A-Za-z0-9_.-]+):\s*(.*)$/);
      if (!m) continue;
      const indent = m[1].length;
      while (stack.length && stack[stack.length - 1].indent >= indent) stack.pop();
      stack.push({ indent, key: m[2] });
      const full = stack.map(s => s.key).join('.');
      if (full === keyPath) {
        let v = m[3].trim();
        const hash = v.search(/\s+#/);
        if (hash >= 0 && !/^["']/.test(v)) v = v.slice(0, hash).trim();
        if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
        return v;
      }
    }
  }
  return null;
}

export function stripBom(s: string): string {
  return s.charCodeAt(0) === 0xfeff ? s.slice(1) : s;
}
