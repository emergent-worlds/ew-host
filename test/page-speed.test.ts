import { describe, expect, it } from 'vitest';
import { PageSpeed } from '../src/play/index.js';

function clock(speed = 1) {
  const at = { speed }, asked: string[] = [];
  const engine = {
    query: async (q: string) => (asked.push(q), { columns: ['C', 'V'], rows: [[{ t: 'entity', v: 1 }, { t: 'float', v: at.speed }]] }),
    request: async (commands: object[]) => { for (const c of commands as { field: string; value: { v: number } }[]) if (c.field === 'speed') at.speed = c.value.v; },
  };
  const page = new PageSpeed(() => engine), give = (v: number) => ({ commands: [{ op: 'set', entity: 1, kind: 'engine:clock', field: 'speed', value: { t: 'float', v } }] });
  return { at, asked, page, ask: async (v: number) => { const r = give(v); await page.before(r); await engine.request(r.commands); } };
}

describe('the speed a page gave the clock', () => {
  it('is set back to what it was once the page has gone', async () => {
    const c = clock(2);
    await c.ask(4000); await c.ask(9000);
    expect(await c.page.gone()).toBe(true);
    expect(c.at.speed).toBe(2);
    expect(await c.page.gone()).toBe(false);
  });
  it('is let be where the page slowed it again itself, or somebody else has given it another since', async () => {
    const c = clock(2);
    await c.ask(4000); await c.ask(2);
    expect(await c.page.gone()).toBe(false);
    await c.ask(4000); c.at.speed = 5;
    expect(await c.page.gone()).toBe(false);
    expect(c.at.speed).toBe(5);
  });
  it('costs nothing where a page asks for anything else', async () => {
    const c = clock();
    await c.page.before({ commands: [{ op: 'set', entity: 1, kind: 'engine:clock', field: 'paused', value: { t: 'bool', v: false } }, { op: 'spawn' }] });
    await c.page.before(undefined);
    expect(c.asked).toEqual([]);
  });
});
