/**
 * Contract 1.0's files: the manifest, the structure file, the contract of a pack or module, the
 * marks, reconciliation and the listing check. The first-party sweep reads the sibling
 * repositories when they are checked out beside this one.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  FolderContract,
  Manifest,
  markOf,
  readContract,
  readManifest,
  readStructure,
  readTags,
  reconciledVersion,
  defaultChoice,
  requestersFor,
  reviewOf,
  verdict,
} from '../src/index.js';

const base = { name: 'kestrel-ledger', kind: 'module', version: '1.0.0', owner: '@ironwrit', engine: '^2' };

describe('the manifest', () => {
  it('reads a module with grants and tunnels', () => {
    const m = Manifest.parse({
      ...base,
      uses: { 'narrative-protagonist': '^2' },
      structures: { 'ew:place': '^1' },
      asks: { surface: 'panel', grants: [{ action: 'read', kind: '*' }, { action: 'write', kind: 'ironwrit:ledger' }], models: { tunnels: ['clerk'] } },
    });
    expect(m.asks?.grants[1]).toEqual({ action: 'write', kind: 'ironwrit:ledger', field: '*' });
    expect(m.asks?.agent).toBe('none');
  });

  it('reads the first engine 2 modules’ requires_structures as structures', () => {
    const m = Manifest.parse({ ...base, requires_structures: ['ew:frame ^1', 'ew:feature ^1'] });
    expect(m.structures).toEqual({ 'ew:frame': '^1', 'ew:feature': '^1' });
  });

  it('refuses an engine 1 folder, which keeps contract 0.3', () => {
    const r = readManifest(JSON.stringify({ ...base, engine: '^1' }));
    expect(r.valid).toBe(false);
    if (!r.valid) expect(r.issues[0]!.message).toMatch(/contract 0.3/);
  });

  it('asks every reality, pack, module and structure for its engine range', () => {
    const { engine: _, ...noEngine } = base;
    expect(Manifest.safeParse(noEngine).success).toBe(false);
    expect(Manifest.safeParse({ ...noEngine, kind: 'assets' }).success).toBe(true);
  });

  it('keeps structures from making asks and from carrying engines', () => {
    const s = { ...base, kind: 'structure', name: 'ironwrit:ledger' };
    expect(Manifest.safeParse(s).success).toBe(true);
    expect(Manifest.safeParse({ ...s, asks: { surface: 'none' } }).success).toBe(false);
    expect(Manifest.safeParse({ ...s, name: 'ledger' }).success).toBe(false);
  });

  it('says what an item goes well with, each named once and never itself', () => {
    const goes = [{ ref: 'ew:knowledge', why: 'who knows of it' }, { ref: '@ana/tide:pool' }];
    expect(Manifest.parse({ ...base, goes_with: goes }).goes_with).toEqual([{ ref: 'ew:knowledge', why: 'who knows of it' }, { ref: '@ana/tide:pool', why: '' }]);
    expect('goes_with' in Manifest.parse(base)).toBe(false);
    expect(Manifest.safeParse({ ...base, goes_with: [goes[0], goes[0]] }).success).toBe(false);
    expect(Manifest.safeParse({ ...base, goes_with: [{ ref: base.name }] }).success).toBe(false);
    expect(Manifest.safeParse({ ...base, goes_with: [{ ref: 'ew:knowledge', range: '^1' }] }).success).toBe(false);
  });

  it('lists other engines only on packs and modules, for information', () => {
    const globe3d = { name: 'Orbit', licence: 'MIT', site: 'https://example.org/orbit', does: 'draws a globe in 3D' };
    const m = Manifest.parse({ ...base, engines: [globe3d] });
    expect(readTags(m, () => undefined)).toEqual(['carries Orbit']);
    expect(Manifest.safeParse({ ...base, kind: 'reality', engines: [globe3d] }).success).toBe(false);
  });

  it('names the pack a Reality uses among the tags the platform reads', () => {
    const m = Manifest.parse({ ...base, kind: 'reality', name: 'salt-harbor', uses: { 'narrative-protagonist': '^2' } });
    expect(readTags(m, (ref) => (ref === 'narrative-protagonist' ? 'pack' : undefined))).toEqual(['uses narrative-protagonist']);
  });

  it('refuses a grant on a kind written without its namespace', () => {
    expect(Manifest.safeParse({ ...base, asks: { grants: [{ action: 'write', kind: 'ledger' }] } }).success).toBe(false);
  });
});

describe('the structure file', () => {
  const structure = {
    name: 'ironwrit:ledger',
    version: '1.0.0',
    description: 'What a ledger holds.',
    components: [{ id: 'ironwrit:entry', description: 'One line of a ledger.', fields: [{ name: 'amount', type: 'float', description: 'How much.' }] }],
    systems: [{ name: 'tally', description: 'Adds up the entries.', rules: ['ironwrit:entry(E, amount: A) => ...'] }],
  };
  it('reads a structure and checks it against its manifest', () => {
    expect(readStructure(JSON.stringify(structure), { name: 'ironwrit:ledger', version: '1.0.0' }).valid).toBe(true);
    expect(readStructure(JSON.stringify(structure), { name: 'ironwrit:ledger', version: '1.1.0' }).valid).toBe(false);
  });
  it('refuses a kind outside its namespace, a kind with no description, and a system with nothing to run', () => {
    const outside = { ...structure, components: [{ ...structure.components[0], id: 'ew:entry' }] };
    const bare = { ...structure, components: [{ ...structure.components[0], description: '' }] };
    const empty = { ...structure, systems: [{ name: 'tally', description: 'Nothing.' }] };
    for (const s of [outside, bare, empty]) expect(readStructure(JSON.stringify(s)).valid).toBe(false);
  });
  it('knows the engine’s value types, lists and optionals among them', () => {
    const typed = { ...structure, components: [{ id: 'ironwrit:book', description: 'A book.', fields: [{ name: 'pages', type: { list: 'entity' }, description: 'Its pages.' }, { name: 'shelf', type: { optional: 'entity' }, description: 'Where it is.' }, { name: 'x', type: 'matrix', description: 'No such type.' }] }] };
    const r = readStructure(JSON.stringify(typed));
    expect(r.valid).toBe(false);
    if (!r.valid) expect(r.issues.map((i) => i.path)).toEqual(['components.0.fields.2.type']);
  });
});

describe('the contract of a pack or module', () => {
  const contract = {
    module: 'dist/module.js',
    gives: [{ name: 'map-view', description: 'Where a map module draws.', takes: 'one' }],
    fills: [{ giver: 'narrative-protagonist', slot: 'side-panel' }],
    tunnels: [
      { name: 'clerk', description: 'Keeps the ledger and answers questions about it.', acts_on: { messages: true, events: ['ew:occurrence'] }, reads: ['ironwrit:entry', 'ew:metadata'], grants: [{ action: 'write', kind: 'ironwrit:entry' }] },
    ],
    keeps: [{ prefix: 'ledger/', description: 'Bound pages.' }],
  };
  it('reads slots given and filled, tunnels and kept files', () => {
    const c = FolderContract.parse(contract);
    expect(c.tunnels[0]!.memory).toBe(true);
    expect(c.check.ticks).toBe(1440);
  });
  it('refuses a tunnel that acts on nothing, and one that asks to read through grants', () => {
    const idle = { ...contract, tunnels: [{ ...contract.tunnels[0], acts_on: {} }] };
    const reads = { ...contract, tunnels: [{ ...contract.tunnels[0], grants: [{ action: 'read', kind: '*' }] }] };
    expect(readContract(JSON.stringify(idle)).valid).toBe(false);
    expect(readContract(JSON.stringify(reads)).valid).toBe(false);
  });
  it('makes a requester for the page and one for each tunnel the manifest names', () => {
    const m = Manifest.parse({ ...base, asks: { grants: [{ action: 'read', kind: '*' }], models: { tunnels: ['clerk'] } } });
    const asks = requestersFor(m, FolderContract.parse(contract));
    expect(asks.map((a) => `${a.role} ${a.name}`)).toEqual(['module kestrel-ledger', 'tunnel kestrel-ledger/clerk']);
    expect(asks[1]!.grants.map((g) => `${g.action} ${g.kind}`)).toEqual(['read ironwrit:entry', 'read ew:metadata', 'write ironwrit:entry']);
    const unnamed = Manifest.parse({ ...base, asks: { grants: [] } });
    expect(requestersFor(unnamed, FolderContract.parse(contract))).toHaveLength(1);
  });
});

describe('marks and review', () => {
  const ctx = { engine: '2.3.0', structures: { 'ew:place': '1.2.0' }, items: { 'narrative-protagonist': '2.0.0' } };
  it('works when everything it needs is present in range', () => {
    const m = Manifest.parse({ ...base, uses: { 'narrative-protagonist': '^2' }, structures: { 'ew:place': '^1' } });
    expect(markOf(m, ctx).mark).toBe('works');
  });
  it("won't work when the engine, a structure or a pack is missing or out of range, and says why", () => {
    const m = Manifest.parse({ ...base, engine: '^3', uses: { 'narrative-protagonist': '^3' }, structures: { 'ew:route': '^1' } });
    const r = markOf(m, ctx);
    expect(r.mark).toBe("won't work");
    expect(r.reasons).toHaveLength(3);
  });
  it('may work when the slot it fills belongs to something absent', () => {
    const r = markOf(Manifest.parse(base), ctx, FolderContract.parse({ fills: [{ giver: 'map', slot: 'map-view' }] }));
    expect(r.mark).toBe('may work');
  });
  it('may work, and says which slots there are, when the slot it fills is written wrong', () => {
    const contract = FolderContract.parse({ fills: [{ giver: 'narrative-protagonist', slot: 'pgae' }] });
    expect(markOf(Manifest.parse(base), ctx, contract).mark).toBe('works');
    const r = markOf(Manifest.parse(base), { ...ctx, gives: { 'narrative-protagonist': ['page', 'beside'] } }, contract);
    expect(r).toMatchObject({ mark: 'may work', reasons: ['fills the slot pgae of narrative-protagonist, which gives no slot of that name, so nothing of it is shown: it gives page, beside'] });
  });
  it('marks writing outside its own kinds, every kind, or the network for review', () => {
    const m = Manifest.parse({ ...base, asks: { grants: [{ action: 'write', kind: 'ironwrit:entry' }, { action: 'write', kind: 'ew:place' }, { action: 'despawn', kind: '*' }], network: ['example.org'] } });
    expect(reviewOf(m)).toEqual(['kestrel-ledger may write ew:place, outside its own kinds', 'kestrel-ledger may despawn every kind', 'kestrel-ledger reaches example.org']);
    const first = Manifest.parse({ ...base, owner: '@emergentworlds', asks: { grants: [{ action: 'write', kind: 'ew:place' }] } });
    expect(reviewOf(first)).toEqual([]);
  });
});

describe('reconciliation and the listing check', () => {
  it('defaults each part by who changed it, and versions a Reality that kept its own', () => {
    expect([defaultChoice('maker'), defaultChoice('person'), defaultChoice('both')]).toEqual(['take', 'keep', 'reconcile']);
    expect(reconciledVersion('1.1.0', false)).toBe('1.1.0');
    expect(reconciledVersion('1.1.0', true)).toBe('1.1.0+local.1');
  });
  it('refuses a piece with findings, holds wide grants for review, and lists the rest', () => {
    const r = { item: 'kestrel-ledger', version: '1.0.0', reality: 'bare', ran: 1440, asked: 1440, findings: [], review: [] };
    expect(verdict(r)).toBe('listed');
    expect(verdict({ ...r, review: ['writes ew:place'] })).toBe('review');
    expect(verdict({ ...r, ran: 30, findings: [{ kind: 'error', message: 'a rule divided by zero', tick: 30 }] })).toBe('refused');
  });
});

/* ---------- The first-party sweep ---------- */

