/** The calls of a Reality, carried out with an engine played by a few tables (command-center #575). */
import { describe, expect, it } from 'vitest';
import { bound, CallRunner, readObject, repliesOf, spanWords, textSoFar, type CallHost, type ModelAsk, type Part } from '../src/play/calls.js';

const T = (v: string) => ({ t: 'text', v }), I = (v: number) => ({ t: 'int', v }), F = (v: number) => ({ t: 'float', v }), B = (v: boolean) => ({ t: 'bool', v }), E = (v: number) => ({ t: 'entity', v });
const L = (...v: string[]) => ({ t: 'list', v: v.map(T) }), NONE = { t: 'nothing' };
type Command = Record<string, unknown>;

/** A Reality with one call (100) about Mara (1), one asking (200), and the answers that its queries would get. */
function reality(o: { words?: string; waits?: boolean; looks?: number; lacks?: number[]; mayFile?: string[]; parts?: unknown[][]; orphan?: boolean; makes?: unknown[]; builds?: boolean; whole?: boolean; over?: boolean; eyes?: boolean } = {}) {
  const state = { filed: false, now: o.orphan ? 'asked' : 'waiting', writes: [] as Command[][], setups: [] as unknown[] };
  const parts = o.parts ?? [[E(301), E(100), T('says'), T(''), T('Their words.'), T('text'), T(''), L(), NONE, NONE, B(true), I(0), I(8)], [E(302), E(100), T('deeds'), T('what'), T('The deed.'), T('choice'), T(''), L('take', 'give'), NONE, NONE, B(true), I(0), I(2)], [E(303), E(100), T('deeds'), T('to'), T('To whom.'), T('thing'), T('ew:at(X, P), ew:at(Subject, P)'), L(), NONE, NONE, B(true), I(0), I(2)]];
  const answer = (q: string): { columns: string[]; rows: unknown[][] } | undefined => {
    if (q === 'ew:asking(A, state: "asked")') return { columns: ['A'], rows: state.now === 'asked' ? [[E(200)]] : [] };
    if (q.startsWith('ew:asking(A, state: "waiting", ready: true')) return { columns: ['A', 'W', 'T', 'C', 'Q', 'M', 'O', 'R', 'L', 'B', 'N', 'F', 'D', 'H'], rows: state.now === 'waiting' ? [[E(200), T(o.words ?? ''), I(0), E(100), T('What do they say?'), T('careful'), I(0), I(0), I(o.looks ?? 0), B(false), I(0), L(...(o.mayFile ?? [])), B(state.filed), B(!!o.waits)]] : [] };
    if (q === 'ew:asking(entity(200), state: S)') return { columns: ['S'], rows: [[T(state.now)]] };
    if (q === 'ew:asking(entity(200), ended: E)') return { columns: ['E'], rows: [[I(o.over ? 9 : -1)]] };
    if (q === 'ew:through_eyes(entity(200), X)') return { columns: ['X'], rows: o.eyes ? [[E(1)]] : [] };
    if (q === 'ew:has_name_for(entity(1), Y, apart: N)') return { columns: ['Y', 'N'], rows: [[E(2), T('Uncle Ivo')], [E(3), T('the old wolf')]] };
    if (q === 'ew:knows_as(entity(1), Y, name: N)') return { columns: ['Y', 'N'], rows: [[E(2), T('A man in a wet coat')]] };
    if (q === 'ew:asks_about(entity(200), X)') return { columns: ['X'], rows: [[E(o.whole ? 100 : 1)]] };
    if (q === 'ew:builds(C), C == entity(100)') return { columns: ['C'], rows: o.builds ? [[E(100)]] : [] };
    if (q.startsWith('ew:makes_picture(entity(100)')) return { columns: ['F', 'S', 'W', 'H'], rows: o.makes ? [o.makes] : [] };
    if (q.startsWith('ew:asks_seat')) return { columns: ['P'], rows: [[E(50)]] };
    if (q.startsWith('ew:asked_because')) return { columns: ['A', 'E'], rows: [] };
    if (q.startsWith('ew:shows_for')) return { columns: ['S', 'C', 'T', 'Q', 'W', 'O', 'M'], rows: [[E(401), E(100), T('Who is there'), T('ew:at(X, P), ew:at(Subject, P), ew:metadata(X, name: N), ew:seen(X, at: At)'), T('{X}, last seen {At|ago}'), I(2), I(1)], [E(402), E(100), T('What set it off'), T('ew:event(Cause)'), T(''), I(1), I(5)], [E(403), E(100), T('Debts'), T('ew:debt(Subject, V)'), T(''), I(3), I(5)]] };
    if (q.startsWith('ew:part_for')) return { columns: ['P', 'C', 'N', 'F', 'M', 'K', 'Q', 'L', 'Lo', 'Hi', 'D', 'Le', 'Mo'], rows: parts };
    if (q.startsWith('ew:asking_lacks')) return { columns: ['A', 'P'], rows: (o.lacks ?? []).map((p) => [E(200), E(p)]) };
    if (q.startsWith('engine:clock')) return { columns: ['C', 'N'], rows: [[E(9), I(10_000)]] };
    const named = /^ew:metadata\(entity\((\d+)\), name: N\)$/.exec(q);
    if (named) { const n = ({ 100: 'Speaks', 1: 'Mara', 2: 'Ivo', 3: 'a wolf', 50: 'Mara’s voice' } as Record<string, string>)[named[1]!]; return { columns: ['N'], rows: n ? [[T(n)]] : [] }; }
    if (q.startsWith('ew:plays')) return { columns: ['B'], rows: [[E(1)]] };
    if (q.startsWith('ew:at(X, P), ew:at(entity(1), P), ew:metadata')) return { columns: ['X', 'P', 'N', 'At'], rows: [[E(2), E(7), T('Ivo'), I(8_560)], [E(3), E(7), T('a wolf'), I(9_990)]] };
    if (q === 'ew:at(X, P), ew:at(entity(1), P)') return { columns: ['X', 'P'], rows: [[E(2), E(7)], [E(3), E(7)]] };
    if (q === 'ew:debt(entity(1), V)') return { columns: ['V'], rows: [] };
    if (q === 'ew:age(X, V)') return { columns: ['X', 'V'], rows: [[E(2), F(21)]] };
    return undefined;
  };
  const engine: CallHost['engine'] = {
    query: async (q) => { const a = answer(q); if (!a) throw new Error(`no such kind in ${q}`); return a; },
    request: async (c) => { const all = c as Command[]; state.writes.push(all); for (const x of all) if (x.op === 'set' && x.field === 'state') { const s = (x.value as { v: string }).v; state.now = s === 'given' ? 'done' : s === 'unanswered' || s === 'refused' ? 'failed' : s; } else if (x.op === 'set' && x.field === 'filed') state.filed = true; },
    setup: async (s) => void state.setups.push(s),
    describe: async (kinds) => ({ kinds: kinds.map((id) => ({ id, class: id === 'ew:wished' ? 'relationship' : 'component', description: 'Something.', fields: id === 'ew:wish' ? [{ name: 'lacks', type: 'text', description: 'What there is none of.', required: true }] : [] })) }),
  };
  const filed = () => state.writes.flat().filter((c) => c.op === 'spawn').map((c) => (c.then as Command[]).map((x) => (x.op === 'insert' ? Object.fromEntries((x.fields as [string, { v: unknown }][]).map(([k, v]) => [k, v.v])) : [x.kind, x.to])));
  return { engine, state, filed };
}
const host = (r: ReturnType<typeof reality>, answer: CallHost['answer'], more: Partial<CallHost> = {}) => { let t = 0; return new CallRunner({ engine: r.engine, answer, clock: () => (t += 10), ...more }); };

