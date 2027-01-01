/**
 * Tunnels that act on their own, woken by whatever runs the world (command-center #575, gap B): the session's server in the
 * cloud, the App on a computer. A row in the world says when (`ew:wake`, structure ew:turns), so a person or their assistant sets it like anything else there. What a tunnel is and what it does with its
 * turn is its own words and rights; nothing here knows of people or places.
 *
 * `pulse` is called every few seconds. It asks no model, keeps one turn out at a time for each tunnel, never holds the
 * world's time unless the row says to, and lets a turn that could not be taken wait longer each time.
 */
export interface TurnAnswer { columns: readonly string[]; rows: readonly (readonly unknown[])[] }
export interface TurnEngine {
  query(q: string): Promise<TurnAnswer | null | undefined>;
  request(commands: readonly unknown[]): Promise<unknown>;
}

/** A row that wakes a tunnel. */
export interface Wake {
  id: number; tunnel: string;
  /** World minutes between turns, at the least; 0 where only a change wakes it. */
  every: number;
  /** Seconds of real time between turns, at the least. */
  seconds: number;
  /** A question put to the world: a changed answer wakes it. */
  onChange: string;
  /** Questions whose answers its turn begins with. */
  gives: string[];
  brief: string; on: boolean; holds: boolean; last: number;
  /** The answer to `onChange` it last took a turn on, as `print` writes it; empty before the first. */
  seen: string;
}

export interface TurnHost {
  engine: TurnEngine;
  /** Gives the tunnel its turn: whoever holds its seat, else its model. Rejects with why it could not be taken. */
  tell(tunnel: string, note: string): Promise<{ text: string }>;
  /** Real time in milliseconds, which never goes back. */
  clock(): number;
  log?(line: string): void;
}

const inner = (x: unknown): unknown => { if (x && typeof x === 'object' && (x as { t?: unknown }).t === 'nothing') return null; const v = x && typeof x === 'object' && 'v' in x ? (x as { v: unknown }).v : x; return Array.isArray(v) ? v.map(inner) : v; };
const WAKES = 'ew:wake(W, tunnel: T, every: E, seconds: S, on_change: Q, gives: G, brief: B, on: O, holds: H, last: L, seen: N)';

/**
 * The rows that wake tunnels; none where the world keeps none. The older `ew:cadence` is a page's own to keep: a page whose
 * host wakes tunnels (`hello.folder.turns`) writes its cadences as these, so no turn is ever taken by both.
 */
export async function readWakes(engine: TurnEngine): Promise<Wake[]> {
  const a = await engine.query(WAKES).catch(() => null);
  return (a?.rows ?? []).map((row) => {
    const of = Object.fromEntries(a!.columns.map((c, i) => [c, inner(row[i])]));
    const num = (x: unknown, d: number) => (Number.isFinite(Number(x)) ? Number(x) : d), text = (x: unknown) => (typeof x === 'string' ? x : '');
    return { id: num(of.W, 0), tunnel: text(of.T), every: Math.max(0, num(of.E, 0)), seconds: num(of.S, 60), onChange: text(of.Q), gives: Array.isArray(of.G) ? of.G.filter((x): x is string => typeof x === 'string') : [], brief: text(of.B), on: of.O !== false, holds: of.H === true, last: num(of.L, -1), seen: text(of.N) };
  }).filter((w) => w.tunnel);
}

/** The fewest seconds between two turns of one tunnel, whatever its row says. */
export const LEAST_SECONDS = 5;
/** The most rows of an answer a note holds, and the most characters of one. */
const ROWS = 40, CHARS = 3000;

const say = (x: unknown): string => { const v = inner(x); return Array.isArray(v) ? v.map(say).join(' and ') : v === null || v === undefined ? 'nothing' : String(v); };
const lines = (a: TurnAnswer | null | undefined): string[] => (a?.rows ?? []).map((r) => r.map(say).join(', '));
const some = (all: string[]): string => { const s = all.slice(0, ROWS).join('; ') + (all.length > ROWS ? `; and ${all.length - ROWS} more` : ''); return s.length > CHARS ? `${s.slice(0, CHARS)}...` : s; };
/** An answer as it is kept to tell whether it changed: short, and the same for the same rows in any order. */
function print(all: string[]): string {
  const text = [...all].sort().join('\n');
  let a = 0x811c9dc5, b = 0x9747b28c;
  for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x5bd1e995) ^ (b >>> 13); }
  return `${all.length}:${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`;
}

/** What a tunnel is told at the start of a turn of its own. */
export function wakeNote(o: { tunnel: string; now: number; last: number; brief: string; given: { ask: string; rows: string[] }[]; changed: { ask: string; came: string[]; went: string[] } | undefined }): string {
  return [
    `[A turn of ${o.tunnel} on its own, with no line from anyone. The world time now is ${o.now}${o.last >= 0 ? `, ${o.now - o.last} minutes after your last turn` : ''}.`,
    o.changed ? `What you watch has changed (${o.changed.ask}).${o.changed.came.length ? ` Now: ${some(o.changed.came)}.` : ''}${o.changed.went.length ? ` No longer: ${some(o.changed.went)}.` : ''}` : '',
    ...o.given.map((g) => `${g.ask}: ${g.rows.length ? some(g.rows) : 'none'}.`),
    'Act as what you are for, within what you may change, with tunnel.request, or do nothing where nothing fits. Reply in one sentence that says what you did and why, for the record: no one reads it as narration.',
    `${o.brief}]`,
  ].filter(Boolean).join('\n');
}

interface Kept { out: boolean; woken: number; until: number; failed: number; rows?: string[]; print?: string }

