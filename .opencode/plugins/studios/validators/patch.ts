export interface PatchTarget {
  path: string;
  content: string;
  existed: boolean;
  add: boolean;
  deleted: boolean;
}

function applyUpdate(current: string, sectionLines: string[]): string {
  const cur = current.split(/\r?\n/);
  let pos = 0;
  let i = 0;
  while (i < sectionLines.length) {
    const l = sectionLines[i];
    if (l.startsWith('@@')) {
      i++;
      const oldSeq: string[] = [];
      const newSeq: string[] = [];
      while (i < sectionLines.length && !sectionLines[i].startsWith('@@') && !sectionLines[i].startsWith('*** ')) {
        const x = sectionLines[i];
        if (x.startsWith('-')) oldSeq.push(x.slice(1));
        else if (x.startsWith('+')) newSeq.push(x.slice(1));
        else if (x.startsWith(' ')) {
          oldSeq.push(x.slice(1));
          newSeq.push(x.slice(1));
        } else {
          oldSeq.push(x);
          newSeq.push(x);
        }
        i++;
      }
      if (!oldSeq.length) continue;
      let found = -1;
      for (let p = pos; p <= cur.length - oldSeq.length; p++) {
        let ok = true;
        for (let k = 0; k < oldSeq.length; k++) {
          if (cur[p + k] !== oldSeq[k]) { ok = false; break; }
        }
        if (ok) { found = p; break; }
      }
      if (found < 0) continue;
      cur.splice(found, oldSeq.length, ...newSeq);
      pos = found + newSeq.length;
      continue;
    }
    i++;
  }
  return cur.join('\n');
}

export function patchTargets(
  patchText: string,
  read: (p: string) => string | null,
): PatchTarget[] {
  const lines = String(patchText ?? '').split(/\r?\n/);
  const out: PatchTarget[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const add = line.match(/^\*\*\* Add File:\s*(.+?)\s*$/);
    const upd = line.match(/^\*\*\* Update File:\s*(.+?)\s*$/);
    const del = line.match(/^\*\*\* Delete File:\s*(.+?)\s*$/);
    if (add) {
      const p = add[1].trim();
      const body: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('*** ')) {
        const x = lines[i];
        body.push(x.startsWith('+') ? x.slice(1) : x);
        i++;
      }
      out.push({ path: p, content: body.join('\n') + '\n', existed: false, add: true, deleted: false });
      continue;
    }
    if (upd) {
      const p = upd[1].trim();
      const section: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('*** ')) {
        section.push(lines[i]);
        i++;
      }
      const current = read(p) ?? '';
      out.push({ path: p, content: applyUpdate(current, section), existed: read(p) !== null, add: false, deleted: false });
      continue;
    }
    if (del) {
      const p = del[1].trim();
      out.push({ path: p, content: '', existed: read(p) !== null, add: false, deleted: true });
      i++;
      while (i < lines.length && !lines[i].startsWith('*** ')) i++;
      continue;
    }
    i++;
  }
  return out;
}
