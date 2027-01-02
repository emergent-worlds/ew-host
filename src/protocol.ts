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
import { FolderPath, SlotName, SlotVersion } from './contract.js';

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
 * A module of the Reality that fills one of the page's slots (1.21; command-center #575): what fits and what the person chose
 * is the host's to find, for every pack, so a page mounts what it is told and reads no one's contract.
 */
export const Filler = z
  .object({
    slot: SlotName,
    version: SlotVersion.optional(),
    /** The module, by its reference and as a person reads it. */
    item: z.string(),
    label: z.string(),
    description: z.string().default(''),
    /** The address of its code, whose default export is mounted, and of its folder, for its own files. */
    module: z.string(),
    folder: z.string(),
  })
  .strict();
export type Filler = z.infer<typeof Filler>;
/** The person at a page, as one Reality knows them (1.22). */
export interface Person { id: string; name?: string }

/**
 * The contract version a host of this package serves a folder on, reported in its hello as `folder.contract` (1.10;
 * command-center #797). A host before 1.10 reports none. A page of this package reports the same in its `ready` to a host
 * that speaks 1.12 or later (`ready.contract`), so the host sends it nothing a page before 1.12 does not take.
 */
export const HOST_CONTRACT = '1.23.0';

/**
 * The one thing of the world a tunnel is asked to speak for in a message (1.19; command-center #894), where one tunnel
 * speaks for many in turn, as a pack's `character` does for each person: its id in the Reality, and its name as shown. A
 * host whose person let someone else answer for that one alone hands the message to them; any other host may ignore it.
 */
export const TunnelAbout = z.object({ id: z.string().min(1).max(120), name: z.string().min(1).max(200).optional() }).strict();
export type TunnelAbout = z.infer<typeof TunnelAbout>;

/** The longest status line the App shows wherever a Reality is named (S3 3.1a; the pack matrix's NP2), as the platform keeps it. */
export const STATUS_LINE_MAX = 140;

/**
 * What a tunnel's turn did, carried on the last part of its reply (1.13; command-center #688, stage L): the model it ran on,
 * the units its calls cost (0 where the route reports none, as on an own key), and each change it asked of the engine,
 * applied or refused, with why and the change protocol's rule it carried out.
 */
export const TunnelTurn = z.object({
  model: z.string().max(200),
  units: z.number().nonnegative(),
  changes: z
    .array(
      z.object({
        entity: z.number().int().nullable(),
        kind: z.string().max(200),
        field: z.string().max(200),
        applied: z.boolean(),
        reason: z.string().max(2000),
        rule: z.string().max(200),
      }),
    )
    .max(200),
});
export type TunnelTurn = z.infer<typeof TunnelTurn>;

/**
 * One tunnel a page may talk to, as `tunnel.describe` answers (1.13; command-center #688, stage L): the model job its calls
 * take (the agent's where the platform resolved none for it), the model the person's settings give that job, its route,
 * and the pack tunnel whose reach a Reality's own tunnel runs with.
 */
export const TunnelDescription = z.object({
  name: z.string(),
  job: z.string(),
  model: z.string().nullable(),
  route: z.enum(['plan', 'own_key']).nullable(),
  reach: z.string().optional(),
  /**
   * The tunnel's calls over all time as the platform's ledger groups them (1.14; command-center #817 run 8), where the host
   * can read it: the count, the compute units they drew and the measured units a call takes (decimal strings, as the
   * platform keeps them), and the first and last call. A page states a tunnel's cost from it, and multiplies `unitsPerCall`
   * by the calls a long jump will make to state that jump's cost before it runs.
   */
  ledger: z.object({ calls: z.number().int().nonnegative(), units: z.string().max(40), unitsPerCall: z.string().max(40), firstAt: z.string().max(40), lastAt: z.string().max(40) }).optional(),
});
export type TunnelDescription = z.infer<typeof TunnelDescription>;

/** The most lines one part of a plan holds, and the most characters of a line. */
const PLAN_LINES = 20, PLAN_LINE = 300;
const planLines = z.array(z.string().max(PLAN_LINE)).max(PLAN_LINES);
/**
 * What a proposed change would do, as the terminal's card says it (1.23; command-center #575), each part in plain words and
 * left out where it holds nothing: what it adds, changes and takes away, what it needs, what of the request it cannot do,
 * what it moves ahead in time, what was assumed, and what the Reality also lacks, which the person may ask for next.
 */
