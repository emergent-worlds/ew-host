/**
 * A pack page's tunnels as its host runs them (host contract 1.0, 1.8, 1.10, 1.12 to 1.14; command-center #688; moved from
 * the App's `src/frame/engine2-tunnel.ts` under command-center #894, #817 step 4 item 6b, so the App and the MCP server run
 * a page's tunnels by one path). The host answers the page's `tell` by running the tunnel its folder declares (the
 * contract's `tunnels`, named under the manifest's `asks.models.tunnels`), with the folder's words for it
 * (`tunnels/<name>.md`), on the model the person's settings give the tunnel's job, and on the engine under the tunnel's
 * own requester. A tunnel's memory is its newest turns, read from the Reality before each line where the Reality keeps
 * them (`ew:participant` 1.3), else kept here while the Reality is open. A tunnel of the Reality's own runs with the reach
 * of one of the folder's tunnels and never shadows one.
 *
 * Before any tunnel has a line the person typed (1.10, `typed`), the host checks it with the person-text check: a block,
 * or a check that cannot be made, refuses the line. A reply in flight can be stopped (1.12), and `describe` gives each
 * tunnel's job, model and route (1.13), with its calls from the platform's ledger where the host reads them (1.14).
 *
 * The run itself, the model port and the engine are the host's to give (`TunnelRunner`): this package depends on no agent,
 * so the agent's `tellTunnel`, `tunnelMemoryOf` and the engine's command shaping come in through the runner.
 */
import type { TunnelAbout, TunnelDescription, TunnelTurn } from '../protocol.js';
import type { HostHandlers } from '../host.js';

/** A tunnel as a folder's contract declares it. */
export interface TunnelDecl { name: string; description: string; grants?: unknown[]; memory?: boolean }

/** The verdict of the person-text check on one line (the platform's `PersonTextResult`). */
export interface PersonTextCheckResult { verdict: 'allow' | 'block' | string; categories: string[]; notices: string[] }

/** How a typed line may be refused before any tunnel has it. */
export type TypedRefusal = 'blocked' | 'unavailable' | 'cancelled' | 'compute_used_up';

/** A refusal of a typed line, where the host gives no error of its own (`TunnelHostDeps.refusal`). */
export class TypedLineRefused extends Error {
  constructor(readonly code: TypedRefusal, message?: string) {
    super(message ?? (code === 'blocked' ? 'The safety check withheld this message.' : code === 'cancelled' ? 'The message was cancelled before it was sent.' : code === 'compute_used_up' ? 'This month’s compute is used up.' : 'The safety check is unavailable. Your message was not sent.'));
    this.name = 'TypedLineRefused';
  }
}

/**
 * A tunnel of the Reality's own (critique 22; command-center #688, audit #793 theme 1): declared in its `page/tunnels.json`
 * with its words in `page/tunnels/<name>.md`, it runs with the reach of one of the pack's tunnels (`reach`), on the
 * engine under that tunnel's requester, so it changes only what that tunnel may.
 */
export interface OwnTunnel { name: string; description: string; reach: string; instructions?: string; answers?: boolean; /** The words the person named it by, "Okafor's resistance" (pack 2.41). */ label?: string }
const OWN_NAME = /^[a-z][a-z0-9-]{0,31}$/;

/** The Reality's own tunnels from its `page/tunnels.json`, each well formed; nothing when it has none. */
export function ownTunnels(text: string | null | undefined): OwnTunnel[] {
  if (!text) return [];
  let list: unknown;
  try { list = JSON.parse(text); } catch { return []; }
  return (Array.isArray(list) ? list : (list as { tunnels?: unknown })?.tunnels as unknown[] ?? [])
    .filter((t): t is OwnTunnel => !!t && typeof t === 'object' && OWN_NAME.test(String((t as OwnTunnel).name)) && typeof (t as OwnTunnel).reach === 'string')
    .map((t) => ({ name: t.name, description: String(t.description ?? ''), reach: t.reach, ...(typeof t.instructions === 'string' ? { instructions: t.instructions } : {}), ...(t.answers === true ? { answers: true } : {}), ...(typeof t.label === 'string' && t.label.trim() ? { label: t.label.trim().slice(0, 60) } : {}) }));
}

