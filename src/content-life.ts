/**
 * What becomes of a module's content once it is in a Reality (command-center #575): what stands there of it, what taking it
 * out would take and what holds on to it, and what a later version brings to things that have lived in the meantime. Also the
 * way back: some part of a Reality made into a module of its own.
 *
 * Nothing here changes a Reality. Each returns what would be done, as a setup and the engine's own changes, for whoever
 * shows it to a person and then does it.
 */
import { FASTENED, MOMENT, contentSetup, type Content, type ContentLink, type ContentThing } from './content.js';

interface Typed { t: string; v?: unknown }
interface Row { kind: string; fields: [string, Typed][] }
/** A thing as the engine gives it. */
export interface ThingView { entity: number; components: Row[]; outgoing: (Row & { other: number })[]; incoming: (Row & { other: number })[] }
/** What is read of a Reality here. */
export interface ReadsReality {
  query(query: string): Promise<{ columns: string[]; rows: Typed[][] }>;
  entity(id: number): Promise<ThingView | null>;
}
export interface FieldOf { name: string; type: unknown; default?: Typed; description?: string }
export interface KindOf { id: string; description?: string; fields: FieldOf[] }
/** One of the engine's changes, as it takes them. */
export type EngineChange = Record<string, unknown> & { op: string };

const RECORD = 'ew:item', FROM = 'ew:from_item', NAME = 'ew:metadata';
/** At most this many things are read at one time. */
const AT_ONCE = 24;
async function each<A, B>(list: readonly A[], does: (a: A) => Promise<B>): Promise<B[]> {
  const out: B[] = new Array<B>(list.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(AT_ONCE, list.length) }, async () => { while (next < list.length) { const i = next++; out[i] = await does(list[i]!); } }));
  return out;
}
const text = (v: Typed | undefined) => (typeof v?.v === 'string' ? v.v : '');
const id = (v: Typed | undefined) => (v?.t === 'entity' ? Number(v.v) : -1);
async function rows(w: ReadsReality, q: string): Promise<Record<string, Typed>[]> {
  const r = await w.query(q);
  return r.rows.map((row) => Object.fromEntries(r.columns.map((c, i) => [c, row[i]!])));
}
const nameOf = (v: ThingView | null, e: number) => text(v?.components.find((c) => c.kind === NAME)?.fields.find(([f]) => f === 'name')?.[1]) || `#${e}`;

/** Whether a field or a kind is worked out by its own structure, and so has no place in what somebody makes. */
const workedOut = (d: string | undefined) => /\b(Worked out|Kept by this structure|Kept here|Filled in here)\b/.test(d ?? '');

/** A module that stands in a Reality. */
export interface Standing {
  /** Its record. The same module put in twice has two. */
  record: number; name: string; version: string;
  /** What of it is there, by its name in the module. */
  things: Record<string, number>;
  /** What each open end was fastened to. */
  filled: Record<string, number>;
}

/** Every module whose content stands in the Reality. */
export async function modulesStanding(w: ReadsReality): Promise<Standing[]> {
  const records = await rows(w, `${RECORD}(I, name: N, kind: "module", version: V)`);
  return each(records, async (r) => {
    const record = id(r.I);
    const [things, ends] = await Promise.all([rows(w, `${FROM}(T, entity(${record}), local: K)`), rows(w, `${FASTENED}(entity(${record}), T, end: E)`).catch(() => [])]);
    return {
      record, name: text(r.N), version: text(r.V),
      things: Object.fromEntries(things.map((t) => [text(t.K), id(t.T)])),
      filled: Object.fromEntries(ends.flatMap((e) => text(e.E).split(',').map((n) => n.trim()).filter(Boolean).map((n) => [n, id(e.T)]))),
    };
  });
}

/** Something of the module that the rest of the Reality has come to hold on to. */
export interface Held { key: string; thing: number; name: string; by: { thing: number; name: string; kind: string; towards: 'it' | 'them' }[] }
export interface TakingOut {
  goes: { key: string; thing: number; name: string }[];
  held: Held[];
  /** What could not be without something else that goes, a dreamer's dream: kept, it is let go of that first. */
  depends: { thing: number; on: number }[];
  /** What the module brought that is no longer there. */
  gone: string[];
}

/**
 * What taking a module out would take, and what of it others have come to hold on to since: somebody who loves her, a house
 * that stands in the town. What was fastened as it was put in does not count, nor what a structure works out by itself.
 */
