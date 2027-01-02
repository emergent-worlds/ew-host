import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { likeStart, NOTHING_START, playedWithRange, rowsFile, setStart, STANDARD_ROWS, STANDARD_START, STANDARD_STRUCTURES, startFiles, startingRows, StartRefused } from '../src/index.js';
import { readManifest } from '../src/manifest.js';

const parsed = (files: { path: string; text: string }[]) => Object.fromEntries(files.map((f) => [f.path, JSON.parse(f.text)]));

describe('what a new Reality starts with', () => {
  it("the standard set is today's: pack 3, its four modules, their structures and the rows those cannot do without", () => {
    const f = parsed(startFiles('Kestrel Yards', 'ironwrit', { ...STANDARD_START, seed: 7 }));
    expect(f['manifest.json']).toMatchObject({ name: 'kestrel-yards', engine: '^2', uses: { 'narrative-protagonist': '^3', atlas: '^1', icons: '^1', pictures: '^1', 'sounds-of-places': '^1' }, asks: { grants: [{ action: 'read', kind: '*' }] } });
    expect(f['manifest.json'].structures).toEqual(Object.fromEntries(STANDARD_STRUCTURES.map((s) => [s, '^2'])));
    expect(f['reality.json']).toMatchObject({ seed: 7, tick_length: 10, speed: 1, structures: [...STANDARD_STRUCTURES], setups: STANDARD_ROWS.map(rowsFile) });
    expect(readManifest(JSON.stringify(f['manifest.json'])).valid).toBe(true);
  });

  // The structures lie beside this repository where somebody works on both; the rows that are listed are held to them.
  const items = fileURLToPath(new URL('../../structures/items/', import.meta.url));
  it.skipIf(!existsSync(items))('the rows listed are those of the structures as they stand', async () => {
    const json = (path: string) => (existsSync(items + path) ? JSON.parse(readFileSync(items + path, 'utf8')) : null);
    const form = async (name: string) => ({ name, relies_on: json(`${name.slice(3)}/manifest.json`).structures ?? {}, starting: json(`${name.slice(3)}/starting.json`) });
    expect([...(await startingRows(STANDARD_STRUCTURES, form))].sort()).toEqual(STANDARD_ROWS.map(rowsFile).sort());
  });

  it('rows come after those of what a structure relies on', async () => {
    const forms: Record<string, { name: string; relies_on: Record<string, string>; starting: { things: unknown[] } | null }> = {
      'ew:a': { name: 'ew:a', relies_on: { 'ew:b': '^2' }, starting: { things: [1] } },
      'ew:b': { name: 'ew:b', relies_on: { 'ew:c': '^2' }, starting: null },
      'ew:c': { name: 'ew:c', relies_on: {}, starting: { things: [1] } },
    };
    expect(await startingRows(['ew:a', '@ana/own'], async (n) => forms[n])).toEqual([rowsFile('ew:c'), rowsFile('ew:a')]);
  });

  it('an earlier Reality is played with the earlier pack, and any other with today\'s', () => {
    expect(playedWithRange({ 'ew:place': '^1' })).toBe('^2');
    expect(playedWithRange({ 'ew:place': '^2.1' })).toBe('^3');
    expect(playedWithRange({ '@ana/tide:pool': '^0.2.0' })).toBe('^3');
  });

  it('like a new one: what only came along keeps its major', async () => {
    const like = await likeStart(async (p) => {
      const v = ({ 'manifest.json': { uses: {}, structures: { 'ew:place': '^2' } }, 'reality.json': {}, 'state/reality.json': { structures: [{ name: 'ew:place', version: '2.1.0' }, { name: 'ew:group', version: '2.0.0' }, { name: 'ew:odd' }] } } as Record<string, unknown>)[p];
      return v ? JSON.stringify(v) : null;
    });
    expect(like.structures).toEqual([{ name: 'ew:place', range: '^2' }, { name: 'ew:group', range: '^2' }, { name: 'ew:odd', range: '^2' }]);
  });

  it('a name given without a range takes the newest major', () => {
    const s = setStart({ structures: [{ name: 'ew:place' }], pack: { name: 'narrative-protagonist' } });
    expect([s.structures[0]!.range, s.uses['narrative-protagonist']]).toEqual(['*', '*']);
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
