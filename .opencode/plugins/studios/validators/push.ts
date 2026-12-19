import type { GuardResult, StudioContext } from '../context.ts';
import { commandSegments, parseGitSegment, tokenize } from './shell-parse.ts';
import { readYamlValue } from './util.ts';

export { commandSegments };

function isProtected(branch: string): boolean {
  return branch === 'main' || branch === 'master' || branch.startsWith('release/');
}

export function validatePush(ctx: StudioContext, command: string): GuardResult {
  const warnings: string[] = [];
  const segments = commandSegments(command);
  let cwd = ctx.root;
  for (const seg of segments) {
    const toks = tokenize(seg);
    if (toks[0] === 'cd' && toks.length >= 2) {
      cwd = cwd; // cwd tracking not needed for non-repo push branch checks
      continue;
    }
    const git = parseGitSegment(seg);
    if (git && git.sub === 'push') {
      const positional: string[] = [];
      for (let i = 0; i < git.args.length; i++) {
        const a = git.args[i];
        if (a.startsWith('-')) {
          if ((a === '-o' || a === '--repo' || a === '--receive-pack' || a === '--exec') && i + 1 < git.args.length) i++;
          continue;
        }
        positional.push(a);
      }
      const refspecs = positional.slice(1);
      const targets: string[] = [];
      for (const ref of refspecs) {
        let r = ref.replace(/^\+/, '');
        const colon = r.lastIndexOf(':');
        if (colon >= 0) r = r.slice(colon + 1);
        if (r) targets.push(r);
      }
      if (!targets.length) {
        const cur = ctx.git(['rev-parse', '--abbrev-ref', 'HEAD']);
        if (cur.code === 0) {
          const b = cur.stdout.trim();
          if (b && b !== 'HEAD') targets.push(b);
        }
      }
      for (const t of targets) {
        if (isProtected(t)) {
          warnings.push(
            `PUSH: git push targets protected branch '${t}'. Confirm with the user before pushing to main, master or release/*.`,
          );
        }
      }
    }
  }

  const res = ctx.run('.opencode/scripts/write-guard.sh', ['git'], segments.join('\n'));
  if (res.code === 0) {
    for (const line of res.stdout.split(/\r?\n/)) {
      if (!line.startsWith('GIT_ACTION\t')) continue;
      const [, action, ...rest] = line.split('\t');
      const seg = rest.join('\t');
      warnings.push(`RELEASE: \`${seg}\` is a ${action} step and asks first. Confirm with the user before running it.`);
    }
  }
  return { warnings };
}