const ROOT = resolve(__dirname, '../..');
function folders(dir: string, depth = 3): string[] {
  if (!existsSync(dir) || depth < 0) return [];
  const here = existsSync(join(dir, 'manifest.json')) ? [dir] : [];
  return [
    ...here,
    ...readdirSync(dir)
      .filter((n) => !n.startsWith('.') && n !== 'node_modules' && n !== 'target' && n !== 'dist')
      .map((n) => join(dir, n))
      .filter((p) => statSync(p).isDirectory())
      .flatMap((p) => folders(p, depth - 1)),
  ];
}
const sweep = [
  ...folders(join(ROOT, 'structures'), 1),
  ...folders(join(ROOT, 'narrative-protagonist-map', 'maps'), 1),
  ...folders(join(ROOT, 'emergence-engine-rs', 'realities'), 1),
];

describe.skipIf(sweep.length === 0)('every first-party engine 2 folder reads under 1.0', () => {
  it.each(sweep.map((p) => [p.slice(ROOT.length + 1), p]))('%s', (_label, dir) => {
    const r = readManifest(readFileSync(join(dir, 'manifest.json'), 'utf8'));
    expect(r.valid ? [] : r.issues).toEqual([]);
    if (r.valid && r.manifest.kind === 'structure') {
      const s = readStructure(readFileSync(join(dir, 'structure.json'), 'utf8'), r.manifest);
      expect(s.valid ? [] : s.issues).toEqual([]);
    }
    if (existsSync(join(dir, 'contract.json'))) {
      const c = readContract(readFileSync(join(dir, 'contract.json'), 'utf8'));
      expect(c.valid ? [] : c.issues).toEqual([]);
    }
  });
});
