/**
 * The message vocabulary between a folder's page and its host, contract 1.0 (the files and host
 * contract page, Section 6).
 *
 * Under the settled layers a pack is its structures, its screens and its tunnels; the engine
 * holds the state, runs with no screen, saves and previews (Section 6, "What the engine now does
 * for every folder"). So 1.0 has no core worker and no save reasons: a page reads and requests
 * through the engine messages, which the host answers under the folder's own requester; it
 * talks to its tunnels, keeps its own files, and asks for copies. Every message is a JSON object
 * with `ew: 2` and a `type`; a request carries an `id`, and its answer is a `reply` with
 * `reply_to`.
 */
import { z } from 'zod';
import { Grant, JobName } from './manifest.js';
import { EngineRequest, ForecastAsk, Value } from './engine.js';
import { FolderPath } from './contract.js';

export const PROTOCOL_VERSION = 2 as const;
const base = { ew: z.literal(PROTOCOL_VERSION) };
const req = { ...base, id: z.number().int().nonnegative() };

/** The display settings the account carries into every Reality (S2 2.14). */
export const Display = z.object({
  theme: z.enum(['light', 'dark']),
  textSize: z.enum(['small', 'default', 'large', 'larger']),
  contrast: z.enum(['default', 'high']),
  motion: z.enum(['full', 'reduced']),
  language: z.string().default('en'),
});
export type Display = z.infer<typeof Display>;

/**
 * The frame's fixed parts over the play area (D7; H13): the terminal agent's dropdown at the
 * top left and the menu at the top right. The page keeps both rectangles clear.
 */
export const FrameInsets = z.object({
  agent: z.object({ width: z.number().nonnegative(), height: z.number().nonnegative() }),
  menu: z.object({ width: z.number().nonnegative(), height: z.number().nonnegative() }),
});
export type FrameInsets = z.infer<typeof FrameInsets>;

/** The App surfaces a page may open. */
export const AppSurface = z.enum(['agent', 'menu', 'library', 'settings', 'pleroma', 'copies']);

/** A copy of the Reality in a folder of the person's library (Section 4; H12). */
export const CopyRecord = z
  .object({
    id: z.string(),
    name: z.string(),
    folder: z.string(),
    made: z.string(),
    tick: z.number().int(),
    by: z.string(),
    automatic: z.boolean(),
  })
  .passthrough();
export type CopyRecord = z.infer<typeof CopyRecord>;

/** The longest name a save may have, as the platform keeps it with the saved version. */
export const SAVE_NAME_MAX = 80;

/**
 * The contract version a host of this package serves a folder on, reported in its hello as `folder.contract` (1.10;
 * command-center #797). A host before 1.10 reports none. A page of this package reports the same in its `ready` to a host
 * that speaks 1.12 or later (`ready.contract`), so the host sends it nothing a page before 1.12 does not take.
 */
export const HOST_CONTRACT = '1.12.0';

/** The longest status line the App shows wherever a Reality is named (S3 3.1a; the pack matrix's NP2), as the platform keeps it. */
export const STATUS_LINE_MAX = 140;

/** A meter's name, as contract 0.3 named S13's counts (MR13.1). */
export const MeterName = z.string().regex(/^[a-z][a-z0-9_.]{0,63}$/);

/* ---------- From the folder ---------- */

