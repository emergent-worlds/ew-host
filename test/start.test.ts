import { describe, expect, it } from 'vitest';
import { likeStart, NOTHING_START, setStart, STANDARD_START, startFiles, StartRefused } from '../src/index.js';
import { readManifest } from '../src/manifest.js';

const parsed = (files: { path: string; text: string }[]) => Object.fromEntries(files.map((f) => [f.path, JSON.parse(f.text)]));

describe('what a new Reality starts with', () => {
  it('the standard set is written as it always was', () => {
    const files = startFiles('Kestrel Yards', 'ironwrit', { ...STANDARD_START, seed: 7 });
    const names = ['ew:metadata', 'ew:calendar', 'ew:place', 'ew:position', 'ew:route', 'ew:being', 'ew:state', 'ew:level', 'ew:connection', 'ew:event', 'ew:horizon', 'ew:lifecycle', 'ew:schedule', 'ew:template', 'ew:scale', 'ew:capacity', 'ew:population', 'ew:provenance'];
    const manifest = { name: 'kestrel-yards', kind: 'reality', version: '0.1.0', owner: '@ironwrit', engine: '^2', uses: { 'narrative-protagonist': '^2' }, structures: Object.fromEntries(names.map((s) => [s, '^1'])), asks: { grants: [{ action: 'read', kind: '*' }] } };
    const start = { name: 'Kestrel Yards', item: 'kestrel-yards', version: '1', author: '@ironwrit', seed: 7, tick_length: 10, speed: 1, structures: names, setups: ['structures:templates/standard.json', 'structures:templates/populations.json'] };
    expect(files).toEqual([{ path: 'manifest.json', text: `${JSON.stringify(manifest, null, 2)}\n` }, { path: 'reality.json', text: `${JSON.stringify(start, null, 2)}\n` }]);
  });

  it('each new one draws its chances for itself, never from the numbers a preview runs with', () => {
    const seeds = Array.from({ length: 20 }, () => parsed(startFiles('Bare', '@me', NOTHING_START))['reality.json'].seed as number);
    expect(new Set(seeds).size).toBe(20);
    expect(seeds.every((n) => Number.isSafeInteger(n) && n >= 1_000)).toBe(true);
  });

  it('nothing is nothing: no structure, no template, no pack', () => {
    const f = parsed(startFiles('Bare', '@me', NOTHING_START));
    expect(f['manifest.json']).toMatchObject({ uses: {}, structures: {} });
    expect(f['reality.json']).toMatchObject({ structures: [], setups: [] });
    expect(readManifest(JSON.stringify(f['manifest.json'])).valid).toBe(true);
  });

  it('a set holds what it names, and what its templates are made of', () => {
    const f = parsed(startFiles('Tide', '@me', setStart({ structures: [{ name: 'ew:calendar' }, { name: '@ana/tide:pool', range: '^0.2.0' }], templates: ['populations'], pack: { name: '@ana/pools', range: '^1.0.0' } })));
    expect(f['manifest.json'].uses).toEqual({ '@ana/pools': '^1.0.0' });
    expect(f['manifest.json'].structures).toMatchObject({ 'ew:calendar': '^1', '@ana/tide:pool': '^0.2.0', 'ew:population': '^1' });
    expect(f['reality.json'].structures.slice(0, 2)).toEqual(['ew:calendar', '@ana/tide:pool']);
    expect(f['reality.json'].setups).toEqual(['structures:templates/populations.json']);
    expect(setStart({ structures: [] }).uses).toEqual({});
    expect(() => setStart({ templates: ['castles'] })).toThrow(StartRefused);
  });

  const folder: Record<string, unknown> = {
    'manifest.json': { uses: { 'narrative-protagonist': '^2', '@ana/bells': '^1.0.0' }, structures: { 'ew:metadata': '^1.2', '@ana/tide:pool': '^0.2.0' } },
    'reality.json': { seed: 9, tick_length: 5, speed: 2, structures: ['ew:metadata', '@ana/tide:pool'], setups: ['structures:templates/standard.json', 'setup.json'], paused: true },
    'state/reality.json': { structures: [{ name: 'engine:core', version: '2.5.0' }, { name: 'ew:metadata', version: '1.3.0' }, { name: 'tide:pool', version: '0.2.0' }, { name: 'yard:crane', version: '0.1.0', description: 'A crane.', components: [] }, { name: 'ew:news', version: '1.0.0' }] },
  };
  const read = (over: Record<string, unknown> = {}) => async (path: string) => { const v = { ...folder, ...over }[path]; return v === undefined || v === null ? null : JSON.stringify(v); };

  it('like a world: its structures as they stand now, its templates, pack and modules, and none of its contents', async () => {
    const like = await likeStart(read());
    const files = startFiles('Second', '@me', like), f = parsed(files);
    expect(f['manifest.json'].uses).toEqual({ 'narrative-protagonist': '^2', '@ana/bells': '^1.0.0' });
    expect(f['manifest.json'].structures).toEqual({ 'ew:metadata': '^1.2', '@ana/tide:pool': '^0.2.0', 'ew:news': '^1' });
    expect(f['reality.json']).toMatchObject({ seed: expect.any(Number), tick_length: 5, speed: 2, structures: ['ew:metadata', '@ana/tide:pool', 'ew:news'], setups: ['structures:templates/standard.json'], local_structures: ['structures/yard-crane.json'] });
    expect(f['structures/yard-crane.json']).toMatchObject({ name: 'yard:crane', description: 'A crane.' });
    expect(files.map((x) => x.path).sort()).toEqual(['manifest.json', 'reality.json', 'structures/yard-crane.json']);
  });

  it('like a world never opened: what it starts with, its own structures read from its folder', async () => {
    const like = await likeStart(read({ 'state/reality.json': null, 'reality.json': { structures: ['ew:metadata'], local_structures: ['mine.json'] }, 'mine.json': { name: 'yard:crane', version: '0.1.0' } }));
    expect(like.structures.map((s) => s.name)).toEqual(['ew:metadata']);
    expect(like.own).toEqual([{ name: 'yard:crane', version: '0.1.0' }]);
  });

  it('two structures of one world never share a file, and a folder that is no engine 2 Reality is refused', async () => {
    const like = await likeStart(read({ 'state/reality.json': { structures: [{ name: 'a:b-c' }, { name: 'a-b:c' }] } }));
    expect(new Set(startFiles('X', '@me', like).map((x) => x.path)).size).toBe(4);
    await expect(likeStart(async () => null)).rejects.toThrow(StartRefused);
  });
});