/** A tunnel of the Reality's own in words: its label, else its kept name read as words ("voss-s-whip" is "voss's whip"). */
export const ownTunnelWords = (t: Pick<OwnTunnel, 'name' | 'label'>): string => t.label ?? t.name.replace(/-s-/g, "'s ").replace(/-/g, ' ');

/** One job's calls over all time, as the platform's ledger groups them (`byJob` of `GET /v1/realities/{id}/calls`). */
export interface JobLedgerRow { job: string; tunnel: string | null; calls: number; units: string; unitsPerCall: string; firstAt: string; lastAt: string }

/**
 * Each tunnel's description with its calls from the platform's ledger (host contract 1.14; #817 run 8): a pack's tunnel by
 * its own name, a Reality's own by its name too, since the platform records a tunnel's calls under `tunnel.<name>`.
 */
export function withLedger(described: TunnelDescription[], byJob: readonly JobLedgerRow[] | undefined): TunnelDescription[] {
  if (!byJob?.length) return described;
  return described.map((t) => {
    const row = byJob.find((j) => j.tunnel === t.name || j.job === `tunnel.${t.name}`);
    return row ? { ...t, ledger: { calls: row.calls, units: row.units, unitsPerCall: row.unitsPerCall, firstAt: row.firstAt, lastAt: row.lastAt } } : t;
  });
}

/** The engine as this module reads it: a query whose rows hold the engine's typed values. */
export interface QueryEngine { query(q: string): Promise<{ rows?: readonly (readonly unknown[])[] } | null | undefined> }

/** How often a tunnel acts on its own, as the Reality keeps it (`ew:cadence`): minutes of the Reality's time, and whether it is on. */
export interface TunnelCadence { tunnel: string; every: number; on: boolean; /** At most once in so many seconds of the person's time (C-17). */ seconds?: number }

/** The cadences the Reality keeps (#817 run 8 round 2, About's triggers); empty where it keeps none or cannot be read. */
export async function cadencesOf(engine: QueryEngine | undefined): Promise<TunnelCadence[]> {
  if (!engine) return [];
  const v = (x: unknown) => (x as { v?: unknown } | undefined)?.v;
  const withSeconds = await engine.query('ew:cadence(C, tunnel: T, every: E, on: O, seconds: S)').catch(() => null);
  if (withSeconds?.rows?.length) return withSeconds.rows.map((row) => ({ tunnel: String(v(row[1]) ?? ''), every: Number(v(row[2]) ?? 0) || 0, on: v(row[3]) !== false, ...(Number(v(row[4])) > 0 ? { seconds: Number(v(row[4])) } : {}) })).filter((c) => c.tunnel);
  const r = await engine.query('ew:cadence(C, tunnel: T, every: E, on: O)').catch(() => null);
  return (r?.rows ?? []).map((row) => ({ tunnel: String(v(row[1]) ?? ''), every: Number(v(row[2]) ?? 0) || 0, on: v(row[3]) !== false })).filter((c) => c.tunnel);
}

/**
 * Each tunnel's calls and units as the turns the Reality keeps count them (command-center #688 stage L; #817 M16), by the
 * tunnel's name. Nothing where the Reality keeps no turns.
 */
export async function turnsByTunnel(engine: QueryEngine | undefined): Promise<Record<string, { calls: number; units: number }>> {
  if (!engine) return {};
  const r = await engine.query('ew:participant(P, kind: "tunnel", name: N), ew:turn_of(T, P), ew:turn(T, units: U)').catch(() => null);
  const out: Record<string, { calls: number; units: number }> = {};
  for (const row of r?.rows ?? []) {
    const name = String((row[1] as { v?: unknown })?.v ?? '');
    const units = Number((row[3] as { v?: unknown })?.v ?? 0) || 0;
    const t = (out[name] ??= { calls: 0, units: 0 });
    t.calls += 1;
    t.units = Math.round((t.units + units) * 1000) / 1000;
  }
  return out;
}

/** Whether a refusal is for used-up compute: the person-text check's, or the platform's 402 it carries (C-2). */
export function computeOutRefusal(e: unknown): boolean {
  const x = e as { code?: unknown } | null;
  return !!x && x.code === 'compute_used_up';
}

