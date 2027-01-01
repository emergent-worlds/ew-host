import { describe, expect, it } from 'vitest';
import { ForecastRunner, changesIn, tickFor, type CopiesAsk } from '../src/play/index.js';

const T = (v: string) => ({ t: 'text', v }), I = (v: number) => ({ t: 'int', v }), E = (v: number) => ({ t: 'entity', v });
/** A Reality with one look ahead (7) with two items (8, 9), and somebody (3). */
function world(o: { also?: string; supposes?: boolean; copies?: number; running?: boolean; answer?: (ask: CopiesAsk, n: number) => unknown } = {}) {
  const wrote: any[][] = [], asked: CopiesAsk[] = []; let status = o.running ? 'running' : 'asked', n = 0;
  const runner = new ForecastRunner({
    engine: {
      query: async (q) => {
        if (q.includes('status: "running"')) return { columns: ['F'], rows: status === 'running' ? [[E(7)]] : [] };
        if (q.includes('status: "asked"')) return { columns: ['F', 'A', 'N', 'T', 'Z', 'L', 'C', 'W', 'D'], rows: status === 'asked' ? [[E(7), I(43_200), I(o.copies ?? 2), { t: 'float', v: 0 }, I(1_000), T(o.also ?? ''), E(1), I(1_060), I(60)]] : [] };
        if (q.startsWith('ew:supposed_in')) return { columns: ['R'], rows: o.supposes ? [[E(12)]] : [] };
        if (q === 'ew:metadata(X)') return { columns: ['X'], rows: [[E(3)]] };
        throw new Error(q);
      },
      request: async () => undefined,
      settle: async (c) => { wrote.push([...c]); for (const x of c as any[]) { if (x.field === 'done') status = 'answered'; if (x.field === 'refused') status = 'refused'; } },
    },
    copies: async (ask) => { asked.push(ask); const a = o.answer?.(ask, ++n); if (a instanceof Error) throw a; const row = (came: number, who: unknown) => [E(8), I(came), I(1), { t: 'float', v: 2.5 }, who]; return { runs: ask.seeds.map((seed) => ({ seed, ticks: ask.ticks, without: { columns: ['A', 'T', 'N', 'V', 'X'], rows: [row(5_000, E(3)), row(-1, { t: 'nothing' })] }, with: { columns: ['A', 'T', 'N', 'V', 'X'], rows: [row(2_000, E(99))] } })), ...(a as object | undefined) } as never; },
    wait: async () => undefined,
  });
  return { runner, wrote, asked, sets: () => wrote.flat().filter((c) => c.op === 'set').map((c) => [c.entity, c.field, c.value.v]), findings: () => wrote.flat().filter((c) => c.op === 'spawn') };
}

describe('a look ahead that stands in a Reality', () => {
  it('is run once in as many copies as it asks for, and each copy is filed as it came out', async () => {
    const w = world(); await w.runner.pulse(); await w.runner.pulse();
    expect(w.runner.holds).toBe(true); expect(w.asked).toHaveLength(1);
    expect(w.asked[0]).toMatchObject({ seeds: [1, 2], tick_length: 180, changes: [], query: 'ew:item_of(A, entity(7)), ew:forecast_item(A, came: T, times: N, value: V, who: X)' });
    expect(w.asked[0]!.ticks * 180).toBeGreaterThan(43_200);
    expect(w.sets()).toEqual([[7, 'taken', true], [7, 'done', true]]);
    expect(w.findings()).toHaveLength(4);
    expect(w.findings()[0]).toEqual({ op: 'spawn', then: [
      { op: 'insert', entity: 0, kind: 'ew:finding', fields: [['copy', I(1)], ['supposed', { t: 'bool', v: false }], ['came', I(5_000)], ['times', I(1)], ['value', { t: 'float', v: 2.5 }]] },
      { op: 'relate', kind: 'ew:finding_of', from: 0, to: 8, fields: [] }, { op: 'relate', kind: 'ew:found_for', from: 0, to: 3, fields: [] },
    ] });
  });
  it('is run with what was to be different as well, and names nobody who is only in a copy', async () => {
    const w = world({ supposes: true, also: '[{"op":"despawn","entity":4}]', copies: 9 }); await w.runner.pulse();
    expect(w.asked.map((a) => a.seeds)).toEqual([[1, 2, 3, 4, 5, 6, 7, 8], [9]]);
    expect(w.asked[0]!.changes).toEqual([{ op: 'despawn', entity: 4 }, { op: 'set', entity: 7, kind: 'ew:forecast', field: 'supposed', value: { t: 'bool', v: true } }]);
    const changed = w.findings().filter((c) => c.then[0].fields[1][1].v); expect(changed).toHaveLength(9); expect(changed[0].then).toHaveLength(2);
  });
  it('says how far it got, waits for a busy engine, and says why where it cannot be run', async () => {
    const short = world({ answer: (ask) => ({ runs: [{ seed: 1, ticks: 100, without: { columns: ['A', 'T', 'N', 'V', 'X'], rows: [] } }] }) }); await short.runner.pulse();
    expect(short.sets()).toContainEqual([7, 'reached', 1_060 + 100 * 180 - 1_000]);
    const busy = world({ answer: (_a, n) => (n < 3 ? Object.assign(new Error('busy'), { busy: true }) : undefined) }); await busy.runner.pulse();
    expect(busy.asked).toHaveLength(3); expect(busy.sets()).toContainEqual([7, 'done', true]);
    const no = world({ answer: () => new Error('There is no room for the copies.') }); await no.runner.pulse();
    expect(no.sets()).toEqual([[7, 'taken', true], [7, 'refused', 'There is no room for the copies.']]);
    const unread = world({ also: 'burn it' }); await unread.runner.pulse(); expect(unread.asked).toHaveLength(0); expect(unread.sets()[0]![1]).toBe('refused');
    const broken = world({ running: true }); await broken.runner.pulse(); expect(broken.sets()).toEqual([[7, 'refused', 'It was broken off. Ask again.']]);
  });
  it('takes the length of a tick that is asked for, else one that is soon done', () => {
    expect([tickFor(1_000, 60, 0), tickFor(5_256_000, 60, 0), tickFor(5_256_000, 60, 1440), tickFor(10, 1, 0.5)]).toEqual([60, 21_900, 1440, 1]);
    expect([changesIn(''), changesIn('{"op":"despawn","entity":1}'), changesIn('[1]'), changesIn('x')]).toEqual([[], [{ op: 'despawn', entity: 1 }], null, null]);
  });
});
