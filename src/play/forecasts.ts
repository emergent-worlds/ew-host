/**
 * The looks ahead that a Reality asks for (structure `ew:forecast`; command-center #575), carried out by whatever runs the
 * Reality, with a page open or none. What is asked stands in the Reality, and its own rules run in every copy, so one
 * question reads all that a copy brought, whatever it was. Each copy is filed as it came out; what they come to together is
 * the structure's to work out. This file knows `ew:forecast` and its kinds and no other.
 */
import type { CallEngine } from './calls.js';
import type { TurnAnswer } from './turns.js';

/** What is asked of the engine, and its answer as far as it is read here (`POST /api/forecast`). */
export interface CopiesAsk { query: string; ticks: number; tick_length: number; seeds: number[]; changes: unknown[] }
export interface CopiesRun { seed: number; ticks?: number; steps?: number; tick_length?: number; without: TurnAnswer; with?: TurnAnswer }
export interface ForecastHost {
  engine: Pick<CallEngine, 'query' | 'request' | 'settle'>;
  /** Runs the copies. Rejects with `busy: true` where its turn did not come: it is then asked again a little later. */
  copies(ask: CopiesAsk, signal: AbortSignal): Promise<{ runs: CopiesRun[] }>;
  /** Waits so many milliseconds. */
  wait?(ms: number): Promise<void>;
  log?(line: string): void;
}

/** The most copies the engine runs for one question, and the most ticks. */
const AT_ONCE = 8, MOST_TICKS = 5_000;
/** How many ticks a stretch is looked at in where nobody says how long one is: fine enough to see what comes, and soon done. */
const FINE = 240;
/** A copy runs so many minutes past the end, so that what comes at the very end is taken down. */
const PAST = 5;
/** How often an engine that is busy is asked again, and after how long. */
const TRIES = 20, AGAIN_MS = 3_000;

type Row = Record<string, unknown>;
const inner = (x: unknown): unknown => (x && typeof x === 'object' && 'v' in x ? (x as { v: unknown }).v : x);
const num = (x: unknown, d = 0) => (Number.isFinite(Number(x)) && x !== null && x !== '' ? Number(x) : d);
const rowsOf = (a: TurnAnswer | null | undefined): Row[] => (a?.rows ?? []).map((r) => Object.fromEntries(a!.columns.map((c, i) => [c, inner(r[i])])));
const value = (t: string, v: unknown) => ({ t, v });
const KIND = 'ew:forecast';
const set = (entity: number, field: string, v: unknown) => ({ op: 'set', entity, kind: KIND, field, value: v });

/** Changes written as text, as `ew:forecast.also` holds them: a list of the engine's own. Null where it is none. */
export function changesIn(text: string): unknown[] | null {
  if (!text.trim()) return [];
  try { const x = JSON.parse(text) as unknown, list = Array.isArray(x) ? x : [x]; return list.every((c) => c && typeof c === 'object' && typeof (c as { op?: unknown }).op === 'string') ? list : null; } catch { return null; }
}

/** How long a tick of the copies is where nobody says: the Reality's own, or longer where that would take too many. */
export const tickFor = (ahead: number, own: number, asked: number): number => (asked >= 1 ? Math.round(asked) : Math.max(1, own, Math.ceil(ahead / FINE)));

export class ForecastRunner {
  private held = false;
  private looking: Promise<void> | undefined;
  private under: AbortController | undefined;
  private began = false;
  /** Those that were taken up here: one is never run twice, however late its state follows. */
  private readonly done = new Set<number>();
  constructor(private readonly host: ForecastHost) {}

  /** Whether the Reality holds the structure, as it was last looked at; where it does not, it need not be looked at often. */
  get holds(): boolean { return this.held; }
  /** Whether copies are running. */
  get busy(): boolean { return !!this.under; }
  stop(): void { this.under?.abort(); }

  /** Carries out every look ahead that is asked for, one after another: copies take the processor that the Reality runs on. */
  pulse(): Promise<void> { return (this.looking ??= this.look().finally(() => { this.looking = undefined; })); }

  private write(commands: readonly unknown[]): Promise<unknown> { const e = this.host.engine; return e.settle ? e.settle(commands) : e.request(commands); }

