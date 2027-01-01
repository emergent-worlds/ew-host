/**
 * The first files of a module, a pack or a structure someone makes (command-center #575, gap A2): the least that is whole and
 * works, for its maker to write over. A pack's page is given `host.js`, its way to the Reality, small enough to read.
 */
import type { ItemKind } from './item-check.js';

/**
 * The version an item begins at. A Reality asks for the series an item was in when it took it, and an item keeps to its series:
 * one begun at 0.1.0 could never leave 0.1.x, with no number for something added.
 */
export const STARTING_VERSION = '1.0.0';

/** A page's way to the Reality under contract 1.0, with no library. */
export const PAGE_HOST = `// This page's way to the Reality it is shown for. The host hands the page one port; everything goes through it.
let port, next = 1;
const waiting = new Map(), rows = new Map(), said = new Map(), hears = new Set(), looks = new Set();
const send = (m) => port.postMessage({ ew: 2, ...m });
const ask = (m) => new Promise((done, fail) => { const id = next++; waiting.set(id, { done, fail }); send({ id, ...m }); });

/** Resolves once the Reality is there, to its hello: { reality: { name }, display: { theme }, ... }. */
export const ready = new Promise((open) => {
  addEventListener('message', (e) => {
    if (port || e.source !== window.parent || e.data?.ewHost !== 1 || !e.ports[0]) return;
    port = e.ports[0];
    port.onmessage = ({ data: m }) => {
      if (m.type === 'hello') { send({ type: 'ready' }); open(m); }
      else if (m.type === 'reply') { const w = waiting.get(m.reply_to); waiting.delete(m.reply_to); if (w) m.ok ? w.done(m.result) : w.fail(Object.assign(new Error(m.error || 'refused'), { code: m.code, detail: m.detail })); }
      else if (m.type === 'engine.rows') rows.get(m.sub)?.(m);
      else if (m.type === 'tunnel.output') said.get(m.tunnel)?.(m.text, m.done);
      else if (m.type === 'engine.tick') for (const f of hears) f(m);
      else if (m.type === 'display') for (const f of looks) f(m.display);
    };
  });
});
/** Reads the engine: { columns, rows }, each value { t, v }. */
export const query = (q) => ask({ type: 'engine.query', query: q });
/** Changes the Reality, within what the pack's manifest asks to write (asks.grants). */
export const request = (commands, settle = true) => ask({ type: 'engine.request', request: { commands, ...(settle ? { settle: true } : {}) } });
/** Calls onRows({ columns, added, removed }) with the first rows and then with each change. Resolves to what ends it. */
export const subscribe = async (q, onRows) => {
  // Asked once first: a query that cannot be answered is refused with its reason, and a faulty subscription says nothing.
  await query(q);
  const sub = 's' + next++; rows.set(sub, onRows);
  try { await ask({ type: 'engine.subscribe', sub, query: q }); } catch (e) { rows.delete(sub); throw e; }
  return () => { rows.delete(sub); send({ type: 'engine.unsubscribe', sub }); };
};
/** Calls f({ tick, now }) as time passes. Ticks are told only to a page that follows something, so this follows the clock. */
export const onTick = (f) => { if (!hears.size) subscribe('engine:clock(C, tick: T)', () => {}).catch(() => {}); hears.add(f); return () => void hears.delete(f); };
/** Every change to one field of one entity. */
export const history = (entity, kind, field) => ask({ type: 'engine.history', entity, kind, field });
/** Calls f(display) when the player's theme, text size, contrast, motion or language changes. */
export const onDisplay = (f) => { looks.add(f); return () => void looks.delete(f); };
/** Says something to one of the pack's tunnels; typed is the line exactly as the person typed it. */
export const tell = (tunnel, text, onSaid, typed) => { said.set(tunnel, onSaid); return ask({ type: 'tunnel.send', tunnel, text, ...(typed ? { typed } : {}) }); };
/** A text file of the Reality's own. */
export const readFile = async (path) => (await ask({ type: 'file.read', path })).data;
/** Writes one under a prefix the pack's contract keeps. */
export const writeFile = async (path, data) => void (await ask({ type: 'file.write', path, data }));
/** The player's own settings for this pack, read and stored whole. */
export const prefs = () => ask({ type: 'prefs.get' });
export const setPrefs = async (prefs) => void (await ask({ type: 'prefs.set', prefs }));
`;