/**
 * A failure as the person is told it (F29; run 8, R22). A script error from reading a malformed or missing model answer
 * ("Cannot read properties of undefined") is machinery: the page is given plain words instead, saying that nothing
 * changed and the line can be tried again. The original stays as the cause for diagnostics.
 */
export const UNREADABLE_ANSWER = 'its answer did not come through, so nothing changed. Try the line again';
export function toldFailure(e: unknown): unknown {
  const machinery = e instanceof TypeError || e instanceof RangeError || e instanceof SyntaxError || e instanceof ReferenceError
    || (e instanceof Error && /\b(?:undefined|null)\b|properties of|is not a function|Unexpected token|JSON/.test(e.message));
  return machinery ? new Error(UNREADABLE_ANSWER, { cause: e }) : e;
}

/** How many of a tunnel's turns it remembers where the Reality keeps none (a Reality that keeps turns says itself). */
export const TUNNEL_MEMORY = 40;

/** A tunnel's memory as the Reality keeps it (the agent's `tunnelMemoryOf`), or null where it keeps none. */
export interface KeptMemory<Turn> { history: Turn[]; settings: unknown; shared?: string }

/** What the run of one line is given (the agent's `TunnelOptions`). */
export interface TunnelRun<Engine, Models, Turn> {
  name: string; description: string; prompt: string; grants: unknown[]; engine: Engine; reality: string; models: Models; job: string;
  history: Turn[]; signal: AbortSignal; settings: unknown; shared?: string; typed?: string;
  /** The one thing of the world it speaks for in this line (1.19), where it speaks for many. */
  about?: TunnelAbout;
  /** A turn it takes on its own, with no line from anyone (command-center #575, gap B; `turns.ts`). */
  alone?: boolean;
}

/**
 * How a host runs a tunnel's line: the agent's `tellTunnel` and `tunnelMemoryOf`, and the engine a tunnel's requests are
 * put into the engine's shape on (the agent's `repairCommands` behind it). Generic over the host's engine, model port and
 * turn, which this package never reads.
 */
export interface TunnelRunner<Engine, Models, Turn> {
  tell(run: TunnelRun<Engine, Models, Turn>, text: string, output: (text: string, done: boolean, turn?: TunnelTurn) => void): Promise<{ turns: Turn[] }>;
  memoryOf(engine: Engine, name: string): Promise<KeptMemory<Turn> | null>;
  /** The engine a tunnel runs on, its requests shaped first; absent, the engine as it is. */
  shape?(engine: Engine): Engine;
}

/** The model port for the Reality and the job a tunnel's calls take; `as`, where given, marks the calls as made for that tunnel (#799). */
export interface TunnelModels<Models> {
  models: Models;
  job(tunnel: string): string;
  as?(tunnel: string): Models;
  describe?(job: string): { model: string | null; route: 'plan' | 'own_key' | null };
}

export interface TunnelHostDeps<Engine extends object, Models, Turn> {
  runner: TunnelRunner<Engine, Models, Turn>;
  /** A text file of the page's folder, or null when it has none at that path. */
  file(path: string): Promise<string | null>;
  /** The page's folder's manifest and contract. */
  manifest(): Promise<unknown>;
  contract(): Promise<unknown>;
  /** The engine under the tunnel's requester, while the Reality is open. */
  engine(tunnel: string): Engine | undefined;
  /** The Reality's own tunnels and a text file of its own folder, read at each line so a tunnel added in play runs at once. */
  own?(): Promise<OwnTunnel[]>;
  ownFile?(path: string): Promise<string | null>;
  models(): Promise<TunnelModels<Models>>;
  reality: string;
  /** Checks the line the person typed as their own words before any tunnel has it (#797). Absent, a typed line is refused. */
  check?(typed: string): Promise<PersonTextCheckResult>;
  /** The error a typed line is refused with: the host's own kind; `TypedLineRefused` where absent. */
  refusal?(code: TypedRefusal): Error;
  /** Notices a check raised (`help`), for play's protections. */
  onNotices?(notices: string[]): void;
  /** A typed line's check refused because the month's compute is used up, with the job of the tunnel it was for (C-2). */
  onComputeOut?(job: string): void;
}

/**
 * A tunnel handler; `reset` has the next line read the models again, after a job moved to the person's key (3.3j); `stop`
 * abandons a tunnel's reply in flight (1.12), whose message then fails as stopped. It answers whether a reply was in flight.
 */
