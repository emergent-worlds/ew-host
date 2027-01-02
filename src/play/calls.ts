/**
 * The calls that a Reality makes to a model (structure `ew:call`; command-center #575), carried out by whatever runs the
 * Reality: the session's server in the cloud, the App on a computer. The Reality says when a call is made, about whom, what
 * is shown and what the answer has to hold, and its own rules make something of the answer. This file knows `ew:call` and
 * its kinds and no other, so a structure that anybody writes has its calls made as the company's are, with no page open.
 *
 * `pulse` looks for what is ready. It costs one question to the engine where nothing is. `nudge` has it look again at once,
 * as after a line that somebody typed.
 */
import type { TurnAnswer } from './turns.js';

export interface CallEngine {
  query(q: string): Promise<TurnAnswer | null | undefined>;
  request(commands: readonly unknown[]): Promise<unknown>;
  /** Applies a request at once and lets the rules that settle answer it, whatever the clock does. Absent, `request` is used. */
  settle?(commands: readonly unknown[]): Promise<unknown>;
  /** Puts in things and links, whole or not at all; for a call that may file some. */
  setup?(setup: { things: unknown[]; links: unknown[] }): Promise<unknown>;
  /** The engine's description of these kinds, `{ kinds: [{ id, class, description, fields }] }`, so that whoever may file some is told what they hold. */
  describe?(kinds: readonly string[]): Promise<unknown>;
}

export type Mind = 'quick' | 'usual' | 'careful';
/** A call whose answer is a file (`ew:makes_picture`): whoever answers puts it into the Reality and gives `{"file": "its path", "shows": "what is in it"}`. */
export interface Makes { form: 'image' | 'sound' | 'voice'; style: string; wide: number; high: number }
/** One question as it is put to a model, or to whoever holds the seat. */
export interface ModelAsk {
  /** The call's own name, for the record of what was spent on what. */
  name: string;
  mind: Mind;
  system: string;
  messages: { role: 'user' | 'assistant'; content: string }[];
  maxTokens: number;
  /** What a person wrote or said, word for word, where that set the call off. It is the last message. */
  words?: string;
  /** Time stands still until it is answered. */
  waits: boolean;
  /** Whom the call is about, where that is not the Reality as a whole. Somebody may hold the call for that one alone. */
  about?: { id: number; name: string };
  /** The seat that is to answer, where the call has one. */
  seat?: { id: number; name: string };
  /** What is to be made, where the answer is a file and no text. `system` is then the whole of what it is made from. */
  makes?: Makes;
  /**
   * Something is to be built into the Reality (`ew:builds`): kinds, rules or rows that it lacks. Only whoever can change the
   * engine can answer, an assistant that holds the seat or an agent with the engine's tools, and never a model by itself,
   * which could only say that it had. Where there is neither, `answer` rejects with `cannot`.
   */
  builds?: boolean;
  asking: number;
  signal: AbortSignal;
  /** The answer as far as it has come. */
  onText?(text: string): void;
}
export interface ModelSays { text: string; model: string; units?: number }

export interface CallHost {
  engine: CallEngine;
  /** Whoever holds the seat, else the model for so much thought. Rejects with why there is none: see `REFUSALS`. */
  answer(ask: ModelAsk): Promise<ModelSays>;
  /** Real time in milliseconds, which never goes back. */
  clock(): number;
  /** A part of an answer that is text, as it is written. */
  said?(asking: number, part: string, text: string, done: boolean): void;
  log?(line: string): void;
}

/**
 * What `answer` may reject with as `code`. `turns_limit` carries `until`, in milliseconds from now. `cannot` says that nobody
 * here could ever answer such a call, as one for a sound where there is nothing that makes sounds: it is not asked again.
 */
export const REFUSALS = ['compute_used_up', 'blocked', 'turns_limit', 'unavailable', 'cannot'] as const;

type Cell = unknown;
/** A value without its type. The engine writes none as `{ t: 'nothing' }`. */
const inner = (x: unknown): unknown => { if (x && typeof x === 'object' && (x as { t?: unknown }).t === 'nothing') return null; const v = x && typeof x === 'object' && 'v' in x ? (x as { v: unknown }).v : x; return Array.isArray(v) ? v.map(inner) : v; };
const kindOfValue = (x: unknown): string => (x && typeof x === 'object' && 't' in x ? String((x as { t: unknown }).t) : '');
const num = (x: unknown, d = 0) => (Number.isFinite(Number(x)) && x !== null && x !== '' ? Number(x) : d);
const str = (x: unknown) => (typeof x === 'string' ? x : '');
type Row = Record<string, unknown>;
const rowsOf = (a: TurnAnswer | null | undefined): Row[] => (a?.rows ?? []).map((r) => Object.fromEntries(a!.columns.map((c, i) => [c, inner(r[i])])));

interface Ready { asking: number; call: number; words: string; asks: string; mind: Mind; order: number; at: number; realRest: number; looks: number; briefing: boolean; remembers: number; mayFile: string[]; filed: boolean; waits: boolean }
export interface Part { id: number; name: string; field: string; means: string; form: string; among: string; choices: string[]; low: number | null; high: number | null; needed: boolean; least: number; most: number }
interface Shown { title: string; lines: string[]; left: number; asked: boolean }

const READY = 'ew:asking(A, state: "waiting", ready: true, words: W, at: T, filed: D), ew:asking_of(A, C), ew:call(C, asks: Q, mind: M, order: O, real_rest: R, looks: L, briefing: B, remembers: N, may_file: F, waits: H)';
const MIND: Record<Mind, number> = { quick: 1_000, usual: 4_000, careful: 10_000 };
/** The most answers of one question that are read, and the most characters of one thing that is shown. */
const MOST_ROWS = 400, MOST_CHARS = 12_000;

/** Puts the things a question is about in the place of their names, outside of its texts. Null where one is not there. */
export function bound(ask: string, names: Record<string, number | undefined>): string | null {
  let missing = false;
  const out = ask.replace(/"(?:[^"\\]|\\.)*"|\b(Subject|Seat|Played|Cause|Asking|Thing)\b/g, (m, n?: string) => {
    if (!n) return m;
    const e = names[n];
    if (e === undefined) { missing = true; return m; }
    return `entity(${e})`;
  });
  return missing ? null : out;
}

