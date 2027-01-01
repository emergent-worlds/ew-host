/**
 * What a module brings into a Reality beside or instead of code (command-center #575): things and links that are built out, a
 * character, a town, a law code, the Earth. `content.json` holds them under names of their own, with the open ends by which
 * they are fastened to what is there: the land a town lies in. More files of the same form may stand under `content/`.
 *
 * It is put in as one setup, whole or not at all. Each thing is linked to a record of the module (`ew:item`, `ew:from_item`),
 * with the name that it has here, so that it can be found, brought up to a later version, and taken out again.
 */
export const CONTENT_FILE = 'content.json';
const MORE = /^content\/[^/]+\.json$/;
export const isContentFile = (path: string): boolean => path === CONTENT_FILE || MORE.test(path);

/** A moment in a field of a module's content: `@now`, `@now-15768000`. It is counted from when the module is put in, so that somebody of thirty is thirty wherever and whenever they come. */
export const MOMENT = /^@now(?:([+-])(\d+))?$/;

/** Somewhere that a module is fastened to. In links it is named `$name`, and in a field that holds a thing `@$name`. */
export interface OpenEnd {
  name: string;
  /** What belongs here, as a person is asked for it. */
  says: string;
  /** A question in the rule language whose first answers are the things that fit. Empty for anything. */
  fits: string;
  /** Whether it cannot be put in without. */
  needed: boolean;
}
export interface ContentThing { id: string; components: Record<string, Record<string, unknown>> }
export interface ContentLink { kind: string; from: string; to: string; fields?: Record<string, unknown>; both_ways?: boolean }
export interface Content { opens: OpenEnd[]; things: ContentThing[]; links: ContentLink[] }
/** The most things in one module: more than any town, and no more than an engine takes in one step. */
export const MOST_THINGS = 50_000;

const plain = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const NAME = /^[a-z][a-z0-9_-]{0,39}$/;