export const FolderMessage = z.discriminatedUnion('type', [
  /**
   * The page is ready. `contract` (1.12) is the contract version the page was built on, sent only to a host whose hello
   * reports 1.12 or later, which a host before 1.12 would refuse as malformed.
   */
  z.object({ ...base, type: z.literal('ready'), contract: z.string().max(20).optional() }).strict(),
  z.object({ ...req, type: z.literal('engine.query'), query: z.string().min(1).max(20_000) }).strict(),
  z.object({ ...req, type: z.literal('engine.entity'), entity: z.number().int().nonnegative() }).strict(),
  z.object({ ...req, type: z.literal('engine.describe') }).strict(),
  z.object({ ...req, type: z.literal('engine.request'), request: EngineRequest }).strict(),
  z.object({ ...req, type: z.literal('engine.forecast'), forecast: ForecastAsk }).strict(),
  z.object({ ...req, type: z.literal('engine.history'), entity: z.number().int().nonnegative(), kind: z.string().min(1), field: z.string().min(1) }).strict(),
  z.object({ ...req, type: z.literal('engine.subscribe'), sub: z.string().min(1).max(100), query: z.string().min(1).max(20_000) }).strict(),
  z.object({ ...base, type: z.literal('engine.unsubscribe'), sub: z.string().min(1).max(100) }).strict(),
  z.object({ ...req, type: z.literal('file.read'), path: FolderPath }).strict(),
  z.object({ ...req, type: z.literal('file.write'), path: FolderPath, data: z.string() }).strict(),
  z.object({ ...req, type: z.literal('file.list'), prefix: z.string().max(512) }).strict(),
  z.object({ ...req, type: z.literal('prefs.get') }).strict(),
  z.object({ ...req, type: z.literal('prefs.set'), prefs: z.record(z.unknown()) }).strict(),
  /**
   * Asks for a credited copy of the Reality, opened for the person. `version` (1.11; command-center #688, stage H) names a
   * saved version of it to copy, such as the save a page named where a scene folded or an ending was reached; without it
   * the copy is of the Reality as it stands.
   */
  z.object({ ...req, type: z.literal('copy.request'), name: z.string().min(1).max(200).optional(), folder: z.string().min(1).max(200).optional(), version: z.string().min(1).max(200).optional() }).strict(),
  /**
   * A message to a tunnel. `typed` (1.10; command-center #797) is the literal line the person typed, contained in `text`,
   * which the host checks as the person's own words before any tunnel receives it; a page's own note carries none.
   */
  z.object({ ...req, type: z.literal('tunnel.send'), tunnel: JobName, text: z.string().min(1).max(20_000), typed: z.string().min(1).max(20_000).optional() }).strict(),
  z
    .object({ ...req, type: z.literal('image.request'), job: JobName, prompt: z.string().min(1).max(4000), width: z.number().int().min(64).max(4096), height: z.number().int().min(64).max(4096) })
    .strict(),
  z.object({ ...req, type: z.literal('app.open'), surface: AppSurface, item: z.string().max(200).optional() }).strict(),
  z.object({ ...req, type: z.literal('file.pick'), accept: z.array(z.string().max(100)).max(20).default([]) }).strict(),
  /** A file the page offers the person to save where they choose: its name and its bytes in base64. */
  z.object({ ...req, type: z.literal('file.export'), name: z.string().min(1).max(200), data: z.string() }).strict(),
  /**
   * Asks the host to save the Reality now under a name the person sees among its saves (1.9; command-center #688, stage G).
   * The host answers with the saved version, `{ version }`.
   */
  z.object({ ...req, type: z.literal('save.request'), name: z.string().min(1).max(SAVE_NAME_MAX) }).strict(),
  /**
   * The Reality's status line, as the App shows it wherever the Reality is named (its home card, the opening, the menu, the
   * terminal and each save), with the day it reached (1.12; command-center #688, stage K): "day 21, morning, the Quay", at
   * most 140 characters. The host answers `{ set: true }`.
   */
  z.object({ ...req, type: z.literal('status.set'), line: z.string().max(STATUS_LINE_MAX), day: z.number().int().nonnegative().optional() }).strict(),
  /**
   * Stops the reply of one of the folder's tunnels in flight (1.12; command-center #688, stage K): the host abandons the run,
   * the message that asked for it fails as stopped, and the tunnel's turn, where the Reality keeps turns, is marked stopped.
   * The host answers `{ stopped }`, false when nothing was in flight.
   */
  z.object({ ...req, type: z.literal('tunnel.stop'), tunnel: JobName }).strict(),
  /**
   * Counts of play for the meter, with no text (1.10; command-center #797, MR13.2): the shape contract 0.3's `meter` has,
   * deltas since the page's last report or a cumulative snapshot. It has no reply; a host that keeps no meter ignores it.
   */
  z.object({ ...base, type: z.literal('meter'), counts: z.record(MeterName, z.number().int().nonnegative()) }).strict(),
  z.object({ ...base, type: z.literal('reply'), reply_to: z.number().int(), ok: z.boolean(), result: z.unknown().optional(), error: z.string().optional() }).strict(),
]);
export type FolderMessage = z.infer<typeof FolderMessage>;
export type FolderType = FolderMessage['type'];

/* ---------- From the host ---------- */

export const Hello = z
  .object({
    ...base,
    type: z.literal('hello'),
    reality: z.object({ name: z.string(), version: z.string() }),
    /**
     * The folder hosted. `contract` (1.10) is the host contract version the host serves it on; a host before 1.10 sends
     * none. It sits in `folder`, whose unknown keys a page before 1.10 drops, because the hello itself is strict there.
     */
    folder: z.object({ name: z.string(), version: z.string(), kind: z.string(), contract: z.string().optional() }),
    display: Display,
    frame: FrameInsets,
    /** The grants the folder's requester holds, as the person allowed them. */
    grants: z.array(Grant),
    /** The tunnels it may talk to. */
    tunnels: z.array(JobName),
    players: z.number().int().min(1).max(10),
  })
  .strict();
export type Hello = z.infer<typeof Hello>;

/** Whether a contract version (`major.minor[.patch]`) is at least another; false for none. */
export function speaks(has: string | undefined, version: string): boolean {
  const parts = (v: string | undefined) => (v ?? '').split('.').slice(0, 2).map((n) => Number.parseInt(n, 10));
  const [hasMajor, hasMinor] = parts(has);
  const [wantMajor = 0, wantMinor = 0] = parts(version);
  if (hasMajor === undefined || hasMinor === undefined || Number.isNaN(hasMajor) || Number.isNaN(hasMinor)) return false;
  return hasMajor > wantMajor || (hasMajor === wantMajor && hasMinor >= wantMinor);
}

/** Whether the host serves the folder on at least the given contract version (`major.minor`), as its hello reports. */
export function hostSpeaks(hello: Pick<Hello, 'folder'>, version: string): boolean {
  return speaks(hello.folder.contract, version);
}

export const HostMessage = z.discriminatedUnion('type', [
  Hello,
  z.object({ ...base, type: z.literal('display'), display: Display }).strict(),
  z.object({ ...base, type: z.literal('frame'), frame: FrameInsets }).strict(),
  z.object({ ...base, type: z.literal('engine.rows'), sub: z.string(), columns: z.array(z.string()), added: z.array(z.array(Value)), removed: z.array(z.array(Value)) }).strict(),
  z.object({ ...base, type: z.literal('engine.tick'), tick: z.number().int(), now: z.number() }).strict(),
  z.object({ ...base, type: z.literal('tunnel.output'), tunnel: JobName, text: z.string(), done: z.boolean() }).strict(),
  z.object({ ...base, type: z.literal('quit') }).strict(),
  /**
   * The page's preferences changed outside the page (1.12; command-center #688, stage K), as when the terminal agent moves a
   * panel for the person: the page takes `prefs` at once. Sent only to a page whose `ready` reported 1.12 or later.
   */
  z.object({ ...base, type: z.literal('prefs.changed'), prefs: z.record(z.unknown()) }).strict(),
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
export type HostMessage = z.infer<typeof HostMessage>;