export type TunnelSend = NonNullable<HostHandlers['tunnelSend']> & { reset(): void; stop(tunnel: string): boolean; describe(talkable?: string[]): Promise<TunnelDescription[]>;
  /** Gives a tunnel a turn of its own (`TurnHost.tell`): it stops no reply to a person, and what it says is for the record. */
  turn(tunnel: string, note: string): Promise<{ text: string }> };

export function tunnelHandler<Engine extends object, Models, Turn>(d: TunnelHostDeps<Engine, Models, Turn>): TunnelSend {
  const memory = new Map<string, Turn[]>();
  const shaped = new WeakMap<Engine, Engine>();
  const refuse = d.refusal ?? ((code: TypedRefusal) => new TypedLineRefused(code));
  // Each tunnel's reply in flight, by the tunnel's name, so STOP abandons it.
  const flight = new Map<string, AbortController>();
  let declared: Promise<TunnelDecl[]> | undefined;
  let port: Promise<TunnelModels<Models>> | undefined;
  const decls = () => {
    declared ??= Promise.all([d.contract(), d.manifest()]).then(([c, m]) => {
      const named = new Set(((m as { asks?: { models?: { tunnels?: string[] } } })?.asks?.models?.tunnels) ?? []);
      return ((c as { tunnels?: TunnelDecl[] } | undefined)?.tunnels ?? []).filter((t) => named.has(t.name));
    });
    declared.catch(() => (declared = undefined));
    return declared;
  };
  const send: NonNullable<HostHandlers['tunnelSend']> = (tunnel, text, output, typed, about) => run(tunnel, text, output, typed, about, false);
  const run = async (tunnel: string, text: string, output: Parameters<NonNullable<HostHandlers['tunnelSend']>>[2], typed: string | undefined, about: TunnelAbout | undefined, alone: boolean): Promise<void> => {
    const pack = await decls();
    let decl = pack.find((t) => t.name === tunnel);
    let runAs = tunnel;
    let prompt: string | null = null;
    if (!decl) {
      // A tunnel of the Reality's own runs with the reach of the pack's tunnel it names, and never shadows one.
      const own = (await d.own?.().catch(() => [] as OwnTunnel[]))?.find((t) => t.name === tunnel);
      const reach = own ? pack.find((t) => t.name === own.reach) : undefined;
      if (!own || !reach) throw new Error(`This Reality runs no tunnel called ${tunnel}.`);
      decl = { name: own.name, description: own.description, grants: reach.grants ?? [], memory: true };
      runAs = reach.name;
      prompt = own.instructions ?? (await d.ownFile?.(`page/tunnels/${own.name}.md`).catch(() => null)) ?? '';
    }
    const open = d.engine(runAs);
    if (!open) throw new Error('The Reality is not open.');
    // Its requests are put into the engine's shape, each value typed as its field, before they are sent (#817 run 8 round 3).
    let engine = shaped.get(open);
    if (!engine) shaped.set(open, (engine = d.runner.shape ? d.runner.shape(open) : open));
    port ??= d.models();
    port.catch(() => (port = undefined));
    const { models: all, job, as } = await port;
    const models = as ? as(decl.name) : all;
    prompt ??= (await d.file(`tunnels/${tunnel}.md`)) ?? '';
    // The person's own words are checked before the tunnel has them; a page's own note carries none (1.10).
    if (typed !== undefined) {
      if (!d.check) throw refuse('unavailable');
      const checked = await d.check(typed).catch((e: unknown) => {
        // A line refused because the month's compute is used up stops the tunnel's job, so play shows the ways on (C-2).
        if (computeOutRefusal(e)) d.onComputeOut?.(job(decl!.name));
        throw e;
      });
      if (checked.notices.length) d.onNotices?.(checked.notices);
      if (checked.categories.includes('classifier_unavailable')) throw refuse('unavailable');
      if (checked.verdict === 'block') throw refuse('blocked');
    }
    // A tunnel whose contract says it keeps no memory is given none and keeps none (1.0, `memory`).
    const remembers = decl.memory !== false;
    const kept = await d.runner.memoryOf(engine, decl.name).catch(() => null);
    const abort = new AbortController();
    // STOP is for what a person waits on; a turn of the tunnel's own neither ends a reply nor is ended by the next line.
    if (!alone) { flight.get(tunnel)?.abort(); flight.set(tunnel, abort); }
    try {
      const history = !remembers ? [] : kept ? kept.history : memory.get(tunnel) ?? [];
      const r = await d.runner.tell({
        name: decl.name, description: decl.description, prompt, grants: decl.grants ?? [], engine, reality: d.reality, models, job: job(tunnel === runAs ? tunnel : runAs), history, signal: abort.signal,
        ...(kept ? { settings: kept.settings, ...(remembers && kept.shared ? { shared: kept.shared } : {}) } : { settings: null }),
        // The line the person typed, so the safety check reads it alone as their turn (ew-agent #98; #817 run 8 replay 3, B-23).
        ...(typed !== undefined ? { typed } : {}),
        ...(about ? { about } : {}),
        ...(alone ? { alone } : {}),
      }, text, (said, done, turn) => (turn ? output(said, done, turn) : output(said, done)));
      if (remembers && !kept) memory.set(tunnel, [...(memory.get(tunnel) ?? []), ...r.turns].slice(-TUNNEL_MEMORY));
    } catch (e) {
      // A reply the person stopped says so, whatever the run was doing when it was abandoned.
      if (abort.signal.aborted) throw new Error('stopped: the reply was abandoned before it was done');
      throw toldFailure(e);
    } finally {
      if (flight.get(tunnel) === abort) flight.delete(tunnel);
    }
  };
  const stop = (tunnel: string) => {
    const a = flight.get(tunnel);
    if (!a) return false;
    a.abort();
    flight.delete(tunnel);
    return true;
  };
  // Each tunnel the page may talk to with its job, model and route (1.13): a pack's tunnel takes its own job, else the
  // agent's; a Reality's own runs on its reach's job and is marked with that reach.
  const describe = async (talkable?: string[]): Promise<TunnelDescription[]> => {
    const pack = await decls();
    const own = (await d.own?.().catch(() => [] as OwnTunnel[])) ?? [];
    port ??= d.models();
    const ports = await port;
    return (talkable ?? [...pack.map((t) => t.name), ...own.map((t) => t.name)]).flatMap((name): TunnelDescription[] => {
      const mine = own.find((t) => t.name === name);
      const runs = pack.some((t) => t.name === name) ? name : mine && pack.some((t) => t.name === mine.reach) ? mine.reach : undefined;
      if (!runs) return [];
      const job = ports.job(runs);
      const at = ports.describe?.(job) ?? { model: null, route: null };
      return [{ name, job, model: at.model, route: at.route, ...(mine ? { reach: mine.reach } : {}) }];
    });
  };
  const turn = async (tunnel: string, note: string) => {
    let text = '';
    await run(tunnel, note, (said) => void (text = said), undefined, undefined, true);
    return { text };
  };
  return Object.assign(send, { reset: () => void (port = undefined), stop, describe, turn });
}