/** Reads a module's content: `content.json` first, then what stands under `content/`, by path. */
export function readContent(files: ReadonlyMap<string, string | null>): { valid: true; content: Content } | { valid: false; issues: { path: string; message: string }[] } | null {
  const paths = [...files.keys()].filter(isContentFile).sort((a, b) => (a === CONTENT_FILE ? -1 : b === CONTENT_FILE ? 1 : a < b ? -1 : 1));
  if (!paths.length) return null;
  const issues: { path: string; message: string }[] = [], out: Content = { opens: [], things: [], links: [] }, ids = new Map<string, string>();
  const say = (path: string, message: string) => { if (issues.length < 40) issues.push({ path, message }); };
  const ends: [string, string, string][] = [];
  const named = (path: string, at: string, v: unknown): void => {
    if (typeof v === 'string' && v.startsWith('@') && !MOMENT.test(v)) ends.push([path, at, v.slice(1)]);
    else if (Array.isArray(v)) v.forEach((x, i) => named(path, `${at}.${i}`, x));
  };
  for (const path of paths) {
    let raw: unknown;
    try { raw = JSON.parse(files.get(path) ?? ''); } catch (e) { say(path, `it is not JSON: ${(e as Error).message}`); continue; }
    if (!plain(raw) || (raw.things !== undefined && !Array.isArray(raw.things)) || (raw.links !== undefined && !Array.isArray(raw.links))) { say(path, 'it holds { "opens": [...], "things": [...], "links": [...] }'); continue; }
    if (raw.opens !== undefined) {
      if (path !== CONTENT_FILE || !Array.isArray(raw.opens)) say(path, `opens: a list, in ${CONTENT_FILE} alone`);
      else for (const [i, o] of (raw.opens as unknown[]).entries()) {
        if (!plain(o) || typeof o.name !== 'string' || !NAME.test(o.name) || typeof o.says !== 'string' || !o.says.trim()) { say(path, `opens.${i}: an open end has a name in lower case and says what belongs there`); continue; }
        if (out.opens.some((x) => x.name === o.name)) say(path, `opens.${i}: ${o.name} is there twice`);
        out.opens.push({ name: o.name, says: o.says, fits: typeof o.fits === 'string' ? o.fits : '', needed: o.needed === true });
      }
    }
    for (const [i, t] of ((raw.things ?? []) as unknown[]).entries()) {
      if (!plain(t) || typeof t.id !== 'string' || !t.id || t.id === 'now' || /^[#$@]/.test(t.id) || (t.components !== undefined && !plain(t.components)) || Object.values((t.components ?? {}) as object).some((c) => !plain(c))) { say(path, `things.${i}: a thing has an id that is not now and does not begin with #, $ or @, and components, each with its fields`); continue; }
      if (ids.has(t.id)) say(path, `things.${i}: ${t.id} is there already, in ${ids.get(t.id)}`);
      ids.set(t.id, path);
      const components = (t.components ?? {}) as Record<string, Record<string, unknown>>;
      for (const [k, c] of Object.entries(components)) for (const [f, v] of Object.entries(c)) named(path, `things.${i}.${k}.${f}`, v);
      out.things.push({ id: t.id, components });
    }
    for (const [i, l] of ((raw.links ?? []) as unknown[]).entries()) {
      if (!plain(l) || typeof l.kind !== 'string' || typeof l.from !== 'string' || typeof l.to !== 'string' || (l.fields !== undefined && !plain(l.fields))) { say(path, `links.${i}: a link has a kind, from and to`); continue; }
      ends.push([path, `links.${i}.from`, l.from], [path, `links.${i}.to`, l.to]);
      for (const [f, v] of Object.entries((l.fields ?? {}) as object)) named(path, `links.${i}.${f}`, v);
      out.links.push({ kind: l.kind, from: l.from, to: l.to, ...(l.fields ? { fields: l.fields as Record<string, unknown> } : {}), ...(l.both_ways === true ? { both_ways: true } : {}) });
    }
  }
  const opens = new Set(out.opens.map((o) => o.name));
  for (const [path, at, to] of ends) if (to.startsWith('$') ? !opens.has(to.slice(1)) : !ids.has(to)) say(path, `${at}: there is no ${to.startsWith('$') ? `open end ${to.slice(1)}` : `thing ${to}`} in this module`);
  if (!out.things.length && !out.links.length && !issues.length) say(CONTENT_FILE, 'it holds no thing and no link');
  if (out.things.length > MOST_THINGS) say(CONTENT_FILE, `it holds ${out.things.length} things, and at most ${MOST_THINGS} are put in at once`);
  return issues.length ? { valid: false, issues } : { valid: true, content: out };
}

/** The kinds that a module's content uses, so that what it needs can be told from what it names. */
export function kindsIn(content: Content): string[] {
  return [...new Set([...content.things.flatMap((t) => Object.keys(t.components)), ...content.links.map((l) => l.kind)])].sort();
}

export interface PutIn {
  /** Which module it is: recorded with every thing that came from it. */
  item: { name: string; version: string; author: string; licence?: string };
  /** What each open end is fastened to, by the numbers of things in the Reality. */
  filled: Record<string, number>;
  /** World time in minutes: for the record, and what `@now` in a field is counted from. */
  now?: number;
  /** Things of the module that the Reality holds already, by their names in it: links and fields that name them go there. */
  here?: Readonly<Record<string, number>>;
  /** The record of the module, where the Reality has one already. */
  record?: number;
}
/** The link from the record of a module to what one of its open ends was fastened to. */
export const FASTENED = 'ew:fastened_to';
/** The id of the record of the module in the setup below. */
export const ITEM_ID = 'the_module';

/**
 * A module's content as one setup for the engine. An open end that is not needed and not filled takes its links with it, and
 * a field that would name it is left as its kind has it. Throws where one that is needed is not filled.
 */
export function contentSetup(content: Content, put: PutIn): { things: unknown[]; links: unknown[] } {
  for (const o of content.opens) if (o.needed && put.filled[o.name] === undefined) throw new Error(`${o.name} is not said: ${o.says}`);
  const taken = new Set(content.things.map((t) => t.id));
  let id = ITEM_ID;
  while (taken.has(id)) id += '_';
  const end = (x: string): string | null => (x.startsWith('$') ? (put.filled[x.slice(1)] === undefined ? null : `#${put.filled[x.slice(1)]}`) : put.here?.[x] !== undefined ? `#${put.here[x]}` : x);
  const GONE = Symbol();
  const value = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(value).filter((x) => x !== GONE);
    if (typeof v !== 'string') return v;
    const m = MOMENT.exec(v);
    if (m) return Math.round(put.now ?? 0) + (m[1] ? Number(`${m[1]}${m[2]}`) : 0);
    if (!v.startsWith('@')) return v;
    const e = end(v.slice(1));
    return e === null ? GONE : `@${e}`;
  };
  const fields = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, value(v)] as const).filter(([, v]) => v !== GONE));
  const links = content.links.flatMap((l) => {
    const from = end(l.from), to = end(l.to);
    return from === null || to === null ? [] : [{ kind: l.kind, from, to, ...(l.fields ? { fields: fields(l.fields) } : {}), ...(l.both_ways ? { both_ways: true } : {}) }];
  });
  const record = put.record === undefined ? [{ id, components: { 'ew:item': { name: put.item.name, kind: 'module', version: put.item.version, author: put.item.author, ...(put.item.licence ? { licence: put.item.licence } : {}), ...(put.now === undefined ? {} : { taken: Math.round(put.now) }) } } }] : [];
  const at = put.record === undefined ? id : `#${put.record}`;
  // One link for each thing it is fastened to, which names every open end that came to it.
  const ends = new Map<number, string[]>();
  for (const o of put.record === undefined ? content.opens : []) { const e = put.filled[o.name]; if (e !== undefined) ends.set(e, [...(ends.get(e) ?? []), o.name]); }
  const fastened = [...ends].map(([e, names]) => ({ kind: FASTENED, from: at, to: `#${e}`, fields: { end: names.join(', ') } }));
  return {
    things: [...record, ...content.things.map((t) => ({ id: t.id, components: Object.fromEntries(Object.entries(t.components).map(([k, c]) => [k, fields(c)])) }))],
    links: [...links, ...fastened, ...content.things.map((t) => ({ kind: 'ew:from_item', from: t.id, to: at, fields: { local: t.id } }))],
  };
}

