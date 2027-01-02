/**
 * What a new Reality starts with (command-center #575, gap A1): the one place its first files are written, for the App and
 * the connector alike. A Reality may start with the standard set, with nothing at all, with a set of structures, templates
 * and a pack someone names, or like a Reality that exists, without its contents.
 *
 * The engine reads the first-party structures a named one requires by itself, so a set names only what it wants.
 */

/** The workshop's structures, which the standard templates are made of (command-center #687, #731, #806). */
export const WORKSHOP_STRUCTURES = [
  'ew:metadata', 'ew:calendar', 'ew:place', 'ew:position', 'ew:route', 'ew:being', 'ew:state', 'ew:level',
  'ew:connection', 'ew:event', 'ew:horizon', 'ew:lifecycle', 'ew:schedule', 'ew:template', 'ew:scale',
  // ew:population 1.3 and later requires ew:capacity, a place's room and a thing's size (command-center #817 run 8 round 2).
  'ew:capacity', 'ew:population',
  'ew:provenance',
] as const;

/** The pack a new Reality is played with where none is named. */
export const PLAYED_WITH = 'narrative-protagonist';

/**
 * The structures a new Reality starts with: those that the pack and its modules name, and the ones of today for what the
 * workshop structures held. Each is an item of its own in the Pleroma; what they require comes with them.
 */
export const STANDARD_STRUCTURES = [
  'ew:metadata', 'ew:calendar', 'ew:place', 'ew:position', 'ew:route', 'ew:movement', 'ew:wayfinding', 'ew:spatial-tree', 'ew:scale-ladder',
  'ew:being', 'ew:participant', 'ew:opening', 'ew:scene', 'ew:conversation', 'ew:voice', 'ew:narration', 'ew:reading', 'ew:call',
  'ew:event', 'ew:action', 'ew:change-protocol', 'ew:pace', 'ew:time-skip', 'ew:watch', 'ew:notice', 'ew:horizon',
  'ew:state', 'ew:level', 'ew:connection', 'ew:lifecycle', 'ew:schedule', 'ew:template', 'ew:capacity', 'ew:population',
  'ew:provenance', 'ew:picture',
] as const;

/**
 * The structures among those, and among what they require, that cannot do without rows of their own (`starting.json`),
 * each after what it requires. The engine puts the rows in as the Reality starts, from the files its setups name.
 */
export const STANDARD_ROWS = [
  'metadata', 'lifecycle', 'calendar', 'conversation', 'population', 'economy', 'budget', 'authority', 'muster', 'briefing',
  'deed', 'new-kinds', 'reading', 'voice', 'fact-check', 'narration', 'scale-ladder', 'filling-in', 'picture',
] as const;

/** The file of the rows that one of the company's structures comes with. */
export const rowsFile = (name: string) => `structures:${name.replace(/^ew:/, '')}/starting.json`;

/** What a structure requires and whether it comes with rows, as the platform or a checkout of the structures says it. */
export interface RowsForm { name: string; relies_on?: Readonly<Record<string, string>>; starting?: { things?: unknown[] } | null }

/**
 * The files of rows for the named structures of today and whatever they rely on, each after what it relies on. For a set
 * that somebody names: the standard set's are known (`STANDARD_ROWS`).
 */
export async function startingRows(names: readonly string[], formOf: (name: string) => Promise<RowsForm | undefined>): Promise<string[]> {
  const forms = new Map<string, RowsForm | undefined>();
  let next = [...new Set(names.filter((n) => n.startsWith('ew:')))];
  while (next.length) {
    const found = await Promise.all(next.map(formOf));
    next.forEach((n, i) => forms.set(n, found[i]));
    next = [...new Set(found.flatMap((f) => Object.keys(f?.relies_on ?? {})))].filter((n) => n.startsWith('ew:') && !forms.has(n));
  }
  const out: string[] = [], seen = new Set<string>();
  const walk = (name: string) => {
    if (seen.has(name)) return;
    seen.add(name);
    const form = forms.get(name);
    for (const need of Object.keys(form?.relies_on ?? {})) walk(need);
    if (form?.starting?.things?.length) out.push(rowsFile(form.name));
  };
  names.forEach(walk);
  return out;
}