describe('the calls of a Reality', () => {
  it('shows what the call shows, asks for its parts, and files the answer as its parts', async () => {
    const r = reality({ words: 'Ivo: "Across, now."' }), asked: ModelAsk[] = [];
    const runner = host(r, async (a) => { asked.push(a); return { text: 'Here:\n```json\n{"says": "Six pennies.", "deeds": [{"what": "Take", "to": "#2"}, {"what": "give", "to": "the wolf king"}, {"what": "take", "to": 3}]}\n```', model: 'm', units: 2.5 }; });
    await runner.settled();
    expect(asked).toHaveLength(1);
    expect(asked[0]).toMatchObject({ name: 'Speaks', mind: 'careful', words: 'Ivo: "Across, now."', about: { id: 1, name: 'Mara' }, seat: { id: 50, name: 'Mara’s voice' }, messages: [{ role: 'user', content: 'Ivo: "Across, now."' }] });
    expect(asked[0]!.system).toContain('What do they say?');
    expect(asked[0]!.system).toContain('It is about Mara (#1).');
    expect(asked[0]!.system).toContain('## Who is there\n- Ivo (#2), last seen 24 hours ago\n- and 1 more that are not shown');
    // What names something that is not there this time is left out; what came to nothing is said.
    expect(asked[0]!.system).not.toContain('What set it off');
    expect(asked[0]!.system).toContain('There is nothing under: Debts.');
    expect(asked[0]!.system).toContain('the number of one of these: Ivo (#2); a wolf (#3)');
    expect(r.filed()).toEqual([
      [{ part: 'says', item: 0, field: '', text: 'Six pennies.' }, ['ew:reply_to', 200]],
      [{ part: 'deeds', item: 0, field: 'what', text: 'take' }, ['ew:reply_to', 200]], [{ part: 'deeds', item: 0, field: 'to', text: '#2' }, ['ew:reply_to', 200], ['ew:reply_names', 2]],
      [{ part: 'deeds', item: 1, field: 'what', text: 'give' }, ['ew:reply_to', 200]],
    ]);
    expect(r.state.writes.at(-1)).toContainEqual({ op: 'set', entity: 200, kind: 'ew:asking', field: 'state', value: T('given') });
    expect(r.state.writes.at(-1)).toContainEqual({ op: 'add', entity: 200, kind: 'ew:asking', field: 'cost', value: F(2.5) });
  });
  it('asks for a file where the answer is one, by the words of the call and what is shown, and nothing else', async () => {
    const file = [E(301), E(100), T('file'), T(''), T('Its path.'), T('text'), T(''), L(), NONE, NONE, B(true), I(0), I(1)];
    const r = reality({ makes: [T('image'), T('A woodcut.'), I(512), I(640)], parts: [file] }), asked: ModelAsk[] = [];
    await host(r, async (a) => { asked.push(a); return { text: '{"file": "media/200.png"}', model: 'painter', units: 9 }; }).settled();
    expect(asked[0]).toMatchObject({ makes: { form: 'image', style: 'A woodcut.', wide: 512, high: 640 } });
    expect(asked[0]!.system).toBe('What do they say?\nA woodcut.\nWho is there: Ivo, last seen 24 hours ago');
    expect(r.filed()).toEqual([[{ part: 'file', item: 0, field: '', text: 'media/200.png' }, ['ew:reply_to', 200]]]);
    const not = reality({ makes: [T('sound'), T(''), I(0), I(0)], parts: [file] }); let n = 0;
    await host(not, async () => { n++; throw Object.assign(new Error('Nothing here makes sounds.'), { code: 'cannot' }); }).settled();
    expect(n).toBe(1); expect(not.state.writes.at(-1)).toContainEqual({ op: 'set', entity: 200, kind: 'ew:asking', field: 'state', value: T('refused') });
  });
  it('asks for a number without bounds as one, and for nothing that could not be named now', async () => {
    const part = (id: number, name: string, form: string, among: string, needed: boolean, high: unknown = NONE) => [E(id), E(100), T(name), T(''), T('It.'), T(form), T(among), L(), NONE, high, B(needed), I(0), I(1)];
    const r = reality({ parts: [part(301, 'much', 'number', '', true), part(302, 'few', 'number', '', true, F(9)), part(303, 'owes', 'thing', 'ew:debt(Subject, V)', false), part(304, 'whom', 'thing', 'ew:debt(Subject, V)', true)] }); let system = '';
    await host(r, async (a) => { system = a.system; return { text: '{}', model: 'm' }; }).settled();
    expect(system).toContain('- "much": a number. It.\n- "few": a number, at most 9. It.\n- "whom": nothing can be named here now; leave it out. It.');
    expect(system).not.toContain('"owes"');
  });
  it('says where something is to be built, which no model can do by itself', async () => {
    const r = reality({ builds: true }), asked: ModelAsk[] = [];
    await host(r, async (a) => { asked.push(a); throw Object.assign(new Error('Nobody here can build.'), { code: 'cannot' }); }).settled();
    expect(asked).toHaveLength(1); expect(asked[0]!.builds).toBe(true);
    expect(r.state.writes.at(-1)).toContainEqual({ op: 'set', entity: 200, kind: 'ew:asking', field: 'why', value: T('Nobody here can build.') });
  });
  it('asks once more where a number is named that is shown nowhere, and then takes what there is', async () => {
    const r = reality({ words: 'x' }), asked: ModelAsk[] = [];
    await host(r, async (a) => { asked.push(a); return { text: asked.length === 1 ? '{"says": "Psst.", "deeds": [{"what": "give", "to": "#77"}]}' : '{"says": "Psst.", "deeds": [{"what": "give", "to": "#2"}]}', model: 'm', units: 1 }; }).settled();
    expect(asked).toHaveLength(2);
    expect(asked[1]!.messages.at(-1)!.content).toContain('Not shown here: "#77" (deeds, to).');
    expect(r.filed()).toContainEqual([{ part: 'deeds', item: 0, field: 'to', text: '#2' }, ['ew:reply_to', 200], ['ew:reply_names', 2]]);
    const still = reality({ words: 'x' }); let n = 0;
    await host(still, async () => { n++; return { text: '{"says": "Psst.", "deeds": [{"what": "give", "to": "#77"}]}', model: 'm', units: 1 }; }).settled();
    expect(n).toBe(2);
    expect(still.filed().flat()).not.toContainEqual(expect.objectContaining({ field: 'to' }));
  });
  it('asks again only for what was lacking', async () => {
    const r = reality({ lacks: [301] }); let system = '';
    await host(r, async (a) => { system = a.system; return { text: '{"says": "No."}', model: 'm' }; }).settled();
    expect(system).toContain('Your last answer lacked what follows');
    expect(system).not.toContain('"deeds"');
  });
  it('takes up again what was under way when it stopped', async () => {
    const r = reality({ orphan: true }); let n = 0;
    await host(r, async () => { n++; return { text: '{"says": "Yes."}', model: 'm' }; }).settled();
    expect(n).toBe(1);
  });
  it('lets the model put questions first', async () => {
    const r = reality({ looks: 2 }), seen: string[] = [];
    await host(r, async (a) => { seen.push(a.messages.at(-1)!.content); return { text: a.messages.length === 1 ? '{"look": ["ew:age(X, V)", "ew:none(X)"]}' : '{"says": "He is a child."}', model: 'm' }; }).settled();
    expect(seen[1]).toContain('X: Ivo (#2), V: 21');
    expect(seen[1]).toContain('could not be answered: no such kind');
    expect(r.filed()).toHaveLength(1);
  });
  it('counts its questions one by one, and lets it put no more than it may', async () => {
    const r = reality({ looks: 3 }), seen: string[] = [];
    await host(r, async (a) => { seen.push(a.messages.at(-1)!.content); return { text: a.messages.length < 7 ? '{"look": ["ew:age(X, V)", "ew:age(X, V)"]}' : '{"says": "Well."}', model: 'm' }; }).settled();
    expect(seen.map((s) => [s.split('ew:age(').length - 1, /You can put 1 more\.|Answer now\./.exec(s)?.[0]])).toEqual([[0, 'Answer now.'], [2, 'You can put 1 more.'], [1, 'Answer now.']]);
  });
  it('is about nobody where it is about the whole, and shows a name as whoever looks knows it', async () => {
    let system = ''; const answer = async (a: ModelAsk) => { system = a.system; return { text: '{"says": "No."}', model: 'm' }; };
    await host(reality({ whole: true }), answer).settled(); expect(system).not.toContain('It is about');
    await host(reality({ eyes: true }), answer).settled();
    expect(system).toContain('- A man in a wet coat (#2), last seen'); expect(system).toContain('the number of one of these: A man in a wet coat (#2); the old wolf (#3)'); expect(system).not.toContain('Ivo');
  });
  it('makes nothing of an answer to what is over by then', async () => {
    const r = reality({ over: true }); await host(r, async () => { r.state.now = 'failed'; return { text: '{"says": "Late."}', model: 'm', units: 2 }; }).settled();
    expect([r.filed(), r.state.now]).toEqual([[], 'failed']); expect(r.state.writes.at(-1)).toEqual([{ op: 'add', entity: 200, kind: 'ew:asking', field: 'cost', value: F(2) }]);
  });
  it('says what the kinds hold that may be filed, leaves out what may not, and files once', async () => {
    const r = reality({ mayFile: ['ew:wish', 'ew:wished'] }), asked: string[] = [], file = { things: [{ id: 'w', components: { 'ew:wish': { lacks: 'a tax' }, 'ew:level': {} } }], links: [{ kind: 'ew:wished', from: '#1', to: 'w' }, { kind: 'ew:at', from: 'w', to: '#7' }] };
    const runner = host(r, async (a) => { asked.push(a.system); return { text: JSON.stringify({ says: 'So be it.', file }), model: 'm' }; });
    await runner.settled();
    expect(asked[0]).toContain('of these kinds alone:\n- ew:wish: Something.\n  - lacks: text. What there is none of. It has to be given.\n- ew:wished (a link): Something.');
    expect(r.state.setups).toEqual([{ things: [{ id: 'w', components: { 'ew:wish': { lacks: 'a tax' } } }], links: [{ kind: 'ew:wished', from: '#1', to: 'w' }] }]);
    expect(r.state.writes.at(-1)).toContainEqual({ op: 'set', entity: 200, kind: 'ew:asking', field: 'why', value: T('It may not file ew:level, ew:at.') });
    r.state.now = 'waiting'; await runner.settled();
    expect(r.state.setups).toHaveLength(1); expect(asked[1]).not.toContain('may hold things and links');
  });
  it('files things of the kinds that it may file, and no others', async () => {
    for (const [kind, n] of [['ew:event', 1], ['ew:level', 0]] as const) {
      const r = reality({ mayFile: ['ew:event'] });
      await host(r, async () => ({ text: JSON.stringify({ says: 'So be it.', file: { things: [{ id: 'a', components: { [kind]: {} } }] } }), model: 'm' })).settled();
      expect(r.state.setups).toHaveLength(n);
      expect(r.state.now).toBe('done');
    }
  });
  it('says that nobody answered where there is no compute, and after three failures', async () => {
    const out = reality();
    await host(out, async () => { throw Object.assign(new Error('The month’s compute is used up.'), { code: 'compute_used_up' }); }).settled();
    expect(out.state.now).toBe('failed');
    const r = reality(); let t = 0, n = 0;
    const runner = new CallRunner({ engine: r.engine, clock: () => t, answer: async () => { n++; throw new Error('no connection'); } });
    for (let i = 0; i < 6; i++) { await runner.settled(); t += 2_000; }
    expect(n).toBeLessThan(6);
    for (let i = 0; i < 3; i++) { t += 60_000; await runner.settled(); }
    expect([n, r.state.now]).toEqual([3, 'failed']);
  });
  it('makes no more of its own accord past the day’s limit, and lets nobody wait for it', async () => {
    const limit = async () => { throw Object.assign(new Error('Spent for today.'), { code: 'turns_limit', until: 1_000_000 }); };
    const own = reality(), runner = host(own, limit);
    await runner.settled();
    expect([own.state.now, runner.resting()?.why]).toEqual(['waiting', 'Spent for today.']);
    const waited = reality({ waits: true });
    await host(waited, limit).settled();
    expect(waited.state.now).toBe('failed');
  });
  it('gives the first text as it is written', async () => {
    const r = reality(), said: [string, boolean][] = [];
    await host(r, async (a) => { a.onText!('{"says": "Six pen'); a.onText!('{"says": "Six pennies.\\n'); return { text: '{"says": "Six pennies.\\nNow."}', model: 'm' }; }, { said: (_a, _p, t, done) => void said.push([t, done]) }).settled();
    expect(said).toEqual([['Six pen', false], ['Six pennies.\n', false], ['Six pennies.\nNow.', true]]);
  });
  it('keeps names without numbers in texts, and says which list was empty', async () => {
    const r = reality(), said: string[] = [];
    await host(r, async (a) => { a.onText!('{"says": "Ask Ivo (#2'); a.onText!('{"says": "Ask Ivo (#2), or #3 at 4'); return { text: '{"says": "Ask Ivo (#2), or #3 at 4.", "deeds": []}', model: 'm' }; }, { said: (_a, _p, t) => void said.push(t) }).settled();
    expect(said).toEqual(['Ask Ivo', 'Ask Ivo, or a wolf at 4', 'Ask Ivo, or a wolf at 4.']);
    expect(r.filed()).toEqual([[{ part: 'says', item: 0, field: '', text: 'Ask Ivo, or a wolf at 4.' }, ['ew:reply_to', 200]]]);
    expect(r.state.writes.at(-1)).toContainEqual({ op: 'relate', kind: 'ew:gave_none', from: 200, to: 302, fields: [] });
  });
  it('can be given up', async () => {
    const r = reality();
    const runner = host(r, (a) => new Promise((_ok, no) => a.signal.addEventListener('abort', () => no(new Error('stopped')))));
    await runner.pulse(); await new Promise((ok) => setTimeout(ok, 5));
    await runner.drop(200); await runner.settled();
    expect(r.state.now).toBe('dropped');
  });
});

