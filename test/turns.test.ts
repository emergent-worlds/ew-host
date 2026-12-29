import { describe, expect, it } from 'vitest';
import { readWakes, TurnRunner, wakeNote, type TurnEngine, type Wake } from '../src/play/turns.js';
import { tunnelHandler } from '../src/play/tunnels.js';
import { connectHost, EngineRelay, HostBridge, Manifest, pairedTransports } from '../src/index.js';

/** A world of one clock, some rows that wake tunnels, and one query whose answer the test changes. */
function world(rows: Partial<Wake>[], o: { paused?: boolean; tell?: (tunnel: string, note: string) => Promise<{ text: string }> } = {}) {
  const clock = { now: 1000, paused: o.paused ?? false }, answers = new Map<string, unknown[][]>(), sets: string[] = [], told: { tunnel: string; note: string }[] = [], logged: string[] = [];
  const wakes = rows.map((r, i) => ({ id: 10 + i, tunnel: `t${i}`, every: 60, seconds: 5, onChange: '', gives: [], brief: '', on: true, holds: false, last: -1, seen: '', ...r }));
  const v = (x: unknown): unknown => (Array.isArray(x) ? { t: 'list', v: x.map(v) } : { t: typeof x === 'number' ? 'int' : typeof x === 'boolean' ? 'bool' : 'text', v: x });
  const engine: TurnEngine = {
    async query(q) {
      if (q.startsWith('ew:wake(')) return { columns: ['W', 'T', 'E', 'S', 'Q', 'G', 'B', 'O', 'H', 'L', 'N'], rows: wakes.map((w) => [w.id, w.tunnel, w.every, w.seconds, w.onChange, w.gives, w.brief, w.on, w.holds, w.last, w.seen].map(v)) };
      if (q.startsWith('engine:clock(')) return { columns: ['C', 'N', 'P'], rows: [[1, clock.now, clock.paused].map(v)] };
      if (answers.has(q)) return { columns: ['A', 'B'], rows: answers.get(q)!.map((r) => r.map(v)) };
      throw new Error(`no kind for ${q}`);
    },
    async request(commands) {
      for (const c of commands as { entity: number; field: string; value: { v: unknown } }[]) {
        sets.push(`${c.entity}.${c.field}=${String(c.value.v)}`);
        if (c.entity === 1) clock.paused = c.value.v as boolean;
        const w = wakes.find((x) => x.id === c.entity);
        if (w) (w as Record<string, unknown>)[c.field] = c.value.v;
      }
    },
  };
  let ms = 0;
  const runner = new TurnRunner({ engine, tell: async (tunnel, note) => { told.push({ tunnel, note }); return (o.tell ?? (async () => ({ text: 'done' })))(tunnel, note); }, clock: () => ms, log: (l) => void logged.push(l) });
  return { clock, answers, sets, told, logged, wakes, runner, pulse: async (after = 6000) => { ms += after; await runner.pulse(); await runner.settled(); }, tick: (minutes: number) => { clock.now += minutes; }, later: (n: number) => { ms += n; } };
}