export class TurnRunner {
  private readonly kept = new Map<string, Kept>();
  private readonly turns = new Set<Promise<void>>();
  private pulsing = false;
  /** The world time up to which every tunnel has been considered. */
  private seenTo: number | undefined;
  private rest: { until: number; why: string } | undefined;
  constructor(private readonly host: TurnHost) {}

  /** Why no tunnel is woken now, where what the world may spend by itself is spent; until when, by the host's clock. */
  resting(): { until: number; why: string } | undefined { return this.rest && this.rest.until > this.host.clock() ? this.rest : undefined; }
  /** The tunnels whose turn is out now. */
  out(): string[] { return [...this.kept].filter(([, k]) => k.out).map(([t]) => t); }
  /** Waits for the turns that are out. */
  async settled(): Promise<void> { while (this.turns.size) await Promise.all(this.turns); }

  /** Wakes whoever is due. Turns go on after it returns. */
  async pulse(): Promise<void> {
    if (this.pulsing || this.resting()) return;
    this.pulsing = true;
    try {
      const wakes = (await readWakes(this.host.engine)).filter((w) => w.on);
      if (!wakes.length) return;
      const at = await this.time();
      if (!at) return;
      // A stopped clock wakes no one, but time that was let pass and then stopped still brings the turns that fell due in it.
      if (at.paused && (this.seenTo === undefined || this.seenTo === at.now)) { this.seenTo = at.now; return; }
      let waiting = false;
      for (const w of wakes) waiting = (await this.consider(w, at)) || waiting;
      if (!waiting) this.seenTo = at.now;
    } finally { this.pulsing = false; }
  }

  private async time(): Promise<{ clock: number; now: number; paused: boolean } | undefined> {
    const a = await this.host.engine.query('engine:clock(C, now: N, paused: P)').catch(() => null), r = a?.rows[0];
    return r ? { clock: Number(inner(r[a!.columns.indexOf('C')])), now: Number(inner(r[a!.columns.indexOf('N')])), paused: inner(r[a!.columns.indexOf('P')]) === true } : undefined;
  }

  /** Gives a tunnel its turn where it is due; true where it has still to be looked at for this time. */
  private async consider(w: Wake, at: { clock: number; now: number }): Promise<boolean> {
    const k = this.kept.get(w.tunnel) ?? { out: false, woken: -Infinity, until: 0, failed: 0 };
    this.kept.set(w.tunnel, k);
    const ms = this.host.clock();
    if (k.out || ms - k.woken < Math.max(LEAST_SECONDS, w.seconds) * 1000) return true;
    if (ms < k.until) return false;
    let changed: { ask: string; came: string[]; went: string[] } | undefined, seen: string | undefined, rows: string[] | undefined;
    if (w.onChange) {
      const answer = await this.host.engine.query(w.onChange).catch(() => undefined);
      if (answer) {
        rows = lines(answer); seen = print(rows);
        const before = k.print ?? w.seen;
        // The first answer is what later ones are held against; it wakes no one.
        if (!before) { k.rows = rows; k.print = seen; await this.set(w, [['seen', 'text', seen]]).catch(() => undefined); }
        else if (before !== seen) { const was = k.rows; changed = { ask: w.onChange, came: was ? rows.filter((r) => !was.includes(r)) : rows, went: was ? was.filter((r) => !rows!.includes(r)) : [] }; }
        else { k.rows = rows; k.print = seen; }
      }
    }
    const due = w.every > 0 && (w.last < 0 || at.now - w.last >= w.every);
    if (!changed && !due) return false;
    k.out = true; k.woken = ms;
    if (rows) { k.rows = rows; k.print = seen; }
    const turn = this.take(w, k, at, changed, seen).finally(() => { k.out = false; this.turns.delete(turn); });
    this.turns.add(turn);
    return true;
  }

  private async take(w: Wake, k: Kept, at: { clock: number; now: number }, changed: Parameters<typeof wakeNote>[0]['changed'], seen: string | undefined): Promise<void> {
    let held = false;
    const hold = (paused: boolean) => this.host.engine.request([{ op: 'set', entity: at.clock, kind: 'engine:clock', field: 'paused', value: { t: 'bool', v: paused } }]);
    try {
      // Written before the turn, so that a world opened again after a stop does not take the same turn twice.
      await this.set(w, [['last', 'int', at.now], ...(seen !== undefined ? [['seen', 'text', seen] as [string, string, unknown]] : [])]);
      if (w.holds) { await hold(true); held = true; }
      const given = (await Promise.all(w.gives.map(async (ask) => { const a = await this.host.engine.query(ask).catch(() => undefined); return a ? [{ ask, rows: lines(a) }] : []; }))).flat();
      const { text } = await this.host.tell(w.tunnel, wakeNote({ tunnel: w.tunnel, now: at.now, last: w.last, brief: w.brief, given, changed }));
      k.failed = 0;
      this.host.log?.(`${w.tunnel}: ${text.slice(0, 300)}`);
    } catch (e) {
      const { code, until } = e as { code?: unknown; until?: unknown }, why = e instanceof Error ? e.message : String(e), now = this.host.clock();
      if (code === 'turns_limit') this.rest = { until: now + (typeof until === 'number' ? until : 3_600_000), why };
      // One minute, then two, four and so on, to half an hour.
      else k.until = now + Math.min(30 * 60_000, 60_000 * 2 ** k.failed++);
      this.host.log?.(`${w.tunnel} could not take its turn: ${why}`);
    } finally {
      if (held) await hold(false).catch(() => undefined);
    }
  }

  private set(w: Wake, fields: [string, string, unknown][]): Promise<unknown> {
    return this.host.engine.request(fields.map(([field, t, v]) => ({ op: 'set', entity: w.id, kind: 'ew:wake', field, value: { t, v } })));
  }
}
