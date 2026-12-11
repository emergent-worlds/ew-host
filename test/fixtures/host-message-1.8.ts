/**
 * What a page built on contract 1.8 (bf09208) accepts from its host, frozen: the host's messages as that page's
 * `connectHost` parses them, strictly. A later minor version must send such a page nothing outside it.
 */
import { z } from 'zod';

const base = { ew: z.literal(2) };
const Value = z.object({ t: z.string(), v: z.unknown().optional() }).passthrough();
const JobName = z.string().regex(/^[a-z][a-z0-9_.-]{0,63}$/);
const KindName = z.union([z.literal('*'), z.string().regex(/^[a-z][a-z0-9_-]*:[a-z0-9_.-]+$/)]);
const Grant = z
  .object({ action: z.enum(['read', 'write', 'spawn', 'despawn']), kind: KindName, field: z.string().min(1).max(100).default('*'), entity: z.number().int().nonnegative().optional() })
  .strict();
const Display = z.object({
  theme: z.enum(['light', 'dark']),
  textSize: z.enum(['small', 'default', 'large', 'larger']),
  contrast: z.enum(['default', 'high']),
  motion: z.enum(['full', 'reduced']),
  language: z.string().default('en'),
});
const FrameInsets = z.object({
  agent: z.object({ width: z.number().nonnegative(), height: z.number().nonnegative() }),
  menu: z.object({ width: z.number().nonnegative(), height: z.number().nonnegative() }),
});
const Hello = z
  .object({
    ...base,
    type: z.literal('hello'),
    reality: z.object({ name: z.string(), version: z.string() }),
    folder: z.object({ name: z.string(), version: z.string(), kind: z.string() }),
    display: Display,
    frame: FrameInsets,
    grants: z.array(Grant),
    tunnels: z.array(JobName),
    players: z.number().int().min(1).max(10),
  })
  .strict();

export const HostMessage18 = z.discriminatedUnion('type', [
  Hello,
  z.object({ ...base, type: z.literal('display'), display: Display }).strict(),
  z.object({ ...base, type: z.literal('frame'), frame: FrameInsets }).strict(),
  z.object({ ...base, type: z.literal('engine.rows'), sub: z.string(), columns: z.array(z.string()), added: z.array(z.array(Value)), removed: z.array(z.array(Value)) }).strict(),
  z.object({ ...base, type: z.literal('engine.tick'), tick: z.number().int(), now: z.number() }).strict(),
  z.object({ ...base, type: z.literal('tunnel.output'), tunnel: JobName, text: z.string(), done: z.boolean() }).strict(),
  z.object({ ...base, type: z.literal('quit') }).strict(),
  z
    .object({
      ...base,
      type: z.literal('reply'),
      reply_to: z.number().int(),
      ok: z.boolean(),
      result: z.unknown().optional(),
      error: z.string().optional(),
      code: z.string().optional(),
      detail: z.record(z.unknown()).optional(),
    })
    .strict(),
]);

/** The message types a page on 1.8 could send. */
export const FOLDER_TYPES_18 = [
  'ready', 'engine.query', 'engine.entity', 'engine.describe', 'engine.request', 'engine.forecast', 'engine.history', 'engine.subscribe', 'engine.unsubscribe',
  'file.read', 'file.write', 'file.list', 'prefs.get', 'prefs.set', 'copy.request', 'tunnel.send', 'image.request', 'app.open', 'file.pick', 'file.export', 'reply',
] as const;