  private async look(): Promise<void> {
    if (!this.began) {
      // One that was under way when whatever ran the Reality stopped has filed some of its copies, or none: it says so and is not run twice.
      const left = rowsOf(await this.host.engine.query(`${KIND}(F, status: "running")`).catch(() => null));
      if (left.length) await this.write(left.map((r) => set(num(r.F), 'refused', value('text', 'It was broken off. Ask again.'))));
      this.began = true;
    }
    for (;;) {
      const answer = await this.host.engine.query(`${KIND}(F, status: "asked", ahead: A, copies: N, tick: T, as_of: Z, also: L), engine:clock(C, now: W, tick_length: D)`).catch(() => null);
      this.held = !!answer;
      const next = rowsOf(answer).filter((r) => !this.done.has(num(r.F))).sort((a, b) => num(a.F) - num(b.F))[0];
      if (!next) return;
      this.done.add(num(next.F));
      await this.take(next);
    }
  }

  private async copies(ask: CopiesAsk, signal: AbortSignal): Promise<{ runs: CopiesRun[] }> {
    for (let n = 1; ; n++) {
      try { return await this.host.copies(ask, signal); } catch (e) {
        if ((e as { busy?: unknown } | null)?.busy !== true || n >= TRIES || signal.aborted) throw e;
        await (this.host.wait?.(AGAIN_MS) ?? new Promise<void>((r) => setTimeout(r, AGAIN_MS)));
      }
    }
  }

  private async take(r: Row): Promise<void> {
    const f = num(r.F), ahead = num(r.A), copies = Math.min(64, Math.max(1, Math.round(num(r.N, 1)))), now = num(r.W), from = num(r.Z, now) < 0 ? now : num(r.Z, now), length = tickFor(ahead, num(r.D, 1), num(r.T));
    const refuse = (why: string) => this.write([set(f, 'refused', value('text', why.slice(0, 300)))]);
    const also = changesIn(typeof r.L === 'string' ? r.L : '');
    if (!also) { await refuse('What else is to be different could not be read.'); return; }
    const supposes = also.length > 0 || rowsOf(await this.host.engine.query(`ew:supposed_in(R, entity(${f}))`).catch(() => null)).length > 0;
    const end = from + ahead + PAST, ask: Omit<CopiesAsk, 'seeds'> = {
      query: `ew:item_of(A, entity(${f})), ew:forecast_item(A, came: T, times: N, value: V, who: X)`,
      // Twice as many as the time holds: a copy also stops at each thing that is set to come.
      ticks: Math.min(MOST_TICKS, 2 * Math.ceil(Math.max(0, end - now) / length) + 40), tick_length: length,
      changes: supposes ? [...also, set(f, 'supposed', value('bool', true))] : [],
    };
    await this.write([set(f, 'taken', value('bool', true))]);
    const stop = (this.under = new AbortController());
    try {
      // Somebody who is born in a copy has a number that here is nobody's yet, or another's: only those who are here now are named.
      const here = new Set(rowsOf(await this.host.engine.query('ew:metadata(X)').catch(() => null)).map((x) => num(x.X)));
      let reached = Infinity;
      for (let n = 0; n < copies; n += AT_ONCE) {
        const seeds = Array.from({ length: Math.min(AT_ONCE, copies - n) }, (_, i) => n + i + 1), { runs } = await this.copies({ ...ask, seeds }, stop.signal);
        const found = runs.flatMap((run) => [[run.without, false] as const, ...(supposes && run.with ? [[run.with, true] as const] : [])].flatMap(([a, supposed]) => rowsOf(a).map((row) => ({ copy: run.seed, supposed, row }))));
        for (const run of runs) if (run.ticks !== undefined && run.ticks < ask.ticks) reached = Math.min(reached, now + run.ticks * length - from);
        await this.write(found.map(({ copy, supposed, row }) => { const x = num(row.X, -1); return { op: 'spawn', then: [
          { op: 'insert', entity: 0, kind: 'ew:finding', fields: [['copy', value('int', copy)], ['supposed', value('bool', supposed)], ['came', value('int', num(row.T, -1))], ['times', value('int', num(row.N))], ['value', value('float', num(row.V))]] },
          { op: 'relate', kind: 'ew:finding_of', from: 0, to: num(row.A), fields: [] },
          ...(here.has(x) ? [{ op: 'relate', kind: 'ew:found_for', from: 0, to: x, fields: [] }] : []),
        ] }; }));
      }
      await this.write([...(reached < ahead ? [set(f, 'reached', value('int', Math.max(0, Math.round(reached))))] : []), set(f, 'done', value('bool', true))]);
    } catch (e) {
      const why = e instanceof Error ? e.message : String(e);
      this.host.log?.(`A look ahead was not carried out: ${why}`);
      await refuse(stop.signal.aborted ? 'It was broken off. Ask again.' : why || 'The copies could not be run.').catch(() => undefined);
    } finally { this.under = undefined; }
  }
}