/** An engine takes a setup of two megabytes at the most. */
export const MOST_BYTES = 1_500_000;
type SetupThing = { id: string; components: Record<string, Record<string, unknown>> };
type SetupLink = { kind: string; from: string; to: string; fields?: Record<string, unknown>; both_ways?: boolean };
export interface SetupOf { things: unknown[]; links: unknown[] }

/**
 * A large setup in parts that an engine takes one after the other. What a thing names stands in its part or an earlier one,
 * and a link comes with the later of its two ends. A name of an earlier part is put as `#` and its number once that is known.
 */
export function inParts(setup: SetupOf, most = MOST_BYTES): SetupOf[] {
  const things = setup.things as SetupThing[], links = setup.links as SetupLink[];
  const bytesOf = new TextEncoder(), size = (x: unknown) => bytesOf.encode(JSON.stringify(x)).length + 1;
  if (size(setup) <= most) return [setup];
  const byId = new Map(things.map((t) => [t.id, t])), order: SetupThing[] = [], seen = new Set<string>();
  const named = (v: unknown, out: string[] = []): string[] => { if (typeof v === 'string') { if (v.startsWith('@') && byId.has(v.slice(1))) out.push(v.slice(1)); } else if (Array.isArray(v)) for (const x of v) named(x, out); return out; };
  const needs = new Map(things.map((t) => [t.id, Object.values(t.components).flatMap((c) => Object.values(c).flatMap((v) => named(v)))]));
  // What is named goes first. By hand, since a long chain would be too deep to follow by calls.
  for (const t of things) {
    const way: [string, number][] = [[t.id, 0]];
    if (seen.has(t.id)) continue;
    seen.add(t.id);
    while (way.length) {
      const at = way[way.length - 1]!, next = needs.get(at[0])![at[1]++];
      if (next === undefined) { order.push(byId.get(at[0])!); way.pop(); } else if (!seen.has(next)) { seen.add(next); way.push([next, 0]); }
    }
  }
  const of = new Map<string, SetupLink[]>();
  const place = new Map(order.map((t, i) => [t.id, i]));
  for (const l of links) { const a = place.get(l.from) ?? -1, b = place.get(l.to) ?? -1, end = order[Math.max(a, b)]?.id ?? ''; of.set(end, [...(of.get(end) ?? []), l]); }
  const parts: SetupOf[] = [];
  let now: { things: SetupThing[]; links: SetupLink[] } = { things: [], links: of.get('') ?? [] }, bytes = 40 + now.links.reduce((n, l) => n + size(l), 0);
  // A part ends only where nothing in it still waits for a name that comes later.
  const open = new Set<string>();
  let cut = 0, atCut = { links: 0, bytes: 0 };
  for (const t of order) {
    const more = of.get(t.id) ?? [], add = size(t) + more.reduce((n, l) => n + size(l), 0);
    if (bytes + add > most && cut > 0) {
      parts.push({ things: now.things.slice(0, cut), links: now.links.slice(0, atCut.links) });
      now = { things: now.things.slice(cut), links: now.links.slice(atCut.links) };
      bytes = 40 + bytes - atCut.bytes; cut = 0;
    }
    now.things.push(t); now.links.push(...more); bytes += add;
    open.delete(t.id);
    for (const n of needs.get(t.id)!) if (place.get(n)! > place.get(t.id)!) open.add(n);
    if (!open.size) { cut = now.things.length; atCut = { links: now.links.length, bytes }; }
  }
  if (now.things.length || now.links.length) parts.push(now);
  return parts;
}