export async function takingOut(w: ReadsReality, standing: Standing, content: Content | null, kinds: readonly KindOf[] = []): Promise<TakingOut> {
  const kept = new Set(kinds.filter((k) => workedOut(k.description)).map((k) => k.id));
  const keys = new Map(Object.entries(standing.things).map(([k, e]) => [e, k] as const)), fastened = new Map(Object.entries(standing.filled).map(([k, e]) => [e, `$${k}`] as const));
  const called = (e: number) => keys.get(e) ?? fastened.get(e) ?? '';
  const brought = new Set((content?.links ?? []).flatMap((l) => [`${l.kind} ${l.from} ${l.to}`, ...(l.both_ways ? [`${l.kind} ${l.to} ${l.from}`] : [])]));
  const views = await each([...keys.keys()], (e) => w.entity(e));
  const out: TakingOut = { goes: [], held: [], depends: [], gone: [] };
  const strangers = new Map<number, string>();
  const list = [...keys].map(([e, key], i) => ({ e, key, view: views[i] ?? null }));
  for (const { e, key, view } of list) {
    if (!view) { out.gone.push(key); continue; }
    out.goes.push({ key, thing: e, name: nameOf(view, e) });
    const on = view.components.find((c) => c.kind === 'ew:depends')?.fields.find(([f]) => f === 'on')?.[1];
    if (on && keys.has(id(on))) out.depends.push({ thing: e, on: id(on) });
    const by: Held['by'] = [];
    for (const [links, towards] of [[view.incoming, 'it'], [view.outgoing, 'them']] as const) {
      for (const l of links) {
        if (l.kind === FROM || kept.has(l.kind) || l.kind.startsWith('engine:') || keys.has(l.other) || l.other === standing.record) continue;
        const o = called(l.other);
        if (o.startsWith('$') && towards === 'them') continue;
        if (o && brought.has(towards === 'it' ? `${l.kind} ${o} ${key}` : `${l.kind} ${key} ${o}`)) continue;
        by.push({ thing: l.other, name: '', kind: l.kind, towards }); strangers.set(l.other, '');
      }
    }
    if (by.length) out.held.push({ key, thing: e, name: nameOf(view, e), by });
  }
  // Something without a name, such as a tie, is told by what it is and by whom else it joins.
  const outside = [...strangers.keys()], seen = await each(outside, (e) => w.entity(e));
  const others = [...new Set(seen.flatMap((v, i) => (nameOf(v, outside[i]!).startsWith('#') ? (v?.outgoing ?? []).filter((l) => !l.kind.startsWith('engine:')).map((l) => l.other) : [])))];
  const calledSo = new Map((await each(others, async (e) => [e, nameOf(await w.entity(e), e)] as const)));
  for (const [i, e] of outside.entries()) {
    const v = seen[i] ?? null, n = nameOf(v, e);
    if (!n.startsWith('#') || !v) { strangers.set(e, n); continue; }
    const what = v.components.find((c) => !c.kind.startsWith('engine:'))?.kind.split(':')[1]?.replace(/_/g, ' ') ?? 'something', joins = [...new Set(v.outgoing.map((l) => l.other))].filter((o) => !keys.has(o) && calledSo.has(o)).map((o) => calledSo.get(o)!);
    strangers.set(e, `${what}${joins.length ? ` with ${joins.join(', ')}` : ''} (${n})`);
  }
  for (const h of out.held) for (const b of h.by) b.name = strangers.get(b.thing)!;
  return out;
}

/**
 * The changes that take a module out, except what is to stay. What stays belongs to the Reality from then on. Where the
 * Reality has the structure Dependence (`ends`), each comes to an end as anything there does: a place lets out whoever is in
 * it first. Elsewhere it is removed at once.
 */
export function takeOut(standing: Standing, plan: TakingOut, keep: readonly number[] = [], ends = false): EngineChange[] {
  const stays = new Set(keep);
  return [
    ...plan.depends.filter((d) => stays.has(d.thing) && !stays.has(d.on)).map((d): EngineChange => ({ op: 'remove', entity: d.thing, kind: 'ew:depends' })),
    ...plan.goes.map((g): EngineChange => (stays.has(g.thing)
      ? { op: 'unrelate', kind: FROM, from: g.thing, to: standing.record }
      : ends ? { op: 'insert', entity: g.thing, kind: 'ew:ending', fields: [] } : { op: 'despawn', entity: g.thing, cascade: true })),
    // The record goes last: a place that has nowhere to let people out to waits, and is still known by where it came from.
    ...(ends ? [...plan.goes.filter((g) => !stays.has(g.thing)).map((g): EngineChange => ({ op: 'relate', kind: 'ew:holds_on_to', from: g.thing, to: standing.record, fields: [] })), { op: 'insert', entity: standing.record, kind: 'ew:ending', fields: [] }]
      : [{ op: 'despawn', entity: standing.record, cascade: true }]),
  ];
}