/** The first-party template sets, by the name a person gives, with the file each is and the structures it is made of. */
export const STARTING_TEMPLATES: Readonly<Record<string, { file: string; structures: readonly string[] }>> = {
  standard: { file: 'structures:templates/standard.json', structures: WORKSHOP_STRUCTURES },
  populations: { file: 'structures:templates/populations.json', structures: ['ew:population'] },
};

/** A choice that cannot be made into a Reality, in words for the person. */
export class StartRefused extends Error {
  constructor(message: string) { super(message); this.name = 'StartRefused'; }
}

/** Something from the library by its name, `ew:place` or `@owner/name`, at a range of versions. */
export interface StartRef { name: string; range?: string }

/** What a new Reality's first files hold. */
export interface Start {
  structures: { name: string; range: string }[];
  /** Structures written inside a Reality and found in no library: whole, kept as files of the new one. */
  own: ({ name: string } & Record<string, unknown>)[];
  setups: string[];
  uses: Record<string, string>;
  tickLength: number;
  speed: number;
  /** What its chances are drawn from. A new one is made where none is given, so that no two Realities take the same course. */
  seed?: number;
}

/**
 * A seed for a new Reality. The low numbers are left to a preview's copies, whose first run would otherwise show what is
 * to come and not what may (command-center #575).
 */
export function newSeed(): number {
  return 1_000 + (globalThis.crypto.getRandomValues(new Uint32Array(1))[0]! % 2_000_000_000);
}

const plain = { own: [], tickLength: 10, speed: 1 };

export const STANDARD_START: Start = {
  ...plain,
  structures: STANDARD_STRUCTURES.map((name) => ({ name, range: '^2' })),
  setups: STANDARD_ROWS.map(rowsFile),
  uses: { [PLAYED_WITH]: '^3', atlas: '^1', icons: '^1', pictures: '^1', 'sounds-of-places': '^1' },
};

/**
 * The major of the pack that runs on a Reality's structures: 2 where it names one of the company's earlier structures,
 * and otherwise today's, 3.
 */
export function playedWithRange(structures: Readonly<Record<string, string>> = {}): string {
  const earlier = Object.entries(structures).some(([n, range]) => n.startsWith('ew:') && /^\D*[01](\.|$)/.test(range.trim()));
  return earlier ? '^2' : '^3';
}

/** The engine and its clock, and nothing else: no structure, no template, no page. */
export const NOTHING_START: Start = { ...plain, structures: [], setups: [], uses: {} };

/**
 * A set someone names. A template set brings the structures it is made of, which are the earlier ones; without one, a name
 * given without a range takes the newest major.
 */
export function setStart(set: { structures?: readonly StartRef[]; templates?: readonly string[]; pack?: StartRef }): Start {
  const structures = new Map<string, string>();
  const newest = set.templates?.length ? '^1' : '*';
  for (const s of set.structures ?? []) structures.set(s.name, s.range ?? newest);
  const setups: string[] = [];
  for (const t of set.templates ?? []) {
    if (!Object.hasOwn(STARTING_TEMPLATES, t)) throw new StartRefused(`There is no template set called ${t}. There are: ${Object.keys(STARTING_TEMPLATES).join(', ')}.`);
    const known = STARTING_TEMPLATES[t]!;
    for (const name of known.structures) if (!structures.has(name)) structures.set(name, '^1');
    if (!setups.includes(known.file)) setups.push(known.file);
  }
  return { ...plain, structures: [...structures].map(([name, range]) => ({ name, range })), setups, uses: set.pack ? { [set.pack.name]: set.pack.range ?? newest } : {} };
}

const bare = (ref: string) => ref.replace(/^@[^/]+\//, '');
const object = (text: string | null): Record<string, unknown> | null => {
  if (text === null) return null;
  try { const v = JSON.parse(text) as unknown; return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null; } catch { return null; }
};
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const positive = (v: unknown, otherwise: number) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : otherwise);