/** A span of world minutes in words. */
export function spanWords(minutes: number): string {
  const m = Math.abs(minutes), unit = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
  if (m < 90) return unit(Math.round(m), 'minute');
  if (m < 2 * 1440) return unit(Math.round(m / 60), 'hour');
  if (m < 60 * 1440) return unit(Math.round(m / 1440), 'day');
  if (m < 730 * 1440) return unit(Math.round(m / 43_800), 'month');
  return unit(Math.round(m / 525_600), 'year');
}

/** A value as it is printed: a thing by its name and number, a number without needless digits. */
function worded(raw: unknown, how: string, names: ReadonlyMap<number, string>, now: number): string {
  const v = inner(raw), t = kindOfValue(raw);
  if (v === null || v === undefined || t === 'nothing') return 'nothing';
  if (t === 'entity') { const n = names.get(Number(v)); return how === 'name' ? n ?? `#${String(v)}` : n ? `${n} (#${String(v)})` : `#${String(v)}`; }
  if (Array.isArray(v)) return v.length ? v.map((x) => String(x)).join(', ') : 'none';
  if (typeof v === 'boolean') return v ? 'yes' : 'no';
  if (typeof v === 'number') {
    if (how === 'ago') return v < 0 ? 'never' : now - v <= 0 ? 'just now' : `${spanWords(now - v)} ago`;
    if (how === 'in') return v <= now ? 'now' : `in ${spanWords(v - now)}`;
    if (how === 'span') return spanWords(v);
    if (how === 'percent') return `${Math.round(v * 100)}%`;
    return String(Math.abs(v) >= 100 ? Math.round(v) : Math.round(v * 100) / 100);
  }
  return typeof v === 'string' ? v : JSON.stringify(v);
}

/**
 * Reads one value of an answer as a model wrote it, which is nearly JSON: a word may stand without quotes, `nothing` is null,
 * a quote may stand inside a text, and a comma too many is passed over. An answer that breaks off is none.
 */
function loose(text: string, from: number): { value: unknown; end: number } | null {
  let i = from;
  const space = () => { while (i < text.length && /\s/.test(text[i]!)) i++; };
  // A quote ends a text where what follows could stand after one.
  const ends = (at: number, inside: 'key' | 'object' | 'list') => {
    const rest = text.slice(at + 1, at + 200);
    return inside === 'key' ? /^\s*:/.test(rest) : inside === 'object' ? /^\s*(?:\}|,\s*(?:\}|"[^"\n]{1,80}"\s*:|[A-Za-z_][\w-]*\s*:))/.test(rest) : /^\s*(?:\]|,\s*(?:\]|["{[\d-]|(?:true|false|null|nothing|none)\b))/.test(rest);
  };
  const quoted = (inside: 'key' | 'object' | 'list'): string | undefined => {
    let out = '';
    for (i++; i < text.length; i++) {
      const c = text[i]!;
      if (c === '"' && ends(i, inside)) { i++; return out; }
      if (c !== '\\') { out += c; continue; }
      const n = text[++i];
      if (n === undefined) return undefined;
      if (n === 'u' && /^[\da-f]{4}$/i.test(text.slice(i + 1, i + 5))) { out += String.fromCharCode(parseInt(text.slice(i + 1, i + 5), 16)); i += 4; } else out += ({ n: '\n', t: '\t', r: '', b: '', f: '' } as Record<string, string>)[n] ?? n;
    }
    return undefined;
  };
  const one = (inside: 'object' | 'list'): { v: unknown } | null => {
    space();
    const c = text[i];
    if (c === '{') {
      const o: Record<string, unknown> = {};
      for (i++; ; ) {
        space();
        if (text[i] === ',') { i++; continue; }
        if (text[i] === '}') { i++; return { v: o }; }
        const key = text[i] === '"' ? quoted('key') : /^[A-Za-z_][\w-]*/.exec(text.slice(i, i + 80))?.[0];
        if (key === undefined) return null;
        if (text[i - 1] !== '"') i += key.length;
        space();
        if (text[i] !== ':') return null;
        i++;
        const v = one('object');
        if (!v) return null;
        o[key] = v.v;
        space();
        if (text[i] !== ',' && text[i] !== '}') return null;
      }
    }
    if (c === '[') {
      const l: unknown[] = [];
      for (i++; ; ) {
        space();
        if (text[i] === ',') { i++; continue; }
        if (text[i] === ']') { i++; return { v: l }; }
        const v = one('list');
        if (!v) return null;
        if (v.v !== null) l.push(v.v);
        space();
        if (text[i] !== ',' && text[i] !== ']') return null;
      }
    }
    if (c === '"') { const s = quoted(inside); return s === undefined ? null : { v: s }; }
    const bare = /^[^,}\]\n]*/.exec(text.slice(i))![0];
    if (i + bare.length >= text.length) return null;
    i += bare.length;
    const word = bare.trim();
    return { v: /^(nothing|none|null|nil|undefined|n\/a|-|)$/i.test(word) ? null : /^true$/i.test(word) ? true : /^false$/i.test(word) ? false : /^-?\d+(\.\d+)?$/.test(word) ? Number(word) : word };
  };
  const v = one('object');
  return v && { value: v.v, end: i };
}

/**
 * Reads the JSON object of an answer, whatever stands around it: the first that holds one of `of`, or the first there is.
 * What stands inside of one that cannot be read is never taken for the answer.
 */