const json = (v: unknown) => `${JSON.stringify(v, null, 2)}\n`;

export interface NewItem {
  kind: ItemKind; name: string; owner: string; description: string;
  /** The slot a module fills. One that names none begins with content and no code. */
  fills?: { giver?: string; slot: string; version?: number };
}

/** The first files of an item, by path. */
export function itemFiles(o: NewItem): Map<string, string> {
  const manifest = { name: o.name, kind: o.kind, version: STARTING_VERSION, owner: o.owner.startsWith('@') ? o.owner : `@${o.owner}`, description: o.description, engine: '^2' };
  if (o.kind === 'structure') {
    const local = o.name.split(':')[1] ?? 'thing', title = local.replace(/[_-]/g, ' ');
    return new Map([
      ['manifest.json', json(manifest)],
      ['structure.json', json({ name: o.name, version: STARTING_VERSION, description: o.description || o.name, requires: [], components: [{ id: o.name, description: `A ${local.replace(/[_-]/g, ' ')}.`, fields: [] }], relationships: [], systems: [] })],
      ['guide.md', `# ${title[0]!.toUpperCase()}${title.slice(1)}\n\n${o.description || 'What it is, in one sentence.'}\n\n## What makes it complete\n\n## How to build with it\n\n## What it belongs with\n\n## Fitting it to a world\n\n## When to use something else\n`],
    ]);
  }
  if (o.kind === 'module' && !o.fills) return new Map([
    ['manifest.json', json({ ...manifest, structures: { 'ew:metadata': '^2', 'ew:provenance': '^2' } })],
    ['content.json', json({ opens: [{ name: 'place', says: 'the place it is put in', fits: 'ew:place(X)', needed: false }], things: [{ id: 'first', components: { 'ew:metadata': { name: 'The first thing', summary: o.description } } }], links: [] })],
    ['guide.md', `# ${o.name}\n\n${o.description || 'What it is, in one sentence.'}\n\n## What it brings\n\n## Where it is put\n\n## What can be changed\n`],
  ]);
  if (o.kind === 'module') return new Map([
    ['manifest.json', json({ ...manifest, asks: { surface: 'none', grants: [{ action: 'read', kind: '*' }] } })],
    ['contract.json', json({ module: 'module.js', fills: [o.fills!] })],
    ['module.js', `export default {\n  name: ${JSON.stringify(o.name)},\n  // Called as the page opens. What it is given is said by the pack whose slot this fills, in its slots.md.\n  mount(...given) {\n    return { update() {}, destroy() {} };\n  },\n};\n`],
  ]);
  return new Map([
    ['manifest.json', json({ ...manifest, entry: { web: 'index.html' }, asks: { surface: 'full', grants: [{ action: 'read', kind: '*' }] } })],
    ['contract.json', json({ gives: [], tunnels: [] })],
    ['index.html', `<!doctype html>\n<html lang="en">\n<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${o.name}</title><link rel="stylesheet" href="look.css"></head>\n<body><main id="page"></main><script type="module" src="page.js"></script></body>\n</html>\n`],
    ['look.css', ':root { color-scheme: light dark; font-family: system-ui, sans-serif; }\nbody { margin: 0; padding: 24px; }\n'],
    ['host.js', PAGE_HOST],
    ['page.js', `import { ready, query, onTick } from './host.js';\n\nconst page = document.getElementById('page');\nconst hello = await ready;\nasync function draw() {\n  const time = await query('engine:clock(C, now: N, paused: P)');\n  page.textContent = \`\${hello.reality.name}: the time is \${time.rows[0][1].v}.\`;\n}\nonTick(draw);\nawait draw();\n`],
  ]);
}