/** A plain value of a module's content, as the engine takes it for a field of that type. */
export function typed(v: unknown, type: unknown, now = 0, named: (name: string) => number | undefined = () => undefined): Typed {
  if (type && typeof type === 'object') {
    if ('optional' in type) return v === null || v === undefined ? { t: 'nothing' } : typed(v, (type as { optional: unknown }).optional, now, named);
    if ('list' in type) return { t: 'list', v: (Array.isArray(v) ? v : [v]).map((x) => typed(x, (type as { list: unknown }).list, now, named)) };
  }
  if (typeof v === 'string' && v.startsWith('@')) {
    const m = MOMENT.exec(v);
    if (m) return { t: type === 'float' ? 'float' : 'int', v: Math.round(now) + (m[1] ? Number(`${m[1]}${m[2]}`) : 0) };
    const e = v.startsWith('@#') ? Number(v.slice(2)) : named(v.slice(1));
    if (e !== undefined && (type === 'entity' || type === 'any')) return { t: 'entity', v: e };
  }
  if (type === 'any') return typeof v === 'number' ? { t: Number.isInteger(v) ? 'int' : 'float', v } : typeof v === 'boolean' ? { t: 'bool', v } : { t: 'text', v: String(v) };
  return { t: String(type), v };
}

const same = (a: unknown, b: unknown): boolean => {
  if (a === b) return true;
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => same(x, b[i]));
  if (a && b && typeof a === 'object' && typeof b === 'object') { const k = Object.keys({ ...a, ...b }); return k.every((x) => same((a as Record<string, unknown>)[x], (b as Record<string, unknown>)[x])); }
  return false;
};

/** A value that the module has changed and the Reality has too: the Reality's stays. */
export interface Kept { key: string; kind: string; field: string; here: unknown; now_in_module: unknown }
export interface Renewal {
  /** New things and links, as one setup. */
  setup: { things: unknown[]; links: unknown[] };
  changes: EngineChange[];
  adds: string[]; changed: { key: string; kind: string; field: string }[]; kept: Kept[];
  /** In the older version and not in the newer. They stay, and can be taken out. */
  dropped: { key: string; thing: number }[];
  /** What changed in the module and is no longer in the Reality. */
  gone: string[];
}

/**
 * What a later version of a module brings. A value that is still as the module first had it takes the new one. What the
 * Reality has changed since stays as it is and is told of. What the later version no longer holds stays too: it has lived
 * here, and whether it goes is a person's to say.
 */
