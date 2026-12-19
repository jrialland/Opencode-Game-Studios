import fs from 'node:fs';
import path from 'node:path';
import { Plugin } from '@opencode/plugin';
import { BlockError, shouldRethrow } from './errors.ts';
import { createStudioContext, resolveProjectRoot, NoticeQueue, relPath } from './context.ts';
import { validateCommit } from './validators/commit.ts';
import { validatePush } from './validators/push.ts';
import { checkRead } from './validators/read-guard.ts';
import { checkWrite } from './validators/write-guard.ts';
import { checkRegistry } from './validators/registry-guard.ts';
import { checkAssets } from './validators/assets.ts';
import { checkSkillChange } from './validators/skill-change.ts';
import { buildOrientation } from './validators/orientation.ts';
import { patchTargets } from './validators/patch.ts';
import {
  archiveSession,
  extractArtifactPath,
  logAgentStart,
  logAgentStop,
  logCompaction,
} from './validators/lifecycle.ts';

type AnyEvent = Record<string, any>;

function applyEdit(current: string, input: AnyEvent): string {
  const oldString = String(input.oldString ?? input.old_string ?? '');
  const newString = String(input.newString ?? input.new_string ?? '');
  if (!oldString) return current;
  if (input.replaceAll || input.replace_all) return current.split(oldString).join(newString);
  const idx = current.indexOf(oldString);
  if (idx < 0) return current;
  return current.slice(0, idx) + newString + current.slice(idx + oldString.length);
}