/** How long a typed line's check answers again for the same line: a negotiated scene sends it to several tunnels. */
export const CHECK_KEPT_MS = 60_000;

/**
 * The check of a typed line as the person's own words in play (#797): the person-text check on the play session. A line
 * sent to several tunnels at once is checked once. A line with no session to check it in is refused as unavailable.
 */
export function typedLineCheck(o: {
  session(): Promise<string | undefined>;
  check(sessionId: string, typed: string): Promise<PersonTextCheckResult>;
  refusal?(code: TypedRefusal): Error;
  now?(): number;
}): (typed: string) => Promise<PersonTextCheckResult> {
  const now = o.now ?? (() => Date.now());
  const refuse = o.refusal ?? ((code: TypedRefusal) => new TypedLineRefused(code));
  const kept = new Map<string, { at: number; result: Promise<PersonTextCheckResult> }>();
  return (typed) => {
    for (const [line, k] of kept) if (now() - k.at > CHECK_KEPT_MS) kept.delete(line);
    const known = kept.get(typed);
    if (known) return known.result;
    const result = (async () => {
      const sessionId = await o.session();
      if (!sessionId) throw refuse('unavailable');
      return o.check(sessionId, typed);
    })();
    kept.set(typed, { at: now(), result });
    // A check that could not be made is not kept, so the line can be sent again.
    result.catch(() => kept.delete(typed));
    return result;
  };
}
