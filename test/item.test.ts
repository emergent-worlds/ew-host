import { describe, expect, it } from 'vitest';
import { checkItem, itemFiles, ITEM_KINDS, nextVersion, type ScriptRead } from '../src/index.js';

/** A stand-in for the host's reader: a line saying BROKEN does not read. */
const reader = (source: string): ScriptRead => {
  const at = source.split('\n').findIndex((l) => l.includes('BROKEN'));
  return { ...(at >= 0 ? { problem: { line: at + 1, message: 'Unexpected token' } } : {}), exportsDefault: source.includes('export default'), imports: [...source.matchAll(/from '([^']+)'/g)].map((m) => m[1]!) };
};
const make = (kind: (typeof ITEM_KINDS)[number], name = 'rain-bell') => itemFiles({ kind, name: kind === 'structure' ? 'rain:bell' : name, owner: 'me', description: 'A bell.' });
/** A module of code: what it fills is a slot, so its first files hold a script. */
const code = () => itemFiles({ kind: 'module', name: 'rain-bell', owner: 'me', description: 'A bell.', fills: { slot: 'map', version: 1 } });
const said = (files: Map<string, string | null>) => checkItem(files, reader).problems.map((p) => `${p.path}${p.line ? `:${p.line}` : ''} ${p.message}`);

describe('the check of an item as it is written', () => {
  it.each(ITEM_KINDS)('the first files of a %s are whole', (kind) => { expect(said(make(kind))).toEqual([]); });
  it('the first files of a module of code are whole', () => { expect(said(code())).toEqual([]); });
  it('says which file and which line does not read', () => {
    const f = code(); f.set('module.js', 'export default {\n  mount() {\n BROKEN');
    expect(said(f)).toEqual(['module.js:3 Unexpected token']);
  });
  it('holds a module to its slot, its file and its default export', () => {
    const f = code(); f.set('contract.json', '{"module":"gone.js","fills":[]}');
    expect(said(f)).toEqual(['contract.json fills: name at least one slot, as { "slot": "map", "version": 1 }', 'contract.json module: the item has no file gone.js']);
    const g = code(); g.set('module.js', 'const a = 1;');
    expect(said(g)[0]).toContain('no default export');
    const h = code(); h.delete('contract.json');
    expect(said(h)[0]).toContain('contract.json there is none');
  });
  it('holds a page and its scripts to the item\'s own files', () => {
    const f = make('pack'); f.set('index.html', '<p>\n<script src="https://cdn.example/x.js"></script><img src="crest.svg">'); f.set('page.js', "import x from 'react';\nimport y from './gone.js';");
    expect(said(f)).toEqual(['index.html:2 it loads https://cdn.example/x.js; a page loads only the item\'s own files', 'index.html:2 it loads crest.svg, and the item has no such file', "page.js it imports react; a script imports only the item's own files, by a relative address such as ./other.js", 'page.js it imports ./gone.js, and the item has no such file']);
  });
  it('holds a tunnel to its declaration and its words', () => {
    const f = make('pack'), m = JSON.parse(f.get('manifest.json')!); m.asks.models = { tunnels: ['dealer', 'ghost'] };
    f.set('manifest.json', JSON.stringify(m)); f.set('contract.json', JSON.stringify({ tunnels: [{ name: 'dealer', description: 'Deals.', acts_on: { messages: true } }] }));
    expect(said(f)).toEqual(['contract.json tunnels: the manifest asks a model for ghost, which is not declared here', 'tunnels/dealer.md there is none; it holds the words the tunnel dealer is given']);
  });
  it('holds a structure to its manifest, and refuses what is not made here', () => {
    const f = make('structure'); f.set('structure.json', f.get('structure.json')!.replace('1.0.0', '1.2.0'));
    expect(said(f)[0]).toContain('the manifest is version 1.0.0, the structure 1.2.0');
    const g = make('module'); g.set('manifest.json', g.get('manifest.json')!.replace('"module"', '"reality"'));
    expect(said(g)[0]).toContain('a module, a pack or a structure is made here');
    expect(said(new Map())).toEqual(['manifest.json there is none; every item has one']);
  });
  it('asks that a structure\'s label names what it requires, and reads the rows it comes with', () => {
    const f = make('structure'), put = (path: string, change: (o: Record<string, unknown>) => void) => { const o = JSON.parse(f.get(path)!) as Record<string, unknown>; change(o); f.set(path, JSON.stringify(o)); };
    put('structure.json', (o) => { o.requires = [{ name: 'ew:place', version: '^2' }]; });
    put('manifest.json', (o) => { delete o.structures; });
    expect(said(f)).toEqual(['manifest.json structures: it requires ew:place ^2; name it here too, as { "ew:place": "^2" }']);
    put('manifest.json', (o) => { o.structures = { 'ew:place': '^2' }; });
    expect(said(f)).toEqual([]);
    f.set('starting.json', JSON.stringify({ things: [{ id: 'a', components: { 'rain:bell': {} } }], links: [{ kind: 'rain:near', from: 'a', to: 'b' }] }));
    expect(said(f)).toEqual(['starting.json links.0: there is no thing b in this file']);
    f.set('starting.json', '[]');
    expect(said(f)[0]).toContain('it holds { "things"');
    f.set('starting.json', JSON.stringify({ things: [{ id: 'a', components: {} }] }));
    expect(said(f)).toEqual([]);
  });
  it('reads what its maker says one should have: sentences, each with a question', () => {
    const f = make('structure');
    f.set('checks.json', JSON.stringify([{ says: 'Every bell hangs somewhere.', ask: 'rain:bell(B, name: N), not rain:hangs(B, _)' }]));
    expect(said(f)).toEqual([]);
    f.set('checks.json', '{}');
    expect(said(f)[0]).toContain('it holds a list of { "says"');
    f.set('checks.json', JSON.stringify([{ says: 'every bell hangs somewhere', ask: 'rain:bell(B)' }, { says: 'Every bell rings.' }]));
    expect(said(f)).toEqual(['checks.json 0: says is a whole sentence, from a capital to its stop', 'checks.json 1: a check has says, a sentence, and ask, a question']);
  });
  it('raises the version of a change that names none of its own', () => {
    expect([nextVersion('1.2.3', '1.2.3'), nextVersion('1.2.3', '2.0.0'), nextVersion('1.2.3', '1.0.0'), nextVersion(undefined, '0.1.0')]).toEqual(['1.2.4', '2.0.0', '1.2.4', '0.1.0']);
  });
});

describe('what an item could be saved with, and then failed at', () => {
  const structure = (o: object) => { const f = itemFiles({ kind: 'structure', name: 'tide:pool', owner: '@ana', description: 'Pools.' }); f.set('structure.json', JSON.stringify({ ...JSON.parse(f.get('structure.json')!), ...o })); return checkItem(f).problems.map((p) => p.message); };
  it('a default the engine refuses, and one it takes', () => {
    const field = (d: unknown) => ({ components: [{ id: 'tide:pool', description: 'A pool.', fields: [{ name: 'depth', type: 'int', description: 'How deep.', default: d }] }] });
    expect(structure(field(3)).join(' ')).toContain('a default is written with its type');
    expect(structure(field({ t: 'int', v: 3 }))).toEqual([]);
    expect(structure(field({ t: 'nothing' }))).toEqual([]);
    const bounded = (d: unknown) => ({ components: [{ id: 'tide:pool', description: 'A pool.', fields: [{ name: 'depth', type: 'float', description: 'How deep.', min: 1, max: 9, default: d }] }] });
    expect(structure(bounded({ t: 'float', v: 0 })).join(' ')).toContain('the default of depth is 0, below its least value, 1');
    expect(structure(bounded({ t: 'text', v: 'deep' })).join(' ')).toContain('a value of type text, and the field is of type float');
    expect(structure(bounded({ t: 'float', v: 9 }))).toEqual([]);
  });
  it('a migration that takes a kind from another structure', () => {
    expect(structure({ migrations: [{ from: '<1.0.0', structure: 'tide:shore', rename_kinds: [['tide:rock', 'tide:pool']] }] })).toEqual([]);
  });
  it('a script written in the page', () => {
    const f = itemFiles({ kind: 'pack', name: 'kiosk', owner: '@ana', description: 'A page.' });
    expect(checkItem(f).problems).toEqual([]);
    f.set('index.html', f.get('index.html')!.replace('</body>', '<script>alert(1)</script></body>'));
    expect(checkItem(f).problems.map((p) => p.message).join(' ')).toContain('does not run');
  });
});
