/** What a module brings beside or instead of code, and the slots of any pack (command-center #575). */
import { describe, expect, it } from 'vitest';
import { checkItem, connectHost, contentSetup, EngineRelay, HostBridge, itemFiles, kindsIn, Manifest, markOf, pairedTransports, readContent, type Content, type Filler, type HostHandlers } from '../src/index.js';

const files = (o: Record<string, unknown>) => new Map(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
const manifest = { name: 'kestrel-inn', kind: 'module', version: '1.0.0', owner: '@mercerpress', description: 'An inn with its people.', engine: '^2', structures: { 'ew:metadata': '^2' } };
const inn = {
  opens: [{ name: 'town', says: 'the town it stands in', fits: 'ew:place(X)', needed: true }, { name: 'rival', says: 'an inn it competes with' }],
  things: [{ id: 'inn', components: { 'ew:metadata': { name: 'The Kestrel' }, 'x:sign': { shows: '@bird', faces: '@$rival' } } }, { id: 'bird', components: {} }],
  links: [{ kind: 'ew:within', from: 'inn', to: '$town' }, { kind: 'x:envies', from: 'inn', to: '$rival', fields: { since: 3 } }],
};
const read = (o: Record<string, unknown>) => readContent(files(o));
const valid = (o: Record<string, unknown>): Content => { const r = read(o); if (!r?.valid) throw new Error(JSON.stringify(r)); return r.content; };

describe('the content of a module', () => {
  it('is read from content.json and what stands under content/, and says where something is named that is not there', () => {
    expect(readContent(files({ 'manifest.json': manifest }))).toBeNull();
    const c = valid({ 'content.json': inn, 'content/people.json': { things: [{ id: 'keeper' }], links: [{ kind: 'x:runs', from: 'keeper', to: 'inn' }] } });
    expect([c.opens.length, c.things.length, c.links.length]).toEqual([2, 3, 3]);
    expect(kindsIn(c)).toEqual(['ew:metadata', 'ew:within', 'x:envies', 'x:runs', 'x:sign']);
    const bad = read({ 'content.json': { opens: inn.opens, things: [{ id: 'inn' }, { id: '#4' }], links: [{ kind: 'x:y', from: 'inn', to: 'nobody' }, { kind: 'x:y', from: 'inn', to: '$sea' }] }, 'content/b.json': { opens: [], things: [{ id: 'inn' }] } });
    expect(bad && !bad.valid && bad.issues.map((i) => `${i.path}: ${i.message}`)).toEqual([
      'content.json: things.1: a thing has an id that is not now and does not begin with #, $ or @, and components, each with its fields',
      'content/b.json: opens: a list, in content.json alone', 'content/b.json: things.0: inn is there already, in content.json',
      'content.json: links.0.to: there is no thing nobody in this module', 'content.json: links.1.to: there is no open end sea in this module',
    ]);
  });
  it('becomes one setup, fastened to what is there, with where each thing came from', () => {
    const c = valid({ 'content.json': inn }), item = { name: '@mercerpress/kestrel-inn', version: '1.0.0', author: '@mercerpress' };
    expect(() => contentSetup(c, { item, filled: {} })).toThrow('town is not said: the town it stands in');
    expect(contentSetup(c, { item, filled: { town: 12 }, now: 90 })).toEqual({
      things: [{ id: 'the_module', components: { 'ew:item': { name: '@mercerpress/kestrel-inn', kind: 'module', version: '1.0.0', author: '@mercerpress', taken: 90 } } }, { id: 'inn', components: { 'ew:metadata': { name: 'The Kestrel' }, 'x:sign': { shows: '@bird' } } }, { id: 'bird', components: {} }],
      links: [{ kind: 'ew:within', from: 'inn', to: '#12' }, { kind: 'ew:fastened_to', from: 'the_module', to: '#12', fields: { end: 'town' } }, { kind: 'ew:from_item', from: 'inn', to: 'the_module', fields: { local: 'inn' } }, { kind: 'ew:from_item', from: 'bird', to: 'the_module', fields: { local: 'bird' } }],
    });
    const both = contentSetup(c, { item, filled: { town: 12, rival: 14 } });
    expect(both.links).toContainEqual({ kind: 'x:envies', from: 'inn', to: '#14', fields: { since: 3 } });
    expect(both.things[1]).toMatchObject({ components: { 'x:sign': { faces: '@#14' } } });
  });
  it('makes a module whole without any code', () => {
    expect(checkItem(files({ 'manifest.json': manifest, 'content.json': inn })).problems).toEqual([]);
    expect(checkItem(files({ 'manifest.json': manifest })).problems[0]!.message).toContain('no content.json either');
    expect(checkItem(files({ 'manifest.json': manifest, 'content.json': inn, 'contract.json': {} })).problems).toEqual([]);
    expect(checkItem(files({ 'manifest.json': manifest, 'content.json': inn, 'contract.json': { fills: [{ slot: 'map', version: 1 }] } })).problems[0]!.message).toContain("module: name the file that is the module's code");
    for (const fills of [undefined, { slot: 'map', version: 1 }, { giver: 'narrative-protagonist', slot: 'page' }]) expect(checkItem(itemFiles({ kind: 'module', name: 'kestrel-inn', owner: 'mercerpress', description: 'An inn.', ...(fills ? { fills } : {}) })).problems).toEqual([]);
  });
});

describe('a slot of any pack', () => {
  const fill = (f: object) => ({ module: 'm.js', gives: [], fills: [f], tunnels: [], keeps: [], check: { ticks: 1 } }) as never;
  const m = Manifest.parse({ ...manifest, structures: {} });
  const ctx = (gives: Record<string, string[]>) => ({ engine: '2.0.0', structures: {}, items: { pack: '3.0.0' }, gives });
  it('is filled by its name and form, whoever gives it', () => {
    expect(markOf(m, ctx({ pack: ['map', 'map 1'] }), fill({ slot: 'map', version: 1 })).mark).toBe('works');
    expect(markOf(m, ctx({ pack: ['map', 'map 2'] }), fill({ slot: 'map', version: 1 })).reasons).toEqual(['fills the slot map in its form 1, which nothing in this Reality gives, so nothing of it is shown']);
    expect(markOf(m, ctx({ pack: ['page'] }), fill({ giver: 'pack', slot: 'page' })).mark).toBe('works');
  });
  const host = async (handlers: HostHandlers, pageSays = true) => {
    const [a, b] = pairedTransports();
    const bridge = new HostBridge(a, { manifest: Manifest.parse({ name: 'pack', kind: 'pack', version: '3.0.0', owner: '@ironwrit', engine: '^2', asks: { surface: 'full', grants: [{ action: 'read', kind: '*' }, { action: 'write', kind: 'ew:at' }] } }), engine: new EngineRelay({ url: 'http://engine.invalid', token: 'x' }), handlers, reality: { name: 'Salt Harbor', version: '1' }, display: { theme: 'light', textSize: 'default', contrast: 'default', motion: 'full', language: 'en' }, frame: { agent: { width: 1, height: 1 }, menu: { width: 1, height: 1 } } } as never);
    const page = await connectHost(b); await new Promise((r) => setTimeout(r, 5));
    return { bridge, page, pageSays };
  };
  it('is found by the host, in the order the person chose, and a module changes the Reality in its own name', async () => {
    const map: Filler = { slot: 'map', version: 1, item: '@mercerpress/globe', label: 'the globe', description: '', module: '/uses/@mercerpress/globe/module.js', folder: '/uses/@mercerpress/globe/' };
    const chosen: unknown[] = [], asked: unknown[] = [];
    const { page, bridge } = await host({ fillers: async () => [map], chooseFillers: async (s, i) => void chosen.push([s, i]), engineOf: async (item) => (item === map.item ? { request: async (r: unknown) => (asked.push(r), { done: true }) } : undefined) as never });
    expect(await page.fillers()).toEqual([map]);
    await page.chooseFillers('map', [map.item]); expect(chosen).toEqual([['map', [map.item]]]);
    await page.request({ commands: [{ op: 'despawn', entity: 3 }] } as never, map.item); expect(asked).toHaveLength(1);
    await expect(page.request({ commands: [{ op: 'despawn', entity: 3 }] } as never, '@x/other')).rejects.toThrow('no module of this Reality');
    const said: unknown[] = []; page.onSaid((...a) => void said.push(a));
    expect(bridge.callSaid(9, 'text', 'The tide', false)).toBe(true); await new Promise((r) => setTimeout(r, 5));
    expect(said).toEqual([[9, 'text', 'The tide', false]]);
  });
  it('asks nothing of a host that has no such answer', async () => {
    const { page } = await host({});
    await expect(page.fillers()).rejects.toThrow();
  });
});
