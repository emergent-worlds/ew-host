/**
 * The frame holds still while the person thinks (F27 (a); command-center #817 run 8, R26): while play's menu or its
 * terminal is open over an engine 2 Reality played alone, its clock is stopped, and it runs again when they close.
 *
 * The clock is the engine's `engine:clock` entity, whose `paused` field the pack's own holds also set. The App stops
 * only a clock that runs, and on release runs again only a clock that ran when the hold began, so a clock the person or
 * the page paused stays paused. While held it reads the clock again every `keepMs` and stops it once more should
 * anything have run it meanwhile; a clock it stops so, which was paused when the hold began, stays paused on release
 * (command-center #817 run 8 replay 3, C-22: in K4, paused by the person, a change made from the terminal ran the
 * clock, the hold stopped it and then ran it on closing, and about sixty days passed unasked).
 *
 * What holds it follows what the person is doing, not which panel is open (command-center #817 step 4, round seven,
 * foundation test 2, item 7: with the terminal open, the page's play control could not run time for minutes). Play holds
 * the clock in one of two ways. `keep`, while something may run it under the person (the agent at work, whose change can
 * run it): a clock run meanwhile is stopped again, as above. `once`, while the person reads and decides (a change waiting
 * for their answer, the menu): the clock is stopped as the hold begins, and should the person then run it from the page,
 * that is their choice; the hold lets go of it and leaves it running, and release changes nothing.
 *
 * A Reality also opens with its clock stopped (`stopOnOpen`; C-22 and A-27): a Reality saved running opened running and
 * ran fifteen hours of its time before the page could be paused. Time passes when the person asks (F9).
 */
/** The engine as the clock hold reaches it: a query and a request, as the agent's `Engine` and an `EnginePort` both give. */
export interface ClockEngine {
  query(q: string): Promise<{ columns: string[]; rows: readonly (readonly unknown[])[] }>;
  request(commands: object[]): Promise<unknown>;
}

const KEEP_MS = 1500;

async function readClock(engine: ClockEngine): Promise<{ id: number; paused: boolean } | null> {
  const r = await engine.query('engine:clock(C, paused: P)');
  const row = r.rows[0];
  if (!row) return null;
  const at = (name: string) => row[r.columns.indexOf(name)] as { v?: unknown } | undefined;
  return { id: Number(at('C')?.v), paused: at('P')?.v === true };
}

async function setPaused(engine: ClockEngine, id: number, paused: boolean): Promise<void> {
  await engine.request([{ op: 'set', entity: id, kind: 'engine:clock', field: 'paused', value: { t: 'bool', v: paused } }]);
}

/** How a hold keeps the clock: stopped again whatever runs it (`keep`), or stopped once and the person's own run let be (`once`). */
export type HoldKind = 'keep' | 'once';

export class ClockHold {
  /** The clock this hold stopped, which it runs again on release. */
  private stopped: number | null = null;
  /** Whether the clock's state when the hold began has been read: only a clock running then is run again. */
  private began = false;
  private wanted = false;
  private kind: HoldKind = 'keep';
  private timer: ReturnType<typeof setInterval> | undefined;
  private queue: Promise<void> = Promise.resolve();

  /** `changed`: told whenever `holding` may have changed outside a call (the person ran a clock held `once`). */
  constructor(private readonly engine: () => ClockEngine | undefined, private readonly log: (problem: string) => void = () => undefined, private readonly keepMs = KEEP_MS, private readonly changed: () => void = () => undefined) {}

  /** Whether the clock is stopped by this hold. */
  get holding(): boolean {
    return this.stopped !== null;
  }

  /** Stops a running clock and holds it until `release`, in the way `kind` names. */
  hold(kind: HoldKind = 'keep'): Promise<void> {
    // From `once` to `keep` with the clock let go (the person ran it): the clock as it now stands is the one to give back.
    if (this.wanted && this.kind === 'once' && kind === 'keep' && this.stopped === null) this.began = false;
    this.kind = kind;
    this.wanted = true;
    if (!this.timer) this.timer = setInterval(() => { if (this.wanted) void this.step(); }, this.keepMs);
    return this.step();
  }

  /** Runs again the clock this hold stopped; a clock it did not stop is left as it is. */
  release(): Promise<void> {
    this.wanted = false;
    if (this.timer) (clearInterval(this.timer), (this.timer = undefined));
    return this.step();
  }

