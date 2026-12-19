import path from 'node:path';
import type { GuardResult, StudioContext } from '../context.ts';
import { commandSegments, parseGitSegment, tokenize } from './shell-parse.ts';
import { readYamlValue, stripBom } from './util.ts';

export { commandSegments };

const ALL_SECTIONS = [
  'Overview',
  'Player Fantasy',
  'Detailed Rules',
  'Formulas',
  'Edge Cases',
  'Dependencies',
  'Tuning Knobs',
  'Acceptance Criteria',
];
const STANDARD_SECTIONS = ['Overview', 'Detailed Rules', 'Edge Cases', 'Dependencies', 'Acceptance Criteria'];

function sameDir(a: string, b: string): boolean {
  const na = path.resolve(a).replace(/\\/g, '/').replace(/\/$/, '').toLowerCase();
  const nb = path.resolve(b).replace(/\\/g, '/').replace(/\/$/, '').toLowerCase();
  return na === nb;
}

function stagedFiles(ctx: StudioContext): string[] {
  const r = ctx.git(['diff', '--cached', '--name-only', '--diff-filter=ACMR']);
  if (r.code !== 0) return [];
  return r.stdout.split(/\r?\n/).map(s => s.trim().replace(/\\/g, '/')).filter(Boolean);
}

function stagedContent(ctx: StudioContext, rel: string): string | null {
  const r = ctx.git(['show', `:${rel}`]);
  if (r.code !== 0) return null;
  return r.stdout;
}

function isDataJson(rel: string): boolean {
  return /(^|\/)(data|Data)\//.test(rel) && /\.json$/i.test(rel);
}

function hasHeading(content: string, name: string): boolean {
  const names = name === 'Detailed Rules' ? ['Detailed Rules', 'Detailed Design'] : [name];
  return names.some(n => new RegExp(`^(#{1,4})\\s*(?:\\d+[.)]?\\s*)?${n}\\b`, 'im').test(content));
}

function workflow(ctx: StudioContext): string {
  const wf = readYamlValue(ctx, 'modes.workflow');
  if (wf === 'minimal' || wf === 'standard' || wf === 'full') return wf;
  const rigor = readYamlValue(ctx, 'modes.rigor');
  if (rigor === 'full') return 'full';
  if (rigor === 'standard') return 'standard';
  return 'minimal';
}

function resolveCodeRoot(ctx: StudioContext, staged: string[]): string | null {
  const configured = readYamlValue(ctx, 'engine.code_root');
  if (configured && configured !== '-') return configured.replace(/^\.\//, '').replace(/\/$/, '');
  const engine = readYamlValue(ctx, 'engine.name');
  if (engine) {
    const e = engine.toLowerCase();
    if (e === 'unity') return 'Assets';
    if (e === 'unreal') return 'Source';
    if (e === 'web' || e === 'godot') return 'src';
  }
  if (staged.some(f => f.startsWith('src/'))) return 'src';
  return null;
}

export function validateCommit(ctx: StudioContext, command: string): GuardResult {
  const segments = commandSegments(command);
  let cwd = ctx.root;
  let hit = false;
  for (const seg of segments) {
    const toks = tokenize(seg);
    if (toks[0] === 'cd' && toks.length >= 2) {
      cwd = path.resolve(cwd, toks[1]);
      continue;
    }
    const git = parseGitSegment(seg);
    if (!git || git.sub !== 'commit') continue;
    const effective = git.dir ? path.resolve(cwd, git.dir) : cwd;
    if (!sameDir(effective, ctx.root)) continue;
    hit = true;
    break;
  }
  if (!hit) return { warnings: [] };

  const staged = stagedFiles(ctx);
  const blocks: string[] = [];
  const warnings: string[] = [];

  for (const rel of staged.filter(isDataJson)) {
    const content = stagedContent(ctx, rel);
    if (content === null) continue;
    try {
      JSON.parse(stripBom(content));
    } catch {
      blocks.push(`BLOCKED: ${rel} is not valid JSON`);
    }
  }

  const wf = workflow(ctx);
  const required = wf === 'full' ? ALL_SECTIONS : wf === 'standard' ? STANDARD_SECTIONS : [];
  if (required.length) {
    for (const rel of staged.filter(f => /^design\/gdd\/.*\.md$/i.test(f))) {
      const content = stagedContent(ctx, rel) ?? '';
      const missing = required.filter(name => !hasHeading(content, name));
      if (missing.length) {
        warnings.push(`GDD: ${rel} is missing required section(s) for ${wf} workflow: ${missing.join(', ')}`);
      }
    }
  }

  const codeRoot = resolveCodeRoot(ctx, staged);
  if (codeRoot) {
    const rootPrefix = codeRoot + '/';
    const codeExt = /\.(gd|cs|cpp|cc|hpp|h|c|py|js|ts|rs|java|kt|lua)$/i;
    const inRoot = staged.filter(f => f === codeRoot || f.startsWith(rootPrefix));
    for (const rel of inRoot.filter(f => codeExt.test(f))) {
      const content = stagedContent(ctx, rel) ?? '';
      const hardcoded = /(damage|health|speed|rate|chance|cost|duration)\s*[:=]\s*[0-9]+/;
      if (hardcoded.test(content)) {
        warnings.push(`CODE: ${rel} may contain hardcoded gameplay values. Use data files.`);
      }
    }
    for (const rel of inRoot) {
      const content = stagedContent(ctx, rel) ?? '';
      if (/(TODO|FIXME|HACK)[^(]/.test(content)) {
        warnings.push(`STYLE: ${rel} has TODO/FIXME without owner tag. Use TODO(name) format.`);
      }
    }
  }

  const result: GuardResult = { warnings };
  if (blocks.length) result.block = blocks.join('\n');
  return result;
}