export const AgentPlan = z.object({
  adds: planLines.optional(),
  changes: planLines.optional(),
  takes: planLines.optional(),
  needs: planLines.optional(),
  unmet: planLines.optional(),
  moves: planLines.optional(),
  assumed: planLines.optional(),
  missing: planLines.optional(),
});
export type AgentPlan = z.infer<typeof AgentPlan>;

/** The page's plan from what an agent gives, cut to what a page takes; nothing where no part of it holds a line. */
export function agentPlan(x: unknown): AgentPlan | undefined {
  if (!x || typeof x !== 'object') return undefined;
  const out: AgentPlan = {};
  for (const key of Object.keys(AgentPlan.shape) as (keyof AgentPlan)[]) {
    const list = (x as Record<string, unknown>)[key];
    const lines = Array.isArray(list) ? list.filter((l): l is string => typeof l === 'string' && !!l.trim()) : [];
    // Where there is more than a card holds, its last line says how much was left out.
    const cut = lines.length > PLAN_LINES ? [...lines.slice(0, PLAN_LINES - 1), `and ${lines.length - PLAN_LINES + 1} more`] : lines;
    if (cut.length) out[key] = cut.map((l) => (l.length > PLAN_LINE ? `${l.slice(0, PLAN_LINE - 1)}…` : l));
  }
  return Object.keys(out).length ? out : undefined;
}

/**
 * A decision the terminal agent asks with its reply (1.13): the proposal or card it names, its text, kind and answers, and
 * since 1.23 what a proposed change would do (`plan`), which a page before it does not read.
 */
export const AgentDecision = z.object({
  proposal: z.string().max(200),
  text: z.string().max(2000),
  kind: z.string().max(40),
  choices: z.array(z.string().max(80)).max(8),
  plan: AgentPlan.optional(),
});
export type AgentDecision = z.infer<typeof AgentDecision>;

/**
 * A what-if's projection, returned with the terminal agent's reply to a line from play (1.15; command-center #817 run 8,
 * X11): the change asked about, the ticks asked and each run reached, the span every difference holds as of, why the
 * forecast was cut short where it was, and each difference by its label, without and with the change, in how many runs.
 * The preview's rows are the terminal's; a page is given the findings.
 */
export const AgentProjection = z.object({
  intent: z.string().max(2000),
  aheadMinutes: z.number().nonnegative(),
  ticksAsked: z.number().int().nonnegative(),
  tickMinutes: z.number().nonnegative(),
  runs: z.array(z.object({ seed: z.number().int(), ticks: z.number().int().nonnegative() })).max(64),
  reached: z.object({ ticks: z.number().int().nonnegative(), minutes: z.number().nonnegative() }),
  complete: z.boolean(),
  cutShort: z.string().max(2000).optional(),
  differences: z.array(z.object({ label: z.string().max(400), without: z.string().max(400).optional(), with: z.string().max(400).optional(), runs: z.number().int().nonnegative() })).max(200),
});
export type AgentProjection = z.infer<typeof AgentProjection>;

/** The page's projection of a what-if's projection as the agent gives it: the findings only, checked; nothing where it is not one. */
export function agentProjection(x: unknown): AgentProjection | undefined {
  if (!x || typeof x !== 'object') return undefined;
  const { intent, aheadMinutes, ticksAsked, tickMinutes, runs, reached, complete, cutShort, differences } = x as Record<string, unknown>;
  const r = AgentProjection.safeParse({ intent, aheadMinutes, ticksAsked, tickMinutes, runs, reached, complete, ...(cutShort === undefined ? {} : { cutShort }), differences });
  return r.success ? r.data : undefined;
}

/** How a line reaches the terminal agent from play (1.13): in system mode, or as a change the person asks for. */
export const AgentMode = z.enum(['system', 'change']);

/**
 * An answer a person gives a decision from play (1.13), one of the buttons the terminal's card offers: do it, change the
 * plan or never mind for a proposed change, or one of a choice's answers.
 */