describe('what it reads and writes', () => {
  it('puts things in the place of their names, and never inside a text', () => {
    expect(bound('ew:at(Subject, P), N != "Subject"', { Subject: 4 })).toBe('ew:at(entity(4), P), N != "Subject"');
    expect(bound('ew:of(Cause, X)', { Subject: 4 })).toBeNull();
    expect(bound('ew:x(Subjects)', { Subject: 4 })).toBe('ew:x(Subjects)');
  });
  it('finds the object in an answer', () => {
    expect(readObject('Well {not this} then {"a": "b}", "c": {"d": 1}} and more')).toEqual({ a: 'b}', c: { d: 1 } });
    expect(readObject('{"a": ')).toBeNull();
    // As models write them: a bare word for nothing, a quote within a text, a comma too many.
    expect(readObject('{"says": "Who wants it?", "to": nothing, "for_all": true, "does": [{"kind": "#4", "to": nothing}], "goes": "#449"}')).toEqual({ says: 'Who wants it?', to: null, for_all: true, does: [{ kind: '#4', to: null }], goes: '#449' });
    expect(readObject('{"says": "She said "no", and left.", "n": -3.5,}')).toEqual({ says: 'She said "no", and left.', n: -3.5 });
    expect(readObject('{"list": ["a "b" c", "d", nothing], feels: cold and tired\n, "x": {}}')).toEqual({ list: ['a "b" c', 'd'], feels: 'cold and tired', x: {} });
    // One that breaks off has no answer in it, and neither has what stands inside.
    expect(readObject('{"says": "x", "does": [{"kind": "#4"}], "to": "')).toBeNull();
    expect(readObject('{"b": 1} {"a": 2}', ['a'])).toEqual({ a: 2 });
    expect(readObject('{"b": 1}', ['a'])).toBeNull();
    expect(readObject('I do nothing. {}', ['a'])).toEqual({});
  });
  it('reads numbers, flags and lists that come in other forms', () => {
    const p = (name: string, form: string, field = '', more: Partial<Part> = {}): Part => ({ id: 1, name, field, form, means: '', among: '', choices: [], low: null, high: null, needed: true, least: 0, most: 8, ...more });
    expect(repliesOf({ n: '12 pennies', y: 'No', t: ['one', 'two'], w: 'maybe', l: ['a', 'b'] }, [p('n', 'number'), p('y', 'yes'), p('t', 'text'), p('w', 'yes'), p('l', 'text', 'what')], () => undefined))
      .toEqual([{ part: 'n', item: 0, field: '', number: 12 }, { part: 'y', item: 0, field: '', yes: false }, { part: 't', item: 0, field: '', text: 'one\ntwo' }, { part: 'l', item: 0, field: 'what', text: 'a' }, { part: 'l', item: 1, field: 'what', text: 'b' }]);
  });
  it('words a span of time', () => expect([1, 90, 2880, 90 * 1440, 525_600 * 3].map(spanWords)).toEqual(['1 minute', '2 hours', '2 days', '3 months', '3 years']));
  it('reads a text that is still being written', () => {
    expect(textSoFar('{"other": 1, "says": "a \\"b\\" \\u00e9', 'says')).toEqual({ text: 'a "b" é', done: false });
    expect(textSoFar('{"says": "a", "x"', 'says')).toEqual({ text: 'a', done: true });
  });
});
