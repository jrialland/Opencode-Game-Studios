import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

let rootArg = '';
let agentFilter = '';
let skillFilter = '';
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--agent' || a === '--skill') {
    if (i + 1 >= argv.length) { console.error(`agent-check: ${a} needs a value`); process.exit(2); }
    if (a === '--agent') agentFilter = argv[++i]; else skillFilter = argv[++i];
  } else if (a.startsWith('--agent=')) agentFilter = a.slice(8);
  else if (a.startsWith('--skill=')) skillFilter = a.slice(8);
  else if (a === '-h' || a === '--help') {
    console.log('agent-check: observations for .opencode/agents and .opencode/skills (see header/docs)\nUsage: agent-check [--agent NAME] [--skill NAME] [ROOT]');
    process.exit(0);
  } else rootArg = a;
}
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(rootArg || path.join(here, '..', '..'));
const agentDir = path.join(root, '.opencode', 'agents');
const skillDir = path.join(root, '.opencode', 'skills');
if (!fs.existsSync(agentDir)) { console.error(`agent-check: no .opencode/agents folder under ${root}`); process.exit(1); }

const LEGACY = ['name', 'tools', 'disallowedTools', 'maxTurns', 'memory', 'skills', 'isolation'];

function frontmatter(text) {
  const lines = text.split(/\r?\n/);
  if (!lines[0] || lines[0].trim() !== '---') return { status: 'missing', fields: {}, notes: ['no frontmatter block'], bodyStart: 0, permEntries: [] };
  const end = lines.findIndex((l, i) => i > 0 && l.trim() === '---');
  if (end < 0) return { status: 'unclosed', fields: {}, notes: ['frontmatter never closes with ---'], bodyStart: 0, permEntries: [] };
  const fields = {}; const notes = []; const permEntries = []; let key = null; let inPerm = false; let cur = null;
  for (let i = 1; i < end; i++) {
    const line = lines[i];
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const m = line.match(/^([A-Za-z][\w-]*):(.*)$/);
    if (m) {
      key = m[1]; fields[key] = m[2].trim();
      inPerm = key === 'permissions';
      if (inPerm) cur = null;
      if (key in fields && key !== m[1]) notes.push(`duplicate key ${key}`);
    } else if (inPerm) {
      const a = line.match(/^\s+-\s+action:\s*(.+)$/);
      const k = line.match(/^\s+(resource|effect):\s*(.+)$/);
      if (a) { cur = { action: a[1].trim().replace(/^["']|["']$/g, '') }; permEntries.push(cur); }
      else if (k && cur) cur[k[1]] = k[2].trim().replace(/^["']|["']$/g, '');
      else notes.push(`line ${i + 1} is not a permission entry: ${line.trim().slice(0, 80)}`);
    } else if (key) {
      fields[key] = `${fields[key]} ${line.trim()}`.trim();
    } else notes.push(`line ${i + 1} is not key: value: ${line.trim().slice(0, 80)}`);
  }
  return { status: 'ok', fields, notes, bodyStart: end + 1, permEntries };
}

const unq = v => { v = String(v ?? '').trim(); return v.length >= 2 && v[0] === v[v.length - 1] && (v[0] === '"' || v[0] === "'") ? v.slice(1, -1) : v; };
const agents = {};
for (const f of fs.readdirSync(agentDir).filter(f => f.endsWith('.md')).sort()) agents[f.slice(0, -3)] = path.join(agentDir, f);
const skills = {};
if (fs.existsSync(skillDir)) {
  for (const d of fs.readdirSync(skillDir, { withFileTypes: true }).filter(e => e.isDirectory()).sort((a, b) => a.name.localeCompare(b.name))) {
    const p = path.join(skillDir, d.name, 'SKILL.md');
    if (fs.existsSync(p)) skills[d.name] = path.join(skillDir, d.name);
  }
}
const skillFiles = [];
for (const [name, d] of Object.entries(skills)) {
  const stack = [d];
  while (stack.length) {
    const cur = stack.pop();
    for (const ent of fs.readdirSync(cur, { withFileTypes: true })) {
      const p = path.join(cur, ent.name);
      if (ent.isDirectory()) stack.push(p);
      else if (ent.isFile() && ent.name.endsWith('.md')) skillFiles.push([name, p]);
    }
  }
}

const records = {};
for (const [name, p] of Object.entries(agents)) {
  const text = fs.readFileSync(p, 'utf8');
  const fm = frontmatter(text);
  const notes = fm.notes.map(n => 'frontmatter ' + n);
  if (fm.status === 'ok') {
    const f = fm.fields;
    if (!unq(f.description)) notes.push('frontmatter description missing or empty');
    const mode = unq(f.mode || '');
    if (mode !== 'subagent') notes.push(`mode=${mode || 'unset'} (expected subagent)`);
    if (f.steps !== undefined && !/^[1-9][0-9]*$/.test(unq(f.steps))) notes.push(`steps is not a positive integer: ${unq(f.steps)}`);
    for (const k of LEGACY) if (k in f) notes.push(`legacy field ${k} (legacy harness frontmatter; remove it)`);
    for (const [i, e] of fm.permEntries.entries()) {
      if (!e.action || !e.resource || !e.effect) notes.push(`permission #${i + 1} missing action/resource/effect`);
      else if (!['allow', 'deny', 'ask'].includes(e.effect)) notes.push(`permission #${i + 1} has invalid effect ${e.effect}`);
    }
    if (!fm.permEntries.length) notes.push('permissions list is empty');
  }
  records[name] = { status: fm.status, fm: fm.fields, notes, permEntries: fm.permEntries };
}

function words(text) {
  const STOP = new Set('about after also among and any are been before being between both but can could each for from has have how into its like more most must not off one only other over own same should such than that the their them then there these they this those through under use used uses using via what when where which while who will with within without your'.split(' '));
  return new Set((String(text).toLowerCase().match(/[a-z]{4,}/g) || []).filter(w => !STOP.has(w)));
}
const descWords = Object.fromEntries(Object.entries(records).map(([n, r]) => [n, words(unq(r.fm.description))]));
const df = {};
for (const ws of Object.values(descWords)) for (const w of ws) df[w] = (df[w] || 0) + 1;
const limit = Math.max(2, Math.floor(descWords.length ? Object.keys(descWords).length * 0.25 : 2));
const common = new Set(Object.entries(df).filter(([, c]) => c > limit).map(([w]) => w));
const distinct = Object.fromEntries(Object.entries(descWords).map(([n, ws]) => [n, new Set([...ws].filter(w => !common.has(w)))]));
const names = Object.keys(distinct).sort();
const pairs = [];
for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
  const a = names[i], b = names[j];
  const A = distinct[a], B = distinct[b];
  const union = new Set([...A, ...B]);
  if (!union.size) continue;
  const shared = [...A].filter(w => B.has(w));
  const score = shared.length / union.size;
  if (score >= 0.12) pairs.push([score, a, b, shared.sort()]);
}
pairs.sort((x, y) => y[0] - x[0] || x[1].localeCompare(y[1]) || x[2].localeCompare(y[2]));

const CUE = /\bspawn|\bsub-?agents?\b|`subagent`|\bsubagent tool\b|\bdelegat|\bhand (?:it|this|them|each|the [\w-]+) (?:\w+ )?to\b|\bbrief\b/i;
const MARKERS = {
  objective: /\bask (?:them|it|each)\b|\bto (?:review|check|write|design|draft|produce|validate|assess|evaluate|audit|analy[sz]e|create|implement|identify|find)\b|\bgoal\b|\bobjective\b/i,
  output: /\breturn\b|\boutput\b|\breport\b|\bformat\b|\bwrite (?:your|the|its) [\w ]{0,20}to\b/i,
  sources: /`[\w.-]+[\/][\w.\/*-]+`|\bread\b|\bpass\b|\binputs?\b|\bsources?\b/i,
  boundaries: /\bdo not\b|\bdon't\b|\bnever\b|\bonly\b|\bmust not\b/i,
  recheck: /\bre-?check|\bre-?verify|\bdouble-check|\bsecond opinion\b|\bverify (?:your|the|its) own\b/i,
};
const weak = new Set(Object.keys(agents).filter(n => !n.includes('-')));
function namesIn(text) {
  const found = [];
  for (const n of Object.keys(agents)) {
    const pat = weak.has(n) ? new RegExp(`(?:\`${n}\`|\\*\\*${n}\\*\\*|agent:\\s*${n}\\b)`) : new RegExp(`(?<![\\w-])${n}(?![\\w-])`);
    if (pat.test(text)) found.push(n);
  }
  return found;
}
const blocks = [];
for (const [sname, p] of skillFiles) {
  const lines = fs.readFileSync(p, 'utf8').split(/\r?\n/);
  const fenced = []; let inside = false;
  for (const l of lines) { if (l.trimStart().startsWith('```')) { inside = !inside; fenced.push(true); } else fenced.push(inside); }
  let starts = lines.map((l, i) => (!fenced[i] && /^#{1,6}\s/.test(l) ? i : -1)).filter(i => i >= 0);
  if (!starts.length) starts = [0];
  if (starts[0] !== 0) starts.unshift(0);
  for (let k = 0; k < starts.length; k++) {
    const s = starts[k]; const e = k + 1 < starts.length ? starts[k + 1] : lines.length;
    const chunk = lines.slice(s, e).join('\n');
    const prose = lines.slice(s, e).filter((_, i) => !fenced[s + i]).join('\n');
    if (!CUE.test(prose)) continue;
    const named = namesIn(prose);
    if (!named.length) continue;
    const heading = /^#{1,6}\s/.test(lines[s]) ? lines[s].replace(/^#+/, '').trim() : '(top of file)';
    const marks = Object.fromEntries(Object.entries(MARKERS).map(([k2, rx]) => [k2, (chunk.match(new RegExp(rx.source, rx.flags.includes('g') ? rx.flags : rx.flags + 'g')) || []).length]));
    blocks.push({ sname, rel: path.relative(root, p).split(path.sep).join('/'), line: s + 1, heading: heading.slice(0, 70), named, n: e - s, marks });
  }
}

const showAgents = skillFilter ? [] : (agentFilter ? [agentFilter] : Object.keys(agents).sort());
if (agentFilter && !agents[agentFilter]) console.log(`NOT FOUND: agent ${agentFilter} is not a file in .opencode/agents/`);
if (skillFilter && !skills[skillFilter]) console.log(`NOT FOUND: skill ${skillFilter} is not a folder in .opencode/skills/`);
console.log(`ROOT: ${root}`);
console.log(`AGENTS: ${Object.keys(agents).length}  SKILLS: ${Object.keys(skills).length}  SKILL_FILES: ${skillFiles.length}  DELEGATION_BLOCKS: ${blocks.length}`);
for (const name of showAgents) {
  if (!records[name]) continue;
  const r = records[name]; const f = r.fm;
  console.log(`AGENT: ${name} frontmatter=${r.status} mode=${unq(f.mode || 'unset')} steps=${unq(f.steps || 'unset')} permissions=${r.permEntries.length}`);
  console.log(`  description: ${unq(f.description) || '(none)'}`);
  const allow = [...new Set(r.permEntries.filter(e => e.effect === 'allow').map(e => e.action))];
  const deny = [...new Set(r.permEntries.filter(e => e.effect === 'deny').map(e => e.action))];
  console.log(`  permissions: allow=${allow.join(',') || 'none'} deny=${deny.join(',') || 'none'}`);
  for (const n of r.notes) console.log(`  NOTE: ${n}`);
}
if (!skillFilter) {
  console.log(`OVERLAP_THRESHOLD: jaccard >= 0.12 over description words in at most ${limit} of ${Object.keys(descWords).length} descriptions`);
  const shown = pairs.filter(p => !agentFilter || p[1] === agentFilter || p[2] === agentFilter);
  for (const [j, a, b, shared] of shown) console.log(`OVERLAP: ${a} ${b} jaccard=${j.toFixed(2)} shared=${shared.join(',')}`);
  if (!shown.length) console.log('OVERLAP: none at or above the threshold');
}
const showBlocks = blocks.filter(b => (!skillFilter || b.sname === skillFilter) && (!agentFilter || b.named.includes(agentFilter)));
for (const b of showBlocks) {
  console.log(`DELEGATION: ${b.sname} ${b.rel}:${b.line} "${b.heading}" agents=${b.named.join(',')} lines=${b.n}`);
  console.log('  markers: ' + Object.entries(b.marks).map(([k, v]) => `${k}=${v}`).join(' '));
}
if (!showBlocks.length && (skillFilter || !agentFilter || agents[agentFilter])) console.log('DELEGATION: no-delegations found in the files read');