/**
 * The start of a Reality that exists, read from its folder: the structures it holds now (its saved state, where it has
 * been opened), its first-party templates, its pack and modules, and how its time runs. Nothing in it is taken. A structure
 * of the person's or another's library stays a name; one that is only inside that Reality is carried whole.
 */
export async function likeStart(read: (path: string) => Promise<string | null>): Promise<Start> {
  const [manifestText, startText, stateText] = await Promise.all([read('manifest.json'), read('reality.json'), read('state/reality.json')]);
  const manifest = object(manifestText), start = object(startText);
  if (!manifest || !start) throw new StartRefused('That Reality is not on the Emergence Engine 2, so nothing can be started like it.');
  const named = (manifest.structures ?? {}) as Record<string, string>;
  // The library's structures by the name the engine knows them by, which has no owner.
  const library = new Map(Object.entries(named).map(([ref, range]) => [bare(ref), { name: ref, range }]));
  const structures: Start['structures'] = [], own: Start['own'] = [], seen = new Set<string>();
  // One that only came along is asked for at the major it is held at; one whose version is not said, at that of the rest.
  const newer = Object.entries(named).some(([n, range]) => n.startsWith('ew:') && playedWithRange({ [n]: range }) === '^3');
  const add = (name: string, whole?: Record<string, unknown>) => {
    if (seen.has(name) || name.startsWith('engine:')) return;
    seen.add(name);
    const listed = library.get(name);
    if (listed) structures.push(listed);
    else if (name.startsWith('ew:')) {
      const major = /^(\d+)\./.exec(String(whole?.version ?? ''))?.[1] ?? (newer ? '2' : '1');
      structures.push({ name, range: `^${major}` });
    }
    else if (whole) own.push({ ...whole, name });
    else structures.push({ name, range: '*' });
  };
  const state = object(stateText);
  if (state && Array.isArray(state.structures)) {
    for (const d of state.structures as unknown[]) if (d && typeof d === 'object' && typeof (d as { name?: unknown }).name === 'string') add((d as { name: string }).name, d as Record<string, unknown>);
  } else {
    for (const ref of strings(start.structures)) add(bare(ref));
    for (const path of strings(start.local_structures)) {
      const d = object(await read(path));
      if (d && typeof d.name === 'string') add(d.name, d);
    }
  }
  return {
    structures, own,
    setups: strings(start.setups).filter((s) => s.startsWith('structures:')),
    uses: { ...((manifest.uses ?? {}) as Record<string, string>) },
    tickLength: positive(start.tick_length, 1), speed: positive(start.speed, 1),
  };
}

/** A folder name for a Reality's manifest: lower case, words joined by hyphens. */
export function itemName(name: string): string {
  const slug = name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  return slug || 'reality';
}

/** The first version's files: the manifest under contract 1.0, the engine's start file, and any structure of its own. */
export function startFiles(name: string, handle: string, start: Start = STANDARD_START): { path: string; text: string }[] {
  const owner = handle.startsWith('@') ? handle : `@${handle}`, item = itemName(name);
  const file = (path: string, value: unknown) => ({ path, text: `${JSON.stringify(value, null, 2)}\n` });
  const taken = new Set<string>();
  const own = start.own.map((def) => {
    const stem = def.name.replace(/[^a-z0-9_]+/gi, '-').toLowerCase();
    let path = `structures/${stem}.json`;
    for (let n = 2; taken.has(path); n++) path = `structures/${stem}-${n}.json`;
    taken.add(path);
    return file(path, def);
  });
  return [
    file('manifest.json', {
      name: item, kind: 'reality', version: '0.1.0', owner, engine: '^2', uses: start.uses,
      structures: Object.fromEntries(start.structures.map((s) => [s.name, s.range])),
      // Its own page, and Studio's live render under the page's requester, read everything it holds.
      asks: { grants: [{ action: 'read', kind: '*' }] },
    }),
    file('reality.json', {
      name, item, version: '1', author: owner, seed: start.seed ?? newSeed(), tick_length: start.tickLength, speed: start.speed,
      structures: start.structures.map((s) => s.name),
      ...(own.length ? { local_structures: own.map((f) => f.path) } : {}),
      setups: start.setups,
    }),
    ...own,
  ];
}
