import fs from 'node:fs';
import path from 'node:path';
import type { StudioContext } from '../context.ts';
import { readYamlValue } from './util.ts';

export function buildOrientation(
  ctx: StudioContext,
  sessionID: string,
  opts: { afterCompaction?: boolean } = {},
): string {
  const out: string[] = ['=== OpenCode Game Studios - Session Context ==='];
  const branch = ctx.git(['rev-parse', '--abbrev-ref', 'HEAD']);
  if (branch.code === 0 && branch.stdout.trim()) {
    out.push(`Branch: ${branch.stdout.trim()}`);
    const log = ctx.git(['log', '--oneline', '-5']);
    if (log.code === 0 && log.stdout.trim()) {
      out.push('', 'Recent commits:');
      for (const l of log.stdout.trim().split(/\r?\n/)) out.push(`  ${l}`);
    }
  }

  let reviewMode = '';
  const rm = ctx.run('.opencode/scripts/yaml-helper.sh', ['resolve_setting', 'modes.review_mode']);
  if (rm.code === 0 && rm.stdout.trim()) {
    reviewMode = rm.stdout.trim().split(/\r?\n/)[0].split('\t')[0].trim();
  }
  if (!reviewMode) {
    const legacy = ctx.readFile('production/review-mode.txt');
    if (legacy) reviewMode = legacy.trim().split(/\r?\n/)[0].trim();
  }
  out.push('', `Review mode: ${reviewMode || 'solo'}`);

  const stageYaml = readYamlValue(ctx, 'project.stage');
  const stageTxtFile = ctx.readFile('production/stage.txt');
  const stageTxt = stageTxtFile ? stageTxtFile.trim().split(/\r?\n/)[0].trim() : '';
  if (stageYaml && stageTxt && stageYaml !== stageTxt) {
    out.push('', `[!] Stage sources disagree: project.yaml project.stage: ${stageYaml} (authoritative) vs production/stage.txt: ${stageTxt}. Only /gate-check changes a stage.`);
  }

  const activePath = path.join(ctx.root, 'production', 'session-state', 'active.md');
  const sessionStateOn = readYamlValue(ctx, 'features.session_state') !== 'off';
  if (sessionStateOn && fs.existsSync(activePath)) {
    let active = '';
    try {
      active = fs.readFileSync(activePath, 'utf8');
    } catch {
      active = '';
    }
    if (active.trim()) {
      out.push('', opts.afterCompaction ? 'Active session state (restored after compaction):' : 'Active session state (production/session-state/active.md):');
      out.push(active.length > 2500 ? active.slice(0, 2500) + '\n... [truncated preview]' : active.trimEnd());
    }
  }

  const hasPrototypes = fs.existsSync(path.join(ctx.root, 'prototypes'));
  const hasBrief = ctx.exists('design/game-brief.md');
  const hasGdd = fs.existsSync(path.join(ctx.root, 'design', 'gdd'));
  if (hasPrototypes && !hasBrief) {
    out.push('', 'Missing: design/game-brief.md (run /prototype to write the brief, or /reverse-document to capture existing work).');
  } else if (!hasPrototypes && !hasBrief && !hasGdd) {
    out.push('', 'Fresh project: run /start to choose a route, or /prototype <idea> to make a game.');
  }
  if (opts.afterCompaction) out.push('', `(Orientation refreshed for session ${sessionID} after compaction.)`);
  return out.join('\n');
}