  private step(): Promise<void> {
    this.queue = this.queue.then(() => this.apply()).catch((e: unknown) => this.log(e instanceof Error ? e.message : String(e)));
    return this.queue;
  }

  private async apply(): Promise<void> {
    const engine = this.engine();
    if (!engine) return;
    if (this.wanted) {
      const clock = await readClock(engine);
      const first = !this.began;
      this.began = true;
      if (!clock || clock.paused) return;
      // Held once, a clock that runs after the hold began was run by the person: the hold lets go of it.
      if (!first && this.kind === 'once') {
        if (this.stopped !== null) { this.stopped = null; this.changed(); }
        return;
      }
      await setPaused(engine, clock.id, true);
      // Claimed only where it ran as the hold began; one run since by anything else is stopped and left stopped.
      if (first || this.stopped !== null) this.stopped = clock.id;
      return;
    }
    this.began = false;
    if (this.stopped === null) return;
    const id = this.stopped;
    this.stopped = null;
    const clock = await readClock(engine);
    if (clock?.paused) await setPaused(engine, id, false);
  }
}

/**
 * Stops the clock of a Reality as it opens (command-center #817 run 8 replay 3, A-27 and C-22): a Reality saved running
 * opened running, and its time ran on while the page was drawn. Answers whether it stopped it; a clock already paused,
 * or none, is left as it is, and a refusal is passed to `log` and play opens all the same.
 */
export async function stopOnOpen(engine: ClockEngine | undefined, log: (problem: string) => void = () => undefined): Promise<boolean> {
  if (!engine) return false;
  try {
    const clock = await readClock(engine);
    if (!clock || clock.paused) return false;
    await setPaused(engine, clock.id, true);
    return true;
  } catch (e) {
    log(e instanceof Error ? e.message : String(e));
    return false;
  }
}

/**
 * The speed that a page gave the clock, set back once the page is gone (command-center #575). A page hurries a long stretch of
 * time and slows the clock again when it is over, which it cannot do when it is closed in between: time would then hurry on
 * for whoever opens the Reality next, and the page would take that for its usual speed. Whoever holds the session hears each
 * thing a page asks before it is done, and says when the last page has gone.
 */
export class PageSpeed {
  /** What it was before a page first changed it, and what a page last gave it. */
  private was: { clock: number; speed: number; given: number } | undefined;

  constructor(private readonly engine: () => ClockEngine | undefined) {}

  private async read(engine: ClockEngine): Promise<{ id: number; speed: number } | null> {
    const r = await engine.query('engine:clock(C, speed: V)'), row = r.rows[0], at = (name: string) => Number((row?.[r.columns.indexOf(name)] as { v?: unknown } | undefined)?.v);
    return row ? { id: at('C'), speed: at('V') } : null;
  }

  /** To be awaited before a page's request is made. It asks the engine nothing unless the request gives the clock a speed. */
  async before(request: { commands?: readonly unknown[] } | undefined): Promise<void> {
    const gives = (request?.commands ?? []).flatMap((c) => { const x = c as { op?: unknown; kind?: unknown; field?: unknown; value?: { v?: unknown } } | null; return x?.op === 'set' && x.kind === 'engine:clock' && x.field === 'speed' ? [Number(x.value?.v)] : []; });
    const given = gives.at(-1);
    if (given === undefined || !Number.isFinite(given)) return;
    if (this.was) { if (given === this.was.speed) this.was = undefined; else this.was.given = given; return; }
    const engine = this.engine(), now = engine && (await this.read(engine).catch(() => null));
    if (now && now.speed !== given) this.was = { clock: now.id, speed: now.speed, given };
  }

  /** The last page has gone: the clock has its speed again, unless somebody else has given it another since. */
  async gone(): Promise<boolean> {
    const was = this.was, engine = this.engine();
    this.was = undefined;
    if (!was || !engine) return false;
    const now = await this.read(engine).catch(() => null);
    if (!now || now.id !== was.clock || now.speed !== was.given) return false;
    await engine.request([{ op: 'set', entity: was.clock, kind: 'engine:clock', field: 'speed', value: { t: 'float', v: was.speed } }]);
    return true;
  }
}