describe('a tunnel woken by whatever runs the world', () => {
  it('on its cadence of world time, and never sooner', async () => {
    const w = world([{ every: 60 }]);
    await w.pulse(); expect(w.told).toHaveLength(1);
    w.tick(59); await w.pulse(); expect(w.told).toHaveLength(1);
    w.tick(1); await w.pulse(); expect(w.told).toHaveLength(2);
    expect(w.sets.filter((s) => s.startsWith('10.last'))).toEqual(['10.last=1000', '10.last=1060']);
  });
  it('for the time that passed before the clock was stopped again, once, and never for a clock that stands still', async () => {
    const w = world([{ every: 60, seconds: 60 }], { paused: true });
    await w.pulse(); await w.pulse(); expect(w.told).toHaveLength(0);
    // An assistant lets an hour pass between two looks: the clock is stopped at both.
    w.tick(70); await w.pulse(); expect(w.told).toHaveLength(1);
    await w.pulse(90_000); await w.pulse(90_000); expect(w.told).toHaveLength(1);
    // Two hours in quick succession: the second is taken once its rest in real time is over.
    w.tick(60); await w.pulse(90_000); w.tick(60); await w.pulse(5000); expect(w.told).toHaveLength(2);
    await w.pulse(60_000); expect(w.told).toHaveLength(3);
    await w.pulse(90_000); expect(w.told).toHaveLength(3);
  });
  it('at most so often in real time, however fast the world runs', async () => {
    const w = world([{ every: 1, seconds: 90 }]);
    await w.pulse(); w.tick(5000); await w.pulse(60_000); expect(w.told).toHaveLength(1);
    await w.pulse(31_000); expect(w.told).toHaveLength(2);
  });
  it('when what it watches changes, told what came and went, and not otherwise', async () => {
    const q = 'army:at(A, B)', w = world([{ every: 0, onChange: q }]);
    w.answers.set(q, [['the north host', 'the ford']]);
    await w.pulse(); w.tick(500); await w.pulse(); expect(w.told).toHaveLength(0);
    w.answers.set(q, [['the north host', 'the city']]);
    await w.pulse(); expect(w.told).toHaveLength(1);
    expect(w.told[0]!.note).toContain('the north host, the city'); expect(w.told[0]!.note).toContain('No longer: the north host, the ford');
    w.tick(500); await w.pulse(); expect(w.told).toHaveLength(1);
  });
  it('a change that comes while it is out is not lost', async () => {
    const q = 'army:at(A, B)'; let go = () => {};
    const w = world([{ every: 0, onChange: q }], { tell: () => new Promise((r) => { go = () => r({ text: 'x' }); }) });
    w.answers.set(q, []); await w.pulse();
    w.answers.set(q, [['a', 'b']]); w.later(6000); await w.runner.pulse(); expect(w.told).toHaveLength(1);
    w.answers.set(q, [['a', 'c']]); w.later(6000); await w.runner.pulse(); expect(w.told).toHaveLength(1);
    go(); await w.runner.settled(); w.later(6000); await w.runner.pulse(); expect(w.told).toHaveLength(2);
    expect(w.told[1]!.note).toContain('a, c'); go();
  });
  it('never twice at once, nor while time stands still, nor one that is off', async () => {
    let go = () => {};
    const w = world([{ every: 1 }], { tell: () => new Promise((r) => { go = () => r({ text: 'x' }); }) });
    w.later(6000); await w.runner.pulse(); w.tick(10); w.later(60_000); await w.runner.pulse(); expect(w.told).toHaveLength(1);
    go(); await w.runner.settled(); w.clock.paused = true; await w.pulse(); expect(w.told).toHaveLength(1);
    const off = world([{ on: false }]); await off.pulse(); expect(off.told).toHaveLength(0);
  });
  it('holds time only where its row says so, and gives it back even where the turn fails', async () => {
    const free = world([{}]); await free.pulse(); expect(free.sets.some((s) => s.startsWith('1.paused'))).toBe(false);
    const w = world([{ holds: true }], { tell: async () => { throw new Error('no model'); } });
    await w.pulse();
    expect(w.sets.filter((s) => s.startsWith('1.'))).toEqual(['1.paused=true', '1.paused=false']);
    expect(w.logged.join()).toContain('no model');
  });
  it('a turn that failed is tried later, further apart each time, and the rest go on', async () => {
    const w = world([{ every: 1 }, { every: 1 }], { tell: async (t) => { if (t === 't0') throw new Error('out of reach'); return { text: 'ok' }; } });
    const of = (t: string) => w.told.filter((x) => x.tunnel === t).length;
    for (let i = 0; i < 40; i++) { w.tick(5); await w.pulse(6000); }
    expect(of('t1')).toBe(40); expect(of('t0')).toBeGreaterThan(1); expect(of('t0')).toBeLessThan(5);
  });
  it('stops, with why, where what a world may spend by itself is spent', async () => {
    const w = world([{ every: 1 }], { tell: async () => { throw Object.assign(new Error('spent'), { code: 'turns_limit', until: 3_600_000 }); } });
    await w.pulse(); w.tick(9); await w.pulse(1_000_000); expect(w.told).toHaveLength(1);
    expect(w.runner.resting()).toMatchObject({ why: 'spent' });
    await w.pulse(3_600_000); expect(w.told).toHaveLength(2);
  });
  it('is handed what its row gives, and a question the world cannot answer is left out', async () => {
    const w = world([{ gives: ['yard:crane(A, B)', 'gone:kind(X)'], brief: 'Mind the cranes.' }]);
    w.answers.set('yard:crane(A, B)', Array.from({ length: 80 }, (_, i) => [`crane ${i}`, i]));
    await w.pulse();
    expect(w.told[0]!.note).toContain('crane 0, 0'); expect(w.told[0]!.note).toContain('and 40 more'); expect(w.told[0]!.note).toContain('Mind the cranes.'); expect(w.told[0]!.note).not.toContain('gone:kind');
    expect(w.told[0]!.note.length).toBeLessThan(6000);
  });
  it('a world that keeps no such rows wakes no one, and says nothing', async () => {
    const r = await readWakes({ query: async () => { throw new Error('no kind'); }, request: async () => undefined });
    expect(r).toEqual([]);
    expect(wakeNote({ tunnel: 'king', now: 90, last: 30, brief: '', given: [], changed: undefined })).toContain('60 minutes');
  });
});