export default Plugin.define({
  id: 'opencode-game-studios',
  async setup(ctx: any) {
    const root = resolveProjectRoot(ctx.location?.directory ?? process.cwd());
    const sctx = createStudioContext(root);
    const notices = new NoticeQueue();
    const initialized = new Set<string>();
    const children = new Map<string, { parentID: string; agent: string }>();

    const logErr = (where: string, err: unknown) => {
      try {
        console.error(`[opencode-game-studios] ${where}:`, err instanceof Error ? err.message : String(err));
      } catch {
        /* ignore */
      }
    };

    try {
      if (ctx.shell?.hook) {
        await ctx.shell.hook('create.before', (event: AnyEvent) => {
          try {
            event.env = event.env ?? {};
            event.env.OGS_ROOT = root;
            const custom = process.env.OPENCODE_GIT_BASH_PATH;
            const pf = process.env.ProgramFiles || 'C:/Program Files';
            const gitBin = custom ? path.dirname(custom) : path.join(pf, 'Git', 'bin');
            if (fs.existsSync(gitBin)) {
              const cur = event.env.PATH ?? process.env.PATH ?? '';
              if (!String(cur).toLowerCase().includes(gitBin.replace(/\\/g, '/').toLowerCase())) {
                event.env.PATH = gitBin + path.delimiter + cur;
              }
            }
          } catch (e) {
            logErr('shell hook', e);
          }
        });
      }
    } catch (e) {
      logErr('shell hook registration', e);
    }

    try {
      await ctx.tool.hook('execute.before', async (event: AnyEvent) => {
        try {
          const tool = String(event.tool ?? '').toLowerCase();
          const input: AnyEvent = event.input ?? {};
          const sessionID = String(event.sessionID ?? event.session ?? '');
          const agent = event.agent ? String(event.agent) : undefined;
          if (tool === 'shell') {
            const cmd = String(input.command ?? input.cmd ?? '');
            if (!cmd) return;
            const c = validateCommit(sctx, cmd);
            const p = validatePush(sctx, cmd);
            for (const w of [...c.warnings, ...p.warnings]) notices.push(sessionID, w);
            if (c.block) throw new BlockError(c.block);
            return;
          }
          if (tool === 'read') {
            const target = String(input.path ?? input.filePath ?? input.file_path ?? '');
            const r = checkRead(sctx, { path: target, offset: input.offset, limit: input.limit });
            for (const w of r.warnings) notices.push(sessionID, w);
            if (r.block) throw new BlockError(r.block);
            return;
          }
          if (tool === 'write' || tool === 'edit' || tool === 'patch') {
            const proposals: { path: string; content: string; existed: boolean }[] = [];
            if (tool === 'write') {
              const p = String(input.path ?? input.filePath ?? input.file_path ?? '');
              proposals.push({ path: p, content: String(input.content ?? ''), existed: sctx.exists(p) });
            } else if (tool === 'edit') {
              const p = String(input.path ?? input.filePath ?? input.file_path ?? '');
              const current = sctx.readFile(p) ?? '';
              proposals.push({ path: p, content: applyEdit(current, input), existed: sctx.exists(p) });
            } else {
              for (const t of patchTargets(String(input.patchText ?? input.patch ?? ''), (p) => sctx.readFile(p))) {
                if (t.deleted) continue;
                proposals.push({ path: t.path, content: t.content, existed: t.existed });
              }
            }
            const blocks: string[] = [];
            for (const prop of proposals) {
              const w = checkWrite(sctx, { ...prop, tool, agent });
              for (const x of w.warnings) notices.push(sessionID, x);
              if (w.block) blocks.push(w.block);
              const rg = checkRegistry(sctx, { path: prop.path, newContent: prop.content });
              for (const x of rg.warnings) notices.push(sessionID, x);
              if (rg.block) blocks.push(rg.block);
            }
            if (blocks.length) throw new BlockError(blocks.join('\n'));
          }
        } catch (e) {
          if (shouldRethrow(e)) throw e;
          logErr('execute.before', e);
        }
      });

      await ctx.tool.hook('execute.after', async (event: AnyEvent) => {
        try {
          if (event.status && event.status !== 'completed') return;
          const tool = String(event.tool ?? '').toLowerCase();
          if (!['write', 'edit', 'patch'].includes(tool)) return;
          const input: AnyEvent = event.input ?? {};
          const sessionID = String(event.sessionID ?? event.session ?? '');
          const targets: { path: string; content: string }[] = [];
          if (tool === 'write') {
            targets.push({ path: String(input.path ?? input.filePath ?? input.file_path ?? ''), content: String(input.content ?? '') });
          } else if (tool === 'edit') {
            const p = String(input.path ?? input.filePath ?? input.file_path ?? '');
            targets.push({ path: p, content: sctx.readFile(p) ?? '' });
          } else {
            for (const t of patchTargets(String(input.patchText ?? input.patch ?? ''), (p) => sctx.readFile(p))) {
              if (t.deleted) continue;
              targets.push({ path: t.path, content: sctx.readFile(t.path) ?? t.content });
            }
          }
          for (const t of targets) {
            const a = checkAssets(sctx, t);
            if (a.block) notices.push(sessionID, a.block);
            for (const w of a.warnings) notices.push(sessionID, w);
            const sc = checkSkillChange(root, t.path);
            for (const w of sc.warnings) notices.push(sessionID, w);
          }
        } catch (e) {
          logErr('execute.after', e);
        }
      });
    } catch (e) {
      logErr('tool hook registration', e);
    }

    try {
      await ctx.session.hook('context', async (event: AnyEvent) => {
        try {
          const sid = String(event.sessionID ?? '');
          if (!sid) return;
          if (children.has(sid)) return;
          if (!initialized.has(sid)) {
            const orientation = buildOrientation(sctx, sid);
            try {
              await ctx.session.instructions.entry.put({ sessionID: sid, key: 'studio-orientation', value: orientation });
              initialized.add(sid);
            } catch {
              event.system?.push({ type: 'text', text: orientation });
            }
          }
          const pending = notices.drain(sid);
          if (pending.length) {
            event.system?.push({ type: 'text', text: 'Studio hook notices:\n' + pending.join('\n') });
          }
        } catch (e) {
          logErr('context hook', e);
        }
      });
    } catch (e) {
      logErr('context hook registration', e);
    }

    const controller = new AbortController();
    try {
      void (async () => {
        try {
          for await (const event of ctx.event.subscribe({ signal: controller.signal })) {
            try {
              const ev = event as AnyEvent;
              const type = String(ev.type ?? '');
              const data: AnyEvent = ev.data ?? {};
              if (type === 'session.created') {
                const sid = String(data.sessionID ?? '');
                if (!sid) continue;
                if (data.parentID) {
                  const parentID = String(data.parentID);
                  const agent = String(data.agent ?? 'unknown');
                  children.set(sid, { parentID, agent });
                  logAgentStart(sctx, parentID, agent);
                }
              } else if (type === 'session.idle') {
                const sid = String(data.sessionID ?? '');
                if (!sid) continue;
                const child = children.get(sid);
                if (child) {
                  children.delete(sid);
                  let artifact: string | null = null;
                  try {
                    const msgs = await ctx.session.context({ sessionID: sid });
                    artifact = extractArtifactPath(Array.isArray(msgs) ? msgs : (msgs?.data ?? []));
                  } catch {
                    artifact = null;
                  }
                  const res = logAgentStop(sctx, child.parentID, child.agent, artifact);
                  for (const w of res.warnings) notices.push(child.parentID, w);
                } else {
                  archiveSession(sctx, sid);
                }
              } else if (type === 'session.compaction.ended') {
                const sid = String(data.sessionID ?? '');
                if (!sid) continue;
                logCompaction(sctx, sid);
                const orientation = buildOrientation(sctx, sid, { afterCompaction: true });
                try {
                  await ctx.session.instructions.entry.put({ sessionID: sid, key: 'studio-orientation', value: orientation });
                } catch {
                  initialized.delete(sid);
                }
              }
            } catch (e) {
              logErr('event handler', e);
            }
          }
        } catch (e) {
          if (!(e instanceof Error && /abort/i.test(e.message))) logErr('event subscription', e);
        }
      })();
    } catch (e) {
      logErr('event subscription start', e);
    }

    return () => controller.abort();
  },
});