export const DecisionChoice = z.string().min(1).max(80);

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
  /** `as` (1.21) names a module that fills a slot of the page: the change is then made in its name and within its rights. */
  z.object({ ...req, type: z.literal('engine.request'), request: EngineRequest, as: z.string().min(1).max(200).optional() }).strict(),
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
   * `about` (1.19) names the one thing of the world the tunnel speaks for in it.
   */
  z.object({ ...req, type: z.literal('tunnel.send'), tunnel: JobName, text: z.string().min(1).max(20_000), typed: z.string().min(1).max(20_000).optional(), about: TunnelAbout.optional() }).strict(),
  z
    .object({ ...req, type: z.literal('image.request'), job: JobName, prompt: z.string().min(1).max(4000), width: z.number().int().min(64).max(4096), height: z.number().int().min(64).max(4096) })
    .strict(),
  /**
   * Opens an App surface over play. `text` (1.13; command-center #688, stage L) is what the terminal agent's input begins
   * with when the surface is `agent`, as when a page asks the agent to change one of its tunnels.
   */
  z.object({ ...req, type: z.literal('app.open'), surface: AppSurface, item: z.string().max(200).optional(), text: z.string().min(1).max(4000).optional() }).strict(),
  /** The tunnels the page may talk to, each with its job, model and route (1.13; command-center #688, stage L). */
  z.object({ ...req, type: z.literal('tunnel.describe') }).strict(),
  /** Who the person at this page is, to this Reality alone (1.22; command-center #575). */
  z.object({ ...req, type: z.literal('person.who') }).strict(),
  /** The modules that fill the page's slots, each slot's in the person's order (1.21; command-center #575). */
  z.object({ ...req, type: z.literal('modules.fillers') }).strict(),
  /** What the person chose for one slot: these modules, in this order, and none of the others (1.21). */
  z.object({ ...req, type: z.literal('modules.choose'), slot: SlotName, items: z.array(z.string().min(1).max(200)).max(50) }).strict(),
  /**
   * Undoes the page's own last change to the engine (1.14; command-center #817 run 8): what its last `engine.request` changed,
   * with what the named systems did in answer to it (a paint request is carried out by a structure's paint system), keeping
   * everyone else's changes. Needs the grant to change the engine. The host answers whether there was a change to undo.
   */
  z.object({ ...req, type: z.literal('engine.undo'), systems: z.array(z.string().min(1).max(200)).max(32).optional() }).strict(),
  /**
   * A line to the terminal agent from play (1.13; command-center #688, stage N), in system mode or as a change the person asks
   * for, in the same chat as the terminal: its reply streams as `agent.output`, and the host answers with the whole reply and
   * any decision it asks.
   */
  z.object({ ...req, type: z.literal('agent.send'), text: z.string().min(1).max(20_000), mode: AgentMode }).strict(),
  /**
   * The person's answer to a decision the terminal agent asked (1.13; command-center #688, stage N), by the proposal or card it
   * names: do it, change the plan with notes, or never mind, or one of a choice's answers. The host answers with the agent's reply; a decision already
   * answered, or one whose proposal is gone, is refused as stale.
   */
  z.object({ ...req, type: z.literal('decision.answer'), proposal: z.string().min(1).max(200), choice: DecisionChoice, note: z.string().max(4000).optional() }).strict(),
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
     * `turns` (1.20; command-center #575) is `host` where whatever runs the world wakes its tunnels by its `ew:wake` rows,
     * with the page open or closed, so the page keeps no timer of its own for them.
     */
    folder: z.object({ name: z.string(), version: z.string(), kind: z.string(), contract: z.string().optional(), turns: z.literal('host').optional() }),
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
  /** A tunnel's reply as it streams; its last part (`done`) carries the turn (1.13), sent only to a page that reported 1.13. */
  z.object({ ...base, type: z.literal('tunnel.output'), tunnel: JobName, text: z.string(), done: z.boolean(), turn: TunnelTurn.optional() }).strict(),
  /**
   * The terminal agent's reply to a line from play as it streams (1.13; command-center #688, stage N); the last part (`done`)
   * carries any decision it asks. Sent only to a page that reported 1.13.
   */
  z.object({ ...base, type: z.literal('agent.output'), text: z.string(), done: z.boolean(), decision: AgentDecision.optional() }).strict(),
  z.object({ ...base, type: z.literal('quit') }).strict(),
  /**
   * A part of an answer that is text, as it is written (1.21; command-center #575): a call that stands in the Reality
   * (`ew:asking`) is being answered. The last has `done`; the answer itself is then in the Reality, where the page reads it.
   * Sent only to a page that reported 1.21.
   */
  z.object({ ...base, type: z.literal('call.said'), asking: z.number().int().nonnegative(), part: z.string(), text: z.string(), done: z.boolean() }).strict(),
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