export async function renewing(w: ReadsReality, standing: Standing, held: Content, later: Content, to: { version: string; now: number; kinds: readonly KindOf[]; filled?: Readonly<Record<string, number>> }): Promise<Renewal> {
  const filled = { ...standing.filled, ...to.filled }, kinds = new Map(to.kinds.map((k) => [k.id, k] as const));
  const before = new Map(held.things.map((t) => [t.id, t] as const)), after = new Map(later.things.map((t) => [t.id, t] as const));
  const out: Renewal = { setup: { things: [], links: [] }, changes: [], adds: [], changed: [], kept: [], dropped: [], gone: [] };
  const named = (name: string) => (name.startsWith('$') ? filled[name.slice(1)] : standing.things[name]);
  // Moments of what is there count from when it came, so that somebody does not grow younger with a later version.
  const since = Number((await w.entity(standing.record))?.components.find((c) => c.kind === RECORD)?.fields.find(([f]) => f === 'taken')?.[1].v) || 0;
  const plain = (kind: string, field: string, v: unknown, now: number) => { const f = kinds.get(kind)?.fields.find((x) => x.name === field); return v === undefined ? f?.default ?? { t: 'nothing' } : typed(v, f?.type ?? 'any', now, named); };
  const fresh = later.things.filter((t) => !before.has(t.id));
  out.adds = fresh.map((t) => t.id);
  for (const t of held.things) if (!after.has(t.id) && standing.things[t.id] !== undefined) out.dropped.push({ key: t.id, thing: standing.things[t.id]! });
  const both = later.things.filter((t) => before.has(t.id) && !same(before.get(t.id)!.components, t.components));
  const views = await each(both, async (t) => (standing.things[t.id] === undefined ? null : w.entity(standing.things[t.id]!)));
  for (const [i, t] of both.entries()) {
    const view = views[i], was = before.get(t.id)!.components, e = standing.things[t.id];
    if (!view || e === undefined) { out.gone.push(t.id); continue; }
    for (const [kind, fields] of Object.entries(t.components)) {
      const here = view.components.find((c) => c.kind === kind);
      if (!was[kind]) {
        if (!here) { out.changes.push({ op: 'insert', entity: e, kind, fields: Object.entries(fields).map(([f, v]) => [f, plain(kind, f, v, since)]) }); out.changed.push({ key: t.id, kind, field: '' }); }
        continue;
      }
      if (!here) { if (!same(was[kind], fields)) out.kept.push({ key: t.id, kind, field: '', here: null, now_in_module: fields }); continue; }
      for (const f of new Set([...Object.keys(was[kind]!), ...Object.keys(fields)])) {
        if (same(was[kind]![f], fields[f])) continue;
        const now = here.fields.find(([n]) => n === f)?.[1];
        if (same(now?.v, plain(kind, f, was[kind]![f], since).v)) { out.changes.push({ op: 'set', entity: e, kind, field: f, value: plain(kind, f, fields[f], since) }); out.changed.push({ key: t.id, kind, field: f }); }
        else if (!same(now?.v, plain(kind, f, fields[f], since).v)) out.kept.push({ key: t.id, kind, field: f, here: now?.v ?? null, now_in_module: fields[f] ?? null });
      }
    }
    for (const kind of Object.keys(was)) {
      if (t.components[kind]) continue;
      const here = view.components.find((c) => c.kind === kind);
      if (!here) continue;
      if (Object.entries(was[kind]!).every(([f, v]) => same(here.fields.find(([n]) => n === f)?.[1].v, plain(kind, f, v, since).v))) { out.changes.push({ op: 'remove', entity: e, kind }); out.changed.push({ key: t.id, kind, field: '' }); }
      else out.kept.push({ key: t.id, kind, field: '', here: Object.fromEntries(here.fields.map(([f, v]) => [f, v.v])), now_in_module: null });
    }
  }
  const at = (l: ContentLink) => `${l.kind} ${l.from} ${l.to}`, had = new Map(held.links.map((l) => [at(l), l] as const)), has = new Set(later.links.map(at));
  const isNew = new Set(out.adds), there = (x: string) => isNew.has(x) || named(x) !== undefined;
  const seen = new Map<number, Promise<ThingView | null>>(), look = (e: number) => { if (!seen.has(e)) seen.set(e, w.entity(e)); return seen.get(e)!; };
  const stands = async (l: ContentLink) => (await look(named(l.from)!))?.outgoing.find((x) => x.kind === l.kind && x.other === named(l.to));
  const write = later.links.filter((l) => !had.has(at(l)) && there(l.from) && there(l.to));
  for (const l of later.links) {
    const was = had.get(at(l));
    if (!was || same(was.fields ?? {}, l.fields ?? {}) || named(l.from) === undefined || named(l.to) === undefined) continue;
    const here = await stands(l), from = named(l.from), to_ = named(l.to);
    if (!here) continue; // It has ended here since.
    for (const f of new Set([...Object.keys(was.fields ?? {}), ...Object.keys(l.fields ?? {})])) {
      const [old, now] = [was.fields?.[f], l.fields?.[f]], v = here.fields.find(([n]) => n === f)?.[1];
      if (same(old, now)) continue;
      if (same(v?.v, plain(l.kind, f, old, since).v)) { out.changes.push({ op: 'set_link', kind: l.kind, from, to: to_, field: f, value: plain(l.kind, f, now, since) }); out.changed.push({ key: l.from, kind: l.kind, field: f }); }
      else if (!same(v?.v, plain(l.kind, f, now, since).v)) out.kept.push({ key: l.from, kind: l.kind, field: f, here: v?.v ?? null, now_in_module: now ?? null });
    }
  }
  for (const l of held.links) if (!has.has(at(l)) && named(l.from) !== undefined && named(l.to) !== undefined && (await stands(l))) out.changes.push({ op: 'unrelate', kind: l.kind, from: named(l.from), to: named(l.to) });
  if (fresh.length || write.length) out.setup = contentSetup({ opens: [], things: fresh, links: write }, { item: { name: standing.name, version: to.version, author: '' }, filled, now: to.now, here: standing.things, record: standing.record });
  out.changes.push({ op: 'set', entity: standing.record, kind: RECORD, field: 'version', value: { t: 'text', v: to.version } });
  return out;
}

/** Whether a field holds a moment, by the way our kinds say it. */
const isMoment = (f: FieldOf) => f.type === 'int' && /^(World time|When |Since when|Until when|From when|The moment)/.test(f.description ?? '');
/** What a field holds that says no default. */
const ZERO: Record<string, unknown> = { int: 0, float: 0, text: '', bool: false };
const slug = (name: string) => name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 30) || 'thing';