describe('what a host does with it', () => {
  it('gives a tunnel its turn as one no one asked for, and stops no reply that a person waits on', async () => {
    const runs: { text: string; alone?: boolean; aborted: () => boolean }[] = [];
    let answer!: () => void;
    const send = tunnelHandler<object, null, string>({
      runner: {
        async tell(run, text, output) {
          runs.push({ text, ...(run.alone ? { alone: true } : {}), aborted: () => run.signal.aborted });
          if (text === 'a line') await new Promise<void>((r) => (answer = r));
          output(`did ${text}`, true);
          return { turns: [] };
        },
        memoryOf: async () => null,
      },
      file: async () => 'words', manifest: async () => ({ asks: { models: { tunnels: ['crier'] } } }), contract: async () => ({ tunnels: [{ name: 'crier', description: 'Cries.' }] }),
      engine: () => ({}), models: async () => ({ models: null, job: (t) => t }), reality: 'Salt Harbor',
    });
    const line = send('crier', 'a line', () => undefined);
    await new Promise((r) => setTimeout(r, 5));
    expect(await send.turn('crier', 'a note')).toEqual({ text: 'did a note' });
    expect(runs.map(({ text, alone }) => ({ text, alone }))).toEqual([{ text: 'a line', alone: undefined }, { text: 'a note', alone: true }]);
    expect(runs[0]!.aborted()).toBe(false);
    answer(); await line;
  });
  it('says so to the page in its hello, and says nothing where it does not', async () => {
    const hello = async (turns?: 'host') => {
      const [a, b] = pairedTransports();
      new HostBridge(a, { manifest: Manifest.parse({ name: 'crier', kind: 'pack', version: '1.0.0', owner: '@ironwrit', engine: '^2' }), engine: new EngineRelay({ url: 'http://engine.invalid', token: 'x' }), reality: { name: 'Salt Harbor', version: '1.0.0' }, display: { theme: 'light', textSize: 'default', contrast: 'default', motion: 'full', language: 'en' }, frame: { agent: { width: 1, height: 1 }, menu: { width: 1, height: 1 } }, ...(turns ? { turns } : {}) });
      return (await connectHost(b)).hello.folder;
    };
    expect((await hello('host')).turns).toBe('host');
    expect(await hello()).not.toHaveProperty('turns');
  });
});