export function readObject(text: string, of?: readonly string[]): Record<string, unknown> | null {
  let first: Record<string, unknown> | null = null;
  for (let from = text.indexOf('{'); from >= 0; ) {
    const read = loose(text, from), o = read?.value as Record<string, unknown> | undefined;
    if (o && (!of || Object.keys(o).some((k) => of.includes(k)))) return o;
    if (o && Object.keys(o).length === 0) first ??= o;
    // One with fields that breaks off or cannot be read is the answer, and there is none in it.
    if (!o && /^\{\s*("[^"\n]{1,80}"|[A-Za-z_][\w-]*)\s*:/.test(text.slice(from, from + 120))) return null;
    from = text.indexOf('{', read ? read.end : from + 1);
  }
  return first;
}

/** The text of one part as far as an answer that is still being written has it. */
export function textSoFar(json: string, part: string): { text: string; done: boolean } | null {
  const at = new RegExp(`"${part.replace(/[^\w-]/g, '')}"\\s*:\\s*"`).exec(json);
  if (!at) return null;
  let out = '';
  for (let i = at.index + at[0].length; i < json.length; i++) {
    const c = json[i]!;
    if (c === '"') return { text: out, done: true };
    if (c !== '\\') { out += c; continue; }
    const n = json[++i];
    if (n === undefined) break;
    if (n === 'u') { const h = json.slice(i + 1, i + 5); if (h.length < 4) break; out += String.fromCharCode(parseInt(h, 16)); i += 4; } else out += ({ n: '\n', t: '\t', r: '', b: '', f: '' } as Record<string, string>)[n] ?? n;
  }
  return { text: out, done: false };
}

/** A text as the Reality keeps it: a thing goes by its name there, without the number that it was shown with. */
export const plainNames = (text: string, names: ReadonlyMap<number, string>): string => text.replace(/\s*\(#\d+\)/g, '').replace(/#(\d+)\b/g, (m, n: string) => names.get(Number(n)) ?? m);

const value = (t: string, v: unknown) => ({ t, v });
interface Reply { part: string; item: number; field: string; text?: string; number?: number; yes?: boolean; names?: number }

/** An answer's parts as the Reality keeps them. What cannot be read is left out, and the Reality then finds it lacking. */
export function repliesOf(o: Record<string, unknown>, parts: readonly Part[], find: (part: Part, said: unknown) => number | undefined): Reply[] {
  const out: Reply[] = [];
  const one = (p: Part, said: unknown, item: number) => {
    if (said === undefined || said === null) return;
    const r: Reply = { part: p.name, item, field: p.field };
    if (p.form === 'thing') { const e = find(p, said); if (e === undefined) return; r.names = e; r.text = typeof said === 'string' ? said : String(e); }
    else if (p.form === 'number') { const n = typeof said === 'number' ? said : Number(/-?\d[\d_,]*(?:\.\d+)?/.exec(String(said))?.[0].replace(/[_,]/g, '') ?? NaN); if (!Number.isFinite(n)) return; r.number = n; }
    else if (p.form === 'yes') { const y = typeof said === 'boolean' ? said : /^(yes|true)$/i.test(String(said).trim()) ? true : /^(no|false)$/i.test(String(said).trim()) ? false : undefined; if (y === undefined) return; r.yes = y; }
    else if (p.form === 'choice') { const w = String(said).trim().toLowerCase(), c = p.choices.find((x) => x.toLowerCase() === w); if (!c) return; r.text = c; }
    else { const t = (typeof said === 'string' ? said : Array.isArray(said) ? said.map(String).join('\n') : typeof said === 'object' ? JSON.stringify(said) : String(said)).trim(); if (!t) return; r.text = t; }
    out.push(r);
  };
  for (const name of new Set(parts.map((p) => p.name))) {
    const of = parts.filter((p) => p.name === name), said = o[name];
    const bare = of.find((p) => p.field === '');
    if (bare) { one(bare, said, 0); continue; }
    const list = Array.isArray(said) ? said : said && typeof said === 'object' ? [said] : typeof said === 'string' && said ? [said] : [];
    list.slice(0, Math.max(...of.map((p) => p.most))).forEach((x, i) => {
      if (x && typeof x === 'object' && !Array.isArray(x)) for (const p of of) one(p, (x as Record<string, unknown>)[p.field], i);
      else if (of.length === 1 || of.filter((p) => p.needed).length === 1) one(of.find((p) => p.needed) ?? of[0]!, x, i);
    });
  }
  return out;
}

/** The numbers that an answer names and that are shown nowhere, by part, so that it can be asked once more. A name in words that is not known is left out. */
export function unknownIn(o: Record<string, unknown>, parts: readonly Part[], find: (part: Part, said: unknown) => number | undefined): { part: string; said: string }[] {
  const out: { part: string; said: string }[] = [];
  const look = (p: Part, said: unknown, name: string) => {
    if (said === undefined || said === null || said === '' || (typeof said !== 'string' && typeof said !== 'number') || !/^\s*#?\d+\s*$|#\d/.test(String(said))) return;
    if (find(p, said) === undefined) out.push({ part: name, said: String(said).slice(0, 80) });
  };
  for (const p of parts) {
    if (p.form !== 'thing') continue;
    const said = o[p.name];
    if (p.field === '') look(p, said, p.name);
    else if (Array.isArray(said)) for (const x of said.slice(0, p.most)) if (x && typeof x === 'object' && !Array.isArray(x)) look(p, (x as Record<string, unknown>)[p.field], `${p.name}, ${p.field}`);
  }
  return out;
}

/** How the parts of an answer are asked for. One that is to name something, where there is nothing now that could be named, is not asked for unless it has to be. */
function shapeOf(all: readonly Part[], candidates: ReadonlyMap<number, string[]>): string {
  // A list whose needed part could name nothing now is not asked for at all.
  const none = new Set(all.filter((p) => p.field !== '' && p.needed && candidates.get(p.id)?.length === 0).map((p) => p.name));
  const parts = all.filter((p) => !none.has(p.name) && (p.needed || candidates.get(p.id)?.length !== 0));
  const what = (p: Part) => {
    const c = candidates.get(p.id);
    const form = p.form === 'number' ? `a number${p.low !== null && p.high !== null ? ` from ${p.low} to ${p.high}` : p.low !== null ? `, at least ${p.low}` : p.high !== null ? `, at most ${p.high}` : ''}`
      : p.form === 'yes' ? 'true or false'
      : p.form === 'choice' ? `one of: ${p.choices.join(', ')}`
      : p.form === 'thing' ? (c ? (c.length ? `the number of one of these: ${c.join('; ')}` : 'nothing can be named here now; leave it out') : 'the number of a thing')
      : 'text';
    return `${form}${p.needed ? '' : ', or nothing'}. ${p.means}`;
  };
  const lines: string[] = [], example: string[] = [];
  for (const name of new Set(parts.map((p) => p.name))) {
    const of = parts.filter((p) => p.name === name), bare = of.find((p) => p.field === '');
    if (bare) { lines.push(`- "${name}": ${what(bare)}`); example.push(`"${name}": ...`); continue; }
    const least = Math.max(...of.map((p) => p.least)), most = Math.max(...of.map((p) => p.most));
    lines.push(`- "${name}": a list of ${least ? `${least} to ${most}` : `at most ${most}, or an empty one`}. Each holds:`, ...of.map((p) => `  - "${p.field}": ${what(p)}`));
    example.push(`"${name}": [{${of.map((p) => `"${p.field}": ...`).join(', ')}}]`);
  }
  const said = [parts.some((p) => !p.needed) ? 'Leave out what says "or nothing" where there is nothing.' : '', parts.some((p) => p.form === 'thing') ? 'The number of a thing is one that is shown, such as "#12".' : ''].filter(Boolean).join(' ');
  return `Answer with one JSON object and nothing else, in this form: {${example.join(', ')}}\n${said ? `${said}\n` : ''}${lines.join('\n')}`;
}

interface Kept { started: number; failed: number; until: number }

export class CallRunner {
  private readonly flight = new Map<number, AbortController>();
  private readonly kept = new Map<number, Kept>();
  private readonly turns = new Set<Promise<void>>();
  private looking: Promise<void> | undefined;
  private again = false;
  private began = false;
  private rest: { until: number; why: string } | undefined;
  private held = false;
  private readonly told = new Set<string>();
  constructor(private readonly host: CallHost) {}

  /** Whether the Reality holds the structure for calls, as it was last looked at; where it does not, it need not be looked at often. */
  get holds(): boolean { return this.held; }

  /** Why no call is made now, where what the Reality may spend by itself is spent; until when, by the host's clock. */
  resting(): { until: number; why: string } | undefined { return this.rest && this.rest.until > this.host.clock() ? this.rest : undefined; }
  /** The askings under way. */
  out(): number[] { return [...this.flight.keys()]; }
  /** Waits until nothing is under way and nothing is ready. */
  async settled(): Promise<void> { do { await Promise.all(this.turns); await this.pulse(); } while (this.turns.size); }
  /** Gives up every call under way; each can be taken up again. */
  stop(): void { for (const a of this.flight.values()) a.abort(); }
  /** Gives up one: whoever waited for it no longer does. */
  async drop(asking: number): Promise<void> { this.flight.get(asking)?.abort(); await this.write([set(asking, 'state', value('text', 'dropped'))]); }
  /** Looks again at once. */
  nudge(): Promise<void> { return this.pulse(); }

  /** Takes up whatever is ready. Calls go on after it returns. */
  pulse(): Promise<void> {
    // Asked while it looks, it looks once more, and whoever asked waits for that.
    if (this.looking) { this.again = true; return this.looking; }
    return (this.looking = this.look().finally(() => { this.looking = undefined; }));
  }

  private async look(): Promise<void> {
    do {
      this.again = false;
      if (!this.began) {
        // A call that was under way when whatever ran the Reality stopped is taken up again.
        const left = rowsOf(await this.host.engine.query('ew:asking(A, state: "asked")').catch(() => null)).map((r) => num(r.A)).filter((a) => !this.flight.has(a));
        if (left.length) await this.write(left.map((a) => set(a, 'state', value('text', 'waiting'))));
        this.began = true;
      }
      const answer = await this.host.engine.query(READY).catch(() => null);
      this.held = !!answer;
      const ready = rowsOf(answer).map((r): Ready => ({
        asking: num(r.A), call: num(r.C), words: str(r.W), asks: str(r.Q), mind: r.M === 'quick' || r.M === 'careful' ? r.M : 'usual', order: num(r.O), at: num(r.T), realRest: num(r.R), looks: num(r.L), briefing: r.B === true,
        remembers: num(r.N), mayFile: Array.isArray(r.F) ? r.F.map(String) : [], filed: r.D === true, waits: r.H === true,
      })).filter((r) => !this.flight.has(r.asking)).sort((a, b) => a.order - b.order || a.at - b.at || a.asking - b.asking);
      const now = this.host.clock(), rest = this.resting();
      for (const r of ready) {
        const k = this.kept.get(r.call) ?? { started: -Infinity, failed: 0, until: 0 };
        this.kept.set(r.call, k);
        // Time does not wait for an answer that nobody can give.
        if (rest && r.waits) { await this.unanswered(r, rest.why); this.again = true; continue; }
        if (rest || now < k.until || now - k.started < r.realRest * 1000) continue;
        k.started = now;
        const stop = new AbortController();
        this.flight.set(r.asking, stop);
        const turn = this.take(r, k, stop.signal).finally(() => { this.flight.delete(r.asking); this.turns.delete(turn); void this.pulse(); });
        this.turns.add(turn);
      }
    } while (this.again);
  }

  /** Says something that stays as it is once, and not at every call. */
  private once(what: string): void { if (!this.told.has(what)) { this.told.add(what); this.host.log?.(what); } }

  private write(commands: readonly unknown[]): Promise<unknown> { const e = this.host.engine; return e.settle ? e.settle(commands) : e.request(commands); }
  private async ask(q: string): Promise<{ rows: Row[]; raw: TurnAnswer | null }> { const raw = (await this.host.engine.query(q).catch(() => null)) ?? null; return { rows: rowsOf(raw), raw }; }
  private unanswered(r: Ready, why: string, state = 'unanswered'): Promise<unknown> { return this.write([set(r.asking, 'why', value('text', why.slice(0, 300))), set(r.asking, 'state', value('text', state))]); }

  private async take(r: Ready, k: Kept, signal: AbortSignal): Promise<void> {
    try {
      await this.write([set(r.asking, 'state', value('text', 'asked'))]);
      const q = await this.question(r);
      let units = 0, model = '', object: Record<string, unknown> | null = null;
      const messages: ModelAsk['messages'] = [{ role: 'user', content: r.words || 'Answer now.' }];
      // What is written so far, without the number of somebody that is only half written.
      const plain = (s: string) => plainNames(s, q.known);
      const first = q.makes || q.builds ? undefined : q.parts.find((p) => p.field === '' && p.form === 'text')?.name;
      // The questions it may still put before it answers, counted one by one.
      let corrected = false;
      for (let left = r.looks; ; ) {
        const ask: ModelAsk = {
          name: q.name, mind: r.mind, waits: r.waits, system: q.system, messages: [...messages], maxTokens: MIND[r.mind], asking: r.asking, signal,
          ...(r.words && messages.length === 1 ? { words: r.words } : {}), ...(q.about ? { about: q.about } : {}), ...(q.seat ? { seat: q.seat } : {}), ...(q.makes ? { makes: q.makes } : {}), ...(q.builds ? { builds: true } : {}),
          ...(first && this.host.said ? { onText: (t) => { const s = textSoFar(t, first); if (s && !signal.aborted) this.host.said!(r.asking, first, plain(s.text.replace(/\s*\(?#?\d*$/, (m) => (/[(#]/.test(m) ? '' : m))), false); } } : {}),
        };
        const says = await this.host.answer(ask);
        units += says.units ?? 0; model = says.model || model;
        object = readObject(says.text, [...q.parts.map((p) => p.name), 'look', 'file']);
        const look = object && Array.isArray(object.look) ? object.look.map(String).slice(0, left) : [];
        if (!look.length) {
          // A number that is shown nowhere would be left out, and a whisper then reaches whoever is there: it is asked once more.
          const not = object && !corrected && !signal.aborted ? unknownIn(object, q.parts, q.find) : [];
          if (!not.length) break;
          corrected = true;
          messages.push({ role: 'assistant', content: JSON.stringify(object) }, { role: 'user', content: `Not shown here: ${not.slice(0, 8).map((x) => `"${x.said}" (${x.part})`).join(', ')}. Give the same answer again, whole, and name there only what is shown, by its number, or leave that part out.` });
          continue;
        }
        left -= look.length;
        messages.push({ role: 'assistant', content: JSON.stringify({ look }) }, { role: 'user', content: `${await this.looked(look)}\n\n${left ? `You can put ${left} more.` : 'Answer now.'}` });
      }
      if (signal.aborted) return;
      // What was given up, dropped or answered meanwhile is over, and what comes now is no part of it.
      if (num((await this.ask(`ew:asking(entity(${r.asking}), ended: E)`)).rows[0]?.E, -1) !== -1) { if (units) await this.write([cost(r.asking, units)]); return; }
      if (!object) { await this.write([set(r.asking, 'by', value('text', model)), cost(r.asking, units), set(r.asking, 'why', value('text', 'The answer could not be read.')), set(r.asking, 'state', value('text', 'unanswered'))]); return; }
      // An asking files once, however often it is asked again.
      const filed = r.mayFile.length && !r.filed && object.file ? await this.file(object.file, r.mayFile) : undefined;
      const replies = repliesOf(object, q.parts, q.find).map((x) => (x.text !== undefined && q.parts.find((p) => p.name === x.part && p.field === x.field)?.form === 'text' && !q.makes ? { ...x, text: plain(x.text) } : x));
      // A list that was given with nothing in it takes the place of one that was given before.
      const empty = q.parts.filter((p, i, all) => p.field !== '' && Array.isArray(object![p.name]) && !(object![p.name] as unknown[]).length && all.findIndex((x) => x.name === p.name) === i);
      const commands: unknown[] = replies.map((x) => ({ op: 'spawn', then: [
        { op: 'insert', entity: 0, kind: 'ew:reply', fields: [['part', value('text', x.part)], ['item', value('int', x.item)], ['field', value('text', x.field)], ...(x.text !== undefined ? [['text', value('text', x.text)]] : []), ...(x.number !== undefined ? [['number', value('float', x.number)]] : []), ...(x.yes !== undefined ? [['yes', value('bool', x.yes)]] : [])] },
        { op: 'relate', kind: 'ew:reply_to', from: 0, to: r.asking, fields: [] },
        ...(x.names !== undefined ? [{ op: 'relate', kind: 'ew:reply_names', from: 0, to: x.names, fields: [] }] : []),
      ] }));
      await this.write([...commands, ...empty.map((p) => ({ op: 'relate', kind: 'ew:gave_none', from: r.asking, to: p.id, fields: [] })), set(r.asking, 'by', value('text', model)), cost(r.asking, units), set(r.asking, 'why', value('text', filed?.why ?? '')), ...(filed?.put ? [set(r.asking, 'filed', value('bool', true))] : []), set(r.asking, 'state', value('text', 'given'))]);
      if (first && this.host.said) { const t = replies.find((x) => x.part === first)?.text; if (t) this.host.said(r.asking, first, t, true); }
      k.failed = 0;
    } catch (e) {
      const { code, until } = e as { code?: unknown; until?: unknown }, why = e instanceof Error ? e.message : String(e), now = this.host.clock();
      if (signal.aborted) { await this.back(r).catch(() => undefined); return; }
      this.host.log?.(`A call could not be made: ${why}`);
      if (code === 'turns_limit') { this.rest = { until: now + (typeof until === 'number' ? until : 3_600_000), why }; await (r.waits ? this.unanswered(r, why) : this.back(r)).catch(() => undefined); return; }
      k.failed++;
      // What was blocked for safety says so in `why`, so that whoever waits for it does not carry it out some other way.
      if (code === 'blocked') { k.failed = 0; await this.unanswered(r, `Blocked: ${why}`, 'refused').catch(() => undefined); return; }
      if (code === 'compute_used_up' || code === 'cannot' || k.failed >= 3) { k.failed = 0; await this.unanswered(r, why, code === 'cannot' ? 'refused' : undefined).catch(() => undefined); return; }
      // A few seconds, then twice as long each time.
      k.until = now + Math.min(60_000, 3_000 * 2 ** (k.failed - 1));
      await this.back(r).catch(() => undefined);
    }
  }

  private async back(r: Ready): Promise<void> {
    const at = (await this.ask(`ew:asking(entity(${r.asking}), state: S)`)).rows[0];
    if (at?.S === 'asked') await this.write([set(r.asking, 'state', value('text', 'waiting'))]);
  }

  /** What the model's own questions came to. */
  private async looked(questions: string[]): Promise<string> {
    const answers = await Promise.all(questions.map(async (q) => {
      const a = await this.host.engine.query(q).catch((e: unknown) => (e instanceof Error ? e.message : String(e)));
      if (typeof a === 'string' || !a) return `${q}\n  could not be answered: ${a ?? 'nothing came'}`;
      const names = await this.names([a]), now = 0;
      return `${q}\n${a.rows.slice(0, 40).map((row) => `  ${a.columns.map((c, i) => `${c}: ${worded(row[i], '', names, now)}`).join(', ')}`).join('\n') || '  nothing'}${a.rows.length > 40 ? `\n  and ${a.rows.length - 40} more` : ''}`;
    }));
    return `What you asked:\n${answers.join('\n')}`;
  }

  /** Files the things that an answer may put into the Reality by itself. What is not allowed is left out, and what is refused is said. */
  private async file(said: unknown, kinds: string[]): Promise<{ put: boolean; why?: string } | undefined> {
    const s = said as { things?: unknown[]; links?: unknown[] }, all = Array.isArray(s?.things) ? (s.things as { components?: object }[]) : [], ties = Array.isArray(s?.links) ? (s.links as { kind?: unknown }[]) : [];
    if (!this.host.engine.setup || (!all.length && !ties.length)) return undefined;
    const not = new Set<string>();
    const may = (k: string) => kinds.includes(k) || (not.add(k), false);
    const things = all.map((t) => ({ ...t, components: Object.fromEntries(Object.entries(t?.components ?? {}).filter(([k]) => may(k))) })).filter((t) => Object.keys(t.components).length);
    const links = ties.filter((l) => may(String(l?.kind)));
    const left = not.size ? `It may not file ${[...not].join(', ')}.` : undefined;
    if (!things.length && !links.length) return { put: false, ...(left ? { why: left } : {}) };
    try { await this.host.engine.setup({ things, links }); return { put: true, ...(left ? { why: left } : {}) }; } catch (e) { return { put: false, why: `What it filed was refused: ${e instanceof Error ? e.message : String(e)}`.slice(0, 300) }; }
  }

  /** What the kinds hold that may be filed, a line for each. */
  private async kinds(ids: readonly string[]): Promise<string> {
    const of = (await this.host.engine.describe?.(ids).catch(() => undefined)) as { kinds?: { id: string; class?: string; description?: string; fields?: { name: string; type?: string; description?: string; required?: boolean }[] }[] } | undefined;
    return ids.map((id) => {
      const k = of?.kinds?.find((x) => x.id === id);
      return `- ${id}${k?.class === 'relationship' ? ' (a link)' : ''}${k ? `: ${k.description ?? ''}${(k.fields ?? []).map((f) => `\n  - ${f.name}: ${f.type ?? 'text'}. ${f.description ?? ''}${f.required ? ' It has to be given.' : ''}`).join('')}` : ''}`;
    }).join('\n');
  }

  /** The names of every thing in some answers. */
  private async names(answers: readonly (TurnAnswer | null)[], more: readonly number[] = []): Promise<Map<number, string>> {
    const ids = new Set(more);
    for (const a of answers) for (const row of a?.rows ?? []) for (const c of row) if (kindOfValue(c) === 'entity') ids.add(Number(inner(c)));
    // One question for each, which the engine answers from that thing alone; one that names many goes through every thing there is.
    const out = new Map<number, string>();
    await Promise.all([...ids].slice(0, 2_000).map(async (e) => { const name = str((await this.ask(`ew:metadata(entity(${e}), name: N)`)).rows[0]?.N); if (name) out.set(e, name); }));
    return out;
  }

  /** Everything that is put before whoever answers. */
  private async question(r: Ready): Promise<{ name: string; system: string; parts: Part[]; about?: { id: number; name: string }; seat?: { id: number; name: string }; makes?: Makes; builds?: boolean; known: ReadonlyMap<number, string>; find(part: Part, said: unknown): number | undefined }> {
    const a = r.asking, c = r.call;
    const [about, seats, causes, showsRows, partRows, lacking, clock, titled, making, building, before] = await Promise.all([
      this.ask(`ew:asks_about(entity(${a}), X)`), this.ask(`ew:asks_seat(entity(${a}), P)`), this.ask(`ew:asked_because(entity(${a}), E)`),
      this.ask(`ew:shows_for(S, entity(${c})), ew:call_shows(S, title: T, ask: Q, says: W, order: O, most: M)`),
      this.ask(`ew:part_for(P, entity(${c})), ew:call_part(P, name: N, field: F, means: M, form: K, among: Q, choices: L, low: Lo, high: Hi, needed: D, least: Le, most: Mo)`),
      this.ask(`ew:asking_lacks(entity(${a}), P)`), this.ask('engine:clock(C, now: N)'), this.ask(`ew:metadata(entity(${c}), name: N)`),
      this.ask(`ew:makes_picture(entity(${c}), form: F, style: S, wide: W, high: H)`),
      this.ask(`ew:builds(C), C == entity(${c})`),
      r.remembers > 0 ? this.ask(`ew:asks_about(entity(${a}), X), ew:asks_about(B, X), ew:asking_of(B, entity(${c})), ew:asking(B, state: "done", ended: T, words: W)`) : Promise.resolve({ rows: [] as Row[], raw: null }),
    ]);
    const now = num(clock.rows[0]?.N), subject = about.rows[0] ? num(about.rows[0].X) : c, seat = seats.rows[0] ? num(seats.rows[0].P) : undefined;
    // Whom the call is about is the call itself where it is about the Reality as a whole.
    const whole = subject === c;
    const played = seat === undefined ? undefined : (await this.ask(`ew:plays(entity(${seat}), B, on: true)`)).rows.map((x) => num(x.B));
    const causeIds = causes.rows.map((x) => num(x.E));
    const binds = (ask: string): string[] => {
      const over: Record<string, number | undefined>[] = [{ Subject: subject, Seat: seat, Asking: a, Played: played?.[0], Cause: causeIds[0] }];
      if (/\bCause\b/.test(ask)) for (const e of causeIds.slice(1)) over.push({ ...over[0], Cause: e });
      if (/\bPlayed\b/.test(ask)) for (const p of (played ?? []).slice(1)) over.push(...over.map((o) => ({ ...o, Played: p })));
      return [...new Set(over.map((o) => bound(ask, o)).filter((x): x is string => x !== null))];
    };
    const lackIds = new Set(lacking.rows.map((x) => num(x.P)));
    const all = partRows.rows.map((x): Part => ({ id: num(x.P), name: str(x.N), field: str(x.F), means: str(x.M), form: str(x.K), among: str(x.Q), choices: Array.isArray(x.L) ? x.L.map(String) : [], low: x.Lo === null || x.Lo === undefined ? null : num(x.Lo), high: x.Hi === null || x.Hi === undefined ? null : num(x.Hi), needed: x.D !== false, least: num(x.Le), most: Math.max(1, num(x.Mo, 1)) })).sort((p, q) => p.id - q.id);
    // Asked again, it is asked for what it lacked; of a list, for the list.
    const lacked = new Set(all.filter((p) => lackIds.has(p.id)).map((p) => p.name));
    const parts = lacked.size ? all.filter((p) => lacked.has(p.name)) : all;
    const shows = showsRows.rows.map((x) => ({ title: str(x.T), ask: str(x.Q), says: str(x.W), order: num(x.O), most: Math.max(1, num(x.M, 20)) })).sort((x, y) => x.order - y.order);
    const briefing = r.briefing ? await this.briefing(seat, seat === undefined ? subject : played?.[0]) : [];
    interface Show { title: string; ask: string; says: string; order: number; most: number; bound?: string[] }
    const sets: { s: Show; answers: TurnAnswer[] }[] = await Promise.all([...shows, ...briefing].map(async (s: Show) => ({ s, answers: (await Promise.all((s.bound ?? binds(s.ask)).map((q) => this.host.engine.query(q).catch((e: unknown) => { this.once(`What is shown as "${s.title}" could not be asked: ${e instanceof Error ? e.message : String(e)}`); return null; })))).filter((x): x is TurnAnswer => !!x) })));
    const among = new Map<number, TurnAnswer[]>();
    await Promise.all(parts.filter((p) => p.form === 'thing' && p.among).map(async (p) => among.set(p.id, (await Promise.all(binds(p.among).map((q) => this.host.engine.query(q).catch(() => null)))).filter((x): x is TurnAnswer => !!x))));
    const known = await this.names([...sets.flatMap((x) => x.answers), ...[...among.values()].flat()], [subject, ...(seat !== undefined ? [seat] : []), ...(played ?? [])]);
    // Whoever's eyes it is told through may not know who somebody is, or be taken in by a disguise: that one goes by another name here.
    const eyes = (await this.ask(`ew:through_eyes(entity(${a}), X)`)).rows.map((x) => num(x.X))[0] ?? (r.briefing ? seat ?? subject : undefined);
    // First what they call somebody whom they know, then whom they take somebody for now.
    if (eyes !== undefined) for (const rows of await Promise.all([this.ask(`ew:has_name_for(entity(${eyes}), Y, apart: N)`), this.ask(`ew:knows_as(entity(${eyes}), Y, name: N)`)])) for (const k of rows.rows) if (str(k.N)) known.set(num(k.Y), str(k.N));
    const of = making.rows[0], makes: Makes | undefined = of && { form: of.F === 'sound' || of.F === 'voice' ? of.F : 'image', style: str(of.S), wide: num(of.W), high: num(of.H) };
    // A number beside a name would be drawn or spoken.
    const plainly = makes ? 'name' : '';
    const sections: Shown[] = sets.map(({ s, answers }) => {
      const lines: string[] = [];
      let n = 0;
      for (const x of answers) for (const row of x.rows.slice(0, MOST_ROWS)) {
        if (n++ >= s.most) continue;
        const at = (name: string) => x.columns.indexOf(name);
        const line = s.says
          ? s.says.replace(/\{(\w+)(?:\|(\w+))?\}/g, (_m, name: string, how?: string) => (at(name) >= 0 ? worded(row[at(name)], how ?? plainly, known, now) : name === 'Subject' ? worded(value('entity', subject), how ?? plainly, known, now) : name === 'Played' && played?.[0] !== undefined ? worded(value('entity', played[0]), how ?? plainly, known, now) : ''))
          : x.columns.map((col, i) => `${col}: ${worded(row[i], '', known, now)}`).join(', ');
        if (!lines.includes(line)) lines.push(line);
      }
      return { title: s.title, lines, left: Math.max(0, n - s.most), asked: answers.length > 0 && !s.bound };
    });
    const candidates = new Map<number, string[]>(), ids = new Map<number, Set<number>>();
    for (const [id, answers] of among) {
      const found = [...new Set(answers.flatMap((x) => x.rows.map((row) => { const cell = row.find((v: Cell) => kindOfValue(v) === 'entity'); return cell === undefined ? NaN : Number(inner(cell)); })).filter((e) => Number.isFinite(e)))];
      ids.set(id, new Set(found));
      candidates.set(id, found.slice(0, 60).map((e) => worded(value('entity', e), '', known, now)));
    }
    const answered = before.rows.sort((x, y) => num(x.T) - num(y.T)).slice(-r.remembers);
    const history = await Promise.all(answered.map(async (x) => {
      const given = (await this.ask(`ew:reply_to(R, entity(${num(x.B)})), ew:reply(R, part: P, item: I, field: F, text: T, number: V, yes: Y)`)).rows;
      const form = (g: Row) => all.find((p) => p.name === g.P && p.field === str(g.F))?.form;
      return `- ${spanWords(now - num(x.T))} ago${str(x.W) ? `, on "${str(x.W)}"` : ''}: ${given.map((g) => `${str(g.P)}${str(g.F) ? ` ${num(g.I) + 1} ${str(g.F)}` : ''}: ${form(g) === 'yes' ? (g.Y === true ? 'yes' : 'no') : form(g) === 'number' ? String(num(g.V)) : str(g.T)}`).join('; ')}`;
    }));
    // What several rows show under one title stands together.
    const joined: Shown[] = [];
    for (const s of sections.filter((x) => x.lines.length)) { const same = s.title ? joined.find((x) => x.title === s.title) : undefined; if (same) { same.lines.push(...s.lines.filter((l) => !same.lines.includes(l))); same.left += s.left; } else joined.push({ ...s, lines: [...s.lines] }); }
    const seen = joined.map((s) => {
      const body = s.lines.join('\n- ');
      return `## ${s.title || 'Shown'}\n- ${body.length > MOST_CHARS ? `${body.slice(0, MOST_CHARS)}...` : body}${s.left ? `\n- and ${s.left} more that are not shown` : ''}`;
    });
    const full = new Set(sections.filter((s) => s.lines.length).map((s) => s.title));
    const none = [...new Set(sections.filter((s) => !s.lines.length && s.asked && s.title && !full.has(s.title)).map((s) => s.title))];
    // What makes a file is given the words of the call and what is shown with it, and nothing of how an answer is written.
    const system = makes ? [r.asks, makes.style, ...sections.filter((s) => s.lines.length).map((s) => `${s.title ? `${s.title}: ` : ''}${s.lines.join(' ')}`.slice(0, MOST_CHARS))].filter(Boolean).join('\n') : [
      'You answer one question for a simulation. What is shown below is all that is known of it here, and nothing else is so. A thing is written with its name and its number, as in Mara (#12). Where you are to name one, give its number. In a text, write its name alone.',
      r.asks,
      whole || !known.has(subject) ? '' : `It is about ${worded(value('entity', subject), '', known, now)}.`,
      ...seen,
      none.length ? `There is nothing under: ${none.join('; ')}.` : '',
      history.length ? `## What you answered before, oldest first\n${history.join('\n')}` : '',
      r.looks > 0 ? `Before you answer you can put up to ${r.looks} questions to the simulation in the rule language of its engine, a few at a time or all at once: answer {"look": ["a question", ...]} and you are shown what they come to.` : '',
      r.mayFile.length && !r.filed ? `Beside the rest, "file" may hold things and links to be put into the simulation, of these kinds alone:\n${await this.kinds(r.mayFile)}\nIts form is {"things": [{"id": "a name of your own", "components": {"kind": {"field": value}}}], "links": [{"kind": "kind", "from": "a name of your own, or #12", "to": "the same", "fields": {}}]}.` : '',
      lacked.size ? 'Your last answer lacked what follows, or had it in a form that could not be used. Give this again, whole.' : '',
      shapeOf(parts, candidates),
    ].filter(Boolean).join('\n\n');
    const byName = new Map<string, number>();
    for (const [e, n] of known) { const w = n.toLowerCase(); if (!byName.has(w)) byName.set(w, e); }
    return {
      name: str(titled.rows[0]?.N) || 'call', system, parts, known, ...(makes ? { makes } : {}), ...(building.rows.length ? { builds: true } : {}), ...(subject !== c ? { about: { id: subject, name: known.get(subject) ?? `#${subject}` } } : {}), ...(seat !== undefined ? { seat: { id: seat, name: known.get(seat) ?? `#${seat}` } } : {}),
      find: (p, said) => {
        const t = typeof said === 'object' && said !== null ? str((said as { name?: unknown }).name) || String((said as { id?: unknown }).id ?? '') : String(said).trim();
        const n = /^#?(\d+)$/.exec(t) ?? /#(\d+)/.exec(t), e = n ? Number(n[1]) : byName.get(t.toLowerCase());
        if (e === undefined) return undefined;
        const can = ids.get(p.id);
        return can ? (can.has(e) ? e : undefined) : known.has(e) || sets.some((s) => s.answers.some((x) => x.rows.some((row) => row.some((v) => kindOfValue(v) === 'entity' && Number(inner(v)) === e)))) ? e : undefined;
      },
    };
  }

  /**
   * What a briefing holds (`ew:briefing`), each sort of thing in the words that its own lines give for it. It is the seat's;
   * where no seat answers, it is that of whom the call is about, whom a rule of the Reality has woken for it.
   */
  private async briefing(seat: number | undefined, played: number | undefined): Promise<{ title: string; says: string; order: number; most: number; ask: string; bound: string[] }[]> {
    const of = seat ?? played;
    if (of === undefined) return [];
    const ready = async () => (await this.ask(`ew:asks_briefing(entity(${of}), ready: R)`)).rows[0];
    let wakes = await ready(), mine = false;
    if (!wakes) { mine = true; await this.write([{ op: 'insert', entity: of, kind: 'ew:asks_briefing', fields: [] }]).catch(() => undefined); wakes = await ready(); }
    // It is worked out as the request settles. One that a running clock works out comes within a tick or two.
    for (let i = 0; wakes && wakes.R !== true && i < 20; i++) { await new Promise((r) => setTimeout(r, 100)); wakes = await ready(); }
    const [lines, shown] = await Promise.all([
      this.ask(`ew:uses_briefing(entity(${of}), B), ew:line_of(L, B), ew:brief_line(L, what: W, order: O, most: M, title: T, ask: Q, says: S)`),
      this.ask(`ew:is_shown(entity(${of}), X, what: W, rank: R)`),
    ]);
    if (mine) void this.write([{ op: 'remove', entity: of, kind: 'ew:asks_briefing' }]).catch(() => undefined);
    const first = new Set<string>();
    return lines.rows.sort((a, b) => num(a.O) - num(b.O) || num(a.L) - num(b.L)).flatMap((l) => {
      // The first line of a sort says how many things are chosen; a further one says more about the same ones.
      const what = str(l.W), further = first.has(what), ask = str(l.Q);
      first.add(what);
      if (!ask) return [];
      const things = shown.rows.filter((s) => s.W === l.W).sort((a, b) => num(a.R) - num(b.R)).map((s) => num(s.X));
      const asks = things.map((x) => bound(ask, { Thing: x, Seat: of, Played: played ?? of, Subject: played ?? of })).filter((x): x is string => x !== null);
      return asks.length ? [{ title: str(l.T), says: str(l.S), order: num(l.O), most: further ? Math.max(1, num(l.M, 200)) : 400, ask: '', bound: asks }] : [];
    });
  }
}

const set = (entity: number, field: string, v: unknown) => ({ op: 'set', entity, kind: 'ew:asking', field, value: v });
const cost = (entity: number, units: number) => ({ op: 'add', entity, kind: 'ew:asking', field: 'cost', value: value('float', units) });
