import { describe, expect, it } from 'vitest';
import { contentFrom, contentSetup, modulesStanding, readContent, renewing, takeOut, takingOut, typed, type Content, type KindOf, type ReadsReality, type ThingView } from '../src/index.js';

/** A Reality held in memory: what the functions read of one, and setups as the engine makes them. */
class Small implements ReadsReality {
  things = new Map<number, ThingView>(); next = 1;
  put(s: { things: any[]; links: any[] }): Record<string, number> {
    const names: Record<string, number> = {};
    for (const t of s.things) names[t.id] = this.next++;
    const at = (x: string) => (x.startsWith('#') ? Number(x.slice(1)) : names[x]!);
    const val = (v: any): any => (typeof v === 'string' && v.startsWith('@') ? { t: 'entity', v: at(v.slice(1)) } : typeof v === 'number' ? { t: 'int', v } : { t: 'text', v });
    const fields = (o: any) => Object.entries(o ?? {}).map(([k, v]) => [k, val(v)] as [string, any]);
    for (const t of s.things) this.things.set(names[t.id]!, { entity: names[t.id]!, components: Object.entries(t.components).map(([kind, f]) => ({ kind, fields: fields(f) })), outgoing: [], incoming: [] });
    for (const l of s.links) { const [f, t] = [at(l.from), at(l.to)], x = fields(l.fields); this.things.get(f)!.outgoing.push({ kind: l.kind, other: t, fields: x }); this.things.get(t)!.incoming.push({ kind: l.kind, other: f, fields: x }); }
    return names;
  }
  field(e: number, kind: string, name: string, v: any) { this.things.get(e)!.components.find((c) => c.kind === kind)!.fields.find(([n]) => n === name)![1].v = v; }
  async entity(e: number) { return this.things.get(e) ?? null; }
  async query(q: string) {
    if (q.startsWith('ew:item(')) return { columns: ['I', 'N', 'V'], rows: [...this.things.values()].flatMap((t) => t.components.filter((c) => c.kind === 'ew:item').map((c) => [{ t: 'entity', v: t.entity }, ...['name', 'version'].map((f) => c.fields.find(([n]) => n === f)![1])])) };
    const m = /^ew:(from_item|fastened_to)\((?:T, )?entity\((\d+)\)/.exec(q)!, x = this.things.get(Number(m[2]))!, from = m[1] === 'from_item';
    return { columns: ['T', from ? 'K' : 'E'], rows: (from ? x.incoming : x.outgoing).filter((l) => l.kind === `ew:${m[1]}`).map((l) => [{ t: 'entity', v: l.other }, l.fields[0]![1]]) };
  }
}
const kinds: KindOf[] = [
  { id: 'ew:metadata', fields: [{ name: 'name', type: 'text' }, { name: 'summary', type: 'text' }] },
  { id: 'ew:being', fields: [{ name: 'born', type: 'int', description: 'World time when they were born.' }, { name: 'age', type: 'int', description: 'Worked out.' }] },
  { id: 'ew:here', description: 'Who is here. Kept by this structure.', fields: [] },
];
const town: Content = {
  opens: [{ name: 'land', says: 'the land it lies in', fits: '', needed: true }],
  things: [{ id: 'inn', components: { 'ew:metadata': { name: 'The Hound', summary: 'An inn.' } } }, { id: 'mara', components: { 'ew:metadata': { name: 'Mara', summary: 'Keeps the inn.' }, 'ew:being': { born: '@now-1000' }, 'ew:depends': { on: '@inn' } } }],
  links: [{ kind: 'ew:within', from: 'inn', to: '$land' }, { kind: 'ew:at', from: 'mara', to: 'inn' }],
};
async function put() {
  const w = new Small(), land = w.put({ things: [{ id: 'land', components: { 'ew:metadata': { name: 'The valley' } } }, { id: 'tom', components: { 'ew:metadata': { name: 'Tom' } } }], links: [] });
  const names = w.put(contentSetup(town, { item: { name: 'hound', version: '1.0.0', author: '@me' }, filled: { land: land.land! }, now: 5000 }) as any);
  return { w, land: land.land!, tom: land.tom!, inn: names.inn!, mara: names.mara!, record: names.the_module! };
}

describe('a module\'s content in a Reality', () => {
  it('reads a moment, and keeps now from being the name of a thing', () => {
    expect(readContent(new Map([['content.json', JSON.stringify(town)]]))).toMatchObject({ valid: true });
    expect(readContent(new Map([['content.json', JSON.stringify({ things: [{ id: 'now', components: {} }] })]]))).toMatchObject({ valid: false });
    expect(typed('@now-60', 'int', 100)).toEqual({ t: 'int', v: 40 });
    expect(typed('@ann', { optional: 'entity' }, 0, () => 7)).toEqual({ t: 'entity', v: 7 });
    expect(typed(null, { optional: 'int' })).toEqual({ t: 'nothing' });
    expect(typed(['a'], { list: 'text' })).toEqual({ t: 'list', v: [{ t: 'text', v: 'a' }] });
  });
  it('is found again with what it was fastened to, and somebody is as old as the module says', async () => {
    const { w, land, inn, mara, record } = await put();
    expect(await modulesStanding(w)).toEqual([{ record, name: 'hound', version: '1.0.0', things: { inn, mara }, filled: { land } }]);
    expect(w.things.get(mara)!.components.find((c) => c.kind === 'ew:being')!.fields[0]![1].v).toBe(4000);
  });
  it('tells what would go and who holds on to it, and lets go of what stays', async () => {
    const { w, tom, inn, mara, record } = await put();
    w.put({ things: [{ id: 'tie', components: { 'ew:tie': {} } }], links: [{ kind: 'ew:at', from: `#${tom}`, to: `#${inn}` }, { kind: 'ew:here', from: `#${tom}`, to: `#${inn}` }, { kind: 'ew:party', from: 'tie', to: `#${tom}` }, { kind: 'ew:party', from: 'tie', to: `#${mara}` }] });
    const [s] = await modulesStanding(w), plan = await takingOut(w, s!, town, kinds);
    expect(plan.goes.map((g) => g.name)).toEqual(['The Hound', 'Mara']);
    expect(plan.held.map((h) => [h.name, h.by.map((b) => b.name.replace(/ \(#\d+\)/, ''))])).toEqual([['The Hound', ['Tom']], ['Mara', ['tie with Tom']]]);
    expect(takeOut(s!, plan, [mara])).toEqual([{ op: 'remove', entity: mara, kind: 'ew:depends' }, { op: 'despawn', entity: inn, cascade: true }, { op: 'unrelate', kind: 'ew:from_item', from: mara, to: record }, { op: 'despawn', entity: record, cascade: true }]);
    expect(takeOut(s!, plan, [mara], true).map((c) => c.op)).toEqual(['remove', 'insert', 'unrelate', 'relate', 'insert']);
  });
  it('brings a later version to what is as it was, and keeps what has changed here', async () => {
    const { w, inn, mara, record } = await put(), later = structuredClone(town);
    later.things[0]!.components['ew:metadata']!.name = 'The Old Hound'; later.things[1]!.components['ew:metadata']!.summary = 'Keeps the old inn.'; later.things[1]!.components['ew:being']!.born = '@now-2000';
    later.things.push({ id: 'dog', components: { 'ew:metadata': { name: 'Rag' } } }); later.links.push({ kind: 'ew:at', from: 'dog', to: 'inn' });
    w.field(mara, 'ew:metadata', 'summary', 'Drinks.');
    const [s] = await modulesStanding(w), r = await renewing(w, s!, town, later, { version: '1.1.0', now: 9000, kinds });
    expect(r.setup.things).toEqual([{ id: 'dog', components: { 'ew:metadata': { name: 'Rag' } } }]);
    expect(r.setup.links).toEqual([{ kind: 'ew:at', from: 'dog', to: `#${inn}` }, { kind: 'ew:from_item', from: 'dog', to: `#${record}`, fields: { local: 'dog' } }]);
    expect(r.changes).toEqual([
      { op: 'set', entity: inn, kind: 'ew:metadata', field: 'name', value: { t: 'text', v: 'The Old Hound' } },
      { op: 'set', entity: mara, kind: 'ew:being', field: 'born', value: { t: 'int', v: 3000 } },
      { op: 'set', entity: record, kind: 'ew:item', field: 'version', value: { t: 'text', v: '1.1.0' } },
    ]);
    expect(r.kept).toEqual([{ key: 'mara', kind: 'ew:metadata', field: 'summary', here: 'Drinks.', now_in_module: 'Keeps the old inn.' }]);
  });
  it('makes a module of a part of a Reality, with its ties and its open ends', async () => {
    const { w, tom, inn, mara } = await put();
    w.put({ things: [{ id: 'tie', components: { 'ew:tie': {} } }], links: [{ kind: 'ew:here', from: `#${tom}`, to: `#${inn}` }, { kind: 'ew:party', from: 'tie', to: `#${inn}` }, { kind: 'ew:party', from: 'tie', to: `#${mara}` }] });
    const c = await contentFrom(w, [inn, mara], { now: 6000, kinds, links: [] });
    expect(c.things.map((t) => t.id)).toEqual(['the_hound', 'mara', 'tie']);
    expect(c.things[1]!.components).toEqual({ 'ew:metadata': { name: 'Mara', summary: 'Keeps the inn.' }, 'ew:being': { born: '@now-2000' }, 'ew:depends': { on: '@the_hound' } });
    expect(c.opens).toEqual([{ name: 'the_valley', says: 'The valley', fits: '', needed: false }]);
    expect(readContent(new Map([['content.json', JSON.stringify(c)]]))).toMatchObject({ valid: true });
  });
});