/** Puts a setup in, whole or not at all, in as many parts as it takes, and gives the number of each thing by its name. */
export async function putIn(w: { setup(setup: never): Promise<Record<string, number>>; request(commands: unknown[]): Promise<unknown>; settle?(commands: unknown[]): Promise<unknown> }, setup: SetupOf, most = MOST_BYTES): Promise<Record<string, number>> {
  const made: Record<string, number> = {};
  const known = (x: string) => (made[x] === undefined ? x : `#${made[x]}`);
  const value = (v: unknown): unknown => (typeof v === 'string' ? (v.startsWith('@') && made[v.slice(1)] !== undefined ? `@#${made[v.slice(1)]}` : v) : Array.isArray(v) ? v.map(value) : v);
  const fields = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, value(v)]));
  for (const part of inParts(setup, most)) {
    const things = (part.things as SetupThing[]).map((t) => ({ id: t.id, components: Object.fromEntries(Object.entries(t.components).map(([k, c]) => [k, fields(c)])) }));
    const links = (part.links as SetupLink[]).map((l) => ({ ...l, from: known(l.from), to: known(l.to), ...(l.fields ? { fields: fields(l.fields) } : {}) }));
    try { Object.assign(made, await w.setup({ things, links } as never)); } catch (e) {
      // What had gone in comes out again.
      const back = Object.values(made).map((entity) => ({ op: 'despawn', entity, cascade: true }));
      if (back.length) await (w.settle ? w.settle(back) : w.request(back)).catch(() => undefined);
      throw e;
    }
  }
  return made;
}