/**
 * A part of a Reality as the content of a module: these things with what they carry and the links among them, under names of
 * their own. Whatever they are tied to outside becomes an open end. What a structure works out by itself is left out, and a
 * moment is counted from now.
 */
export async function contentFrom(w: ReadsReality, things: readonly number[], about: { now: number; kinds: readonly KindOf[]; links: readonly KindOf[] }): Promise<Content> {
  const views = await each([...new Set(things)], (e) => w.entity(e)), kinds = new Map([...about.kinds, ...about.links].map((k) => [k.id, k] as const));
  // What has no name and joins only things of this part, such as a tie between two of them, belongs to it.
  for (let more = true; more;) {
    const inside = new Set(views.flatMap((v) => (v ? [v.entity] : []))), ask = [...new Set(views.flatMap((v) => (v?.incoming ?? []).filter((l) => !skip(l.kind) && !inside.has(l.other)).map((l) => l.other)))];
    const joined = (await each(ask, (e) => w.entity(e))).filter((v) => v && nameOf(v, v.entity).startsWith('#') && v.outgoing.filter((l) => !skip(l.kind)).every((l) => inside.has(l.other)));
    views.push(...joined); more = joined.length > 0;
  }
  const keys = new Map<number, string>(), used = new Set<string>(['now']), ends = new Map<number, string>();
  const own = (name: string) => { let k = slug(name), n = 2; while (used.has(k)) k = `${slug(name)}_${n++}`; used.add(k); return k; };
  for (const v of views) if (v) keys.set(v.entity, own(nameOf(v, v.entity).startsWith('#') ? v.components.find((c) => !c.kind.startsWith('engine:'))?.kind.split(':')[1] ?? 'thing' : nameOf(v, v.entity)));
  const strangers = [...new Set(views.flatMap((v) => (v ? [...v.outgoing, ...v.incoming].filter((l) => !skip(l.kind) && !keys.has(l.other)).map((l) => l.other) : [])))];
  function skip(kind: string) { return kind === FROM || kind === FASTENED || kind === RECORD || kind.startsWith('engine:') || workedOut(kinds.get(kind)?.description); }
  const names = await each(strangers, async (e) => nameOf(await w.entity(e), e));
  const endOf = (e: number): string => { if (!ends.has(e)) { const i = strangers.indexOf(e); ends.set(e, own(i < 0 ? 'other' : names[i]!.replace(/^#/, 'thing ')).replace(/^[^a-z]+/, '') || `end_${ends.size + 1}`); } return ends.get(e)!; };
  const value = (v: Typed, f: FieldOf | undefined): unknown => {
    if (v.t === 'nothing') return null;
    if (v.t === 'list') return (v.v as Typed[]).map((x) => value(x, undefined));
    if (v.t === 'entity') return keys.has(Number(v.v)) ? `@${keys.get(Number(v.v))}` : `@$${endOf(Number(v.v))}`;
    if (f && isMoment(f) && Number(v.v) !== -1) { const by = Number(v.v) - Math.round(about.now); return by ? `@now${by < 0 ? '-' : '+'}${Math.abs(by)}` : '@now'; }
    return v.v;
  };
  const fields = (row: Row): Record<string, unknown> => {
    const k = kinds.get(row.kind);
    return Object.fromEntries(row.fields.flatMap(([n, v]) => {
      const f = k?.fields.find((x) => x.name === n);
      return workedOut(f?.description) || same(f?.default ? f.default.v : ZERO[String(f?.type)], v.v) ? [] : [[n, value(v, f)]];
    }));
  };
  const out: ContentThing[] = [], links: ContentLink[] = [];
  for (const v of views) {
    if (!v) continue;
    out.push({ id: keys.get(v.entity)!, components: Object.fromEntries(v.components.filter((c) => !skip(c.kind)).map((c) => [c.kind, fields(c)])) });
    const link = (l: Row & { other: number }, from: string, to: string) => { const f = fields(l); links.push({ kind: l.kind, from, to, ...(Object.keys(f).length ? { fields: f } : {}) }); };
    for (const l of v.outgoing) if (!skip(l.kind)) link(l, keys.get(v.entity)!, keys.get(l.other) ?? `$${endOf(l.other)}`);
    for (const l of v.incoming) if (!skip(l.kind) && !keys.has(l.other)) link(l, `$${endOf(l.other)}`, keys.get(v.entity)!);
  }
  return { opens: [...ends].map(([e, name]) => ({ name, says: names[strangers.indexOf(e)] ?? name, fits: '', needed: false })), things: out, links };
}
