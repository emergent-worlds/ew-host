/**
 * 1.9: a page asks its host to save the Reality under a name and is answered with the saved version, and offers the
 * person a file to save (command-center #688, stage G). A page built on 1.8 is unaffected: everything the host sends
 * it still parses as 1.8's vocabulary, and every message it may send is still taken.
 */
import { describe, expect, it } from 'vitest';
import { connectHost, EngineRelay, FolderMessage, HostBridge, Manifest, pairedTransports, SAVE_NAME_MAX, type HostHandlers, type Transport } from '../src/index.js';
import { FOLDER_TYPES_18, HostMessage18 } from './fixtures/host-message-1.8.js';

const display = { theme: 'dark', textSize: 'default', contrast: 'default', motion: 'full', language: 'en' } as const;
const frame = { agent: { width: 160, height: 40 }, menu: { width: 48, height: 40 } };
const manifest = { name: 'harbor-play', kind: 'pack', version: '2.15.0', owner: '@ironwrit', engine: '^2', asks: { surface: 'full', grants: [{ action: 'read', kind: '*' }, { action: 'write', kind: '*' }], models: { tunnels: ['narrator'] } } };
const contract = { tunnels: [{ name: 'narrator', description: 'Narrates the scene.', acts_on: { messages: true } }], keeps: [{ prefix: 'page/', description: 'The Reality’s page files.' }] };

class FakeRelay extends EngineRelay {
  constructor() {
    super({ url: 'http://engine.invalid', token: 'x' });
  }
  override query() {
    return Promise.resolve({ columns: ['N'], rows: [[{ t: 'text', v: 'Salt Harbor' }]] });
  }
  override request() {
    return Promise.resolve({ queued: true });
  }
}

/** A page's side of a pair, recording every message the host sends it. */
function watched(t: Transport, seen: unknown[]): Transport {
  return { ...t, send: (m) => t.send(m), onMessage: (l) => t.onMessage((m) => (seen.push(m), l(m))) };
}

async function open(handlers: HostHandlers, seen: unknown[] = []) {
  const [hostSide, pageSide] = pairedTransports();
  const bridge = new HostBridge(hostSide, { manifest: Manifest.parse(manifest), contract: contract as never, engine: new FakeRelay(), handlers, reality: { name: 'Salt Harbor', version: '2.0.0' }, display, frame });
  return { bridge, conn: await connectHost(watched(pageSide, seen)) };
}

describe('1.9: saves a page names, and files it offers', () => {
  it('saves under the name the page gives and answers with the version', async () => {
    const named: string[] = [];
    const { conn } = await open({ save: async (name) => (named.push(name), { version: 'v-41' }) });
    expect(await conn.save('the Harbormaster’s Office, day 21')).toEqual({ version: 'v-41' });
    expect(named).toEqual(['the Harbormaster’s Office, day 21']);
  });

  it('refuses a save where the host keeps none, and a name longer than a save may have', async () => {
    const { conn } = await open({});
    await expect(conn.save('the Quay, day 21')).rejects.toMatchObject({ code: 'unavailable' });
    const { conn: other } = await open({ save: async () => ({ version: 'v-1' }) });
    await expect(other.save('x'.repeat(SAVE_NAME_MAX + 1))).rejects.toMatchObject({ code: 'malformed' });
  });

  it('lets a page read the Reality’s label where its contract keeps it, and never write it (1.31)', async () => {
    const [hostSide, pageSide] = pairedTransports(), wrote: string[] = [];
    new HostBridge(hostSide, { manifest: Manifest.parse(manifest), contract: { ...contract, keeps: [{ prefix: 'manifest.json', description: 'Its label.' }] } as never, engine: new FakeRelay(), handlers: { fileRead: async () => btoa('{}'), fileWrite: async (path) => void wrote.push(path) }, reality: { name: 'Salt Harbor', version: '2.0.0' }, display, frame });
    const conn = await connectHost(pageSide);
    expect(await conn.readFile('manifest.json')).toBe(btoa('{}'));
    await expect(conn.writeFile('manifest.json', btoa('{"uses":{}}'))).rejects.toMatchObject({ code: 'not_kept' });
    expect(wrote).toEqual([]);
  });

  it('offers a file the page exports to the host’s dialog', async () => {
    const offered: { name: string; data: string }[] = [];
    const { conn } = await open({ exportFile: async (m) => void offered.push({ name: m.name, data: m.data }) });
    await conn.exportFile('salt-harbor-chronicle.md', btoa('# Salt Harbor\n'));
    expect(offered).toEqual([{ name: 'salt-harbor-chronicle.md', data: btoa('# Salt Harbor\n') }]);
  });

  it('leaves a page on 1.8 unaffected: what the host sends it parses as 1.8, and what it sends is taken', async () => {
    const seen: unknown[] = [];
    const store = new Map<string, string>();
    const { conn, bridge } = await open(
      {
        save: async () => ({ version: 'v-2' }),
        fileWrite: async (p, d) => void store.set(p, d),
        fileRead: async (p) => store.get(p) ?? '',
        tunnelSend: async (_t, text, output) => output(`You said: ${text}.`, true),
        copy: async () => ({ id: 'c1', name: 'a copy', folder: 'Salt Harbor', made: '2026-12-11', tick: 4, by: '@ironwrit', automatic: false }),
      },
      seen,
    );
    // What a page on 1.8 does: reads, writes a kept file, talks to a tunnel, asks for a copy.
    expect((await conn.query('ew:metadata(E, name: N)')).rows).toHaveLength(1);
    await conn.writeFile('page/look.css', 'Ym9keSB7fQ==');
    expect(await conn.readFile('page/look.css')).toBe('Ym9keSB7fQ==');
    await new Promise<void>((done) => void conn.tell('narrator', 'look around', (_t, d) => d && done()));
    await conn.copy('before the council');
    bridge.display({ ...display, theme: 'light' });
    bridge.quit();
    await new Promise((r) => setTimeout(r, 10));
    expect(seen.some((m) => (m as { type?: string }).type === 'quit')).toBe(true);
    expect(seen.length).toBeGreaterThan(5);
    for (const m of seen) expect(HostMessage18.safeParse(m).success, JSON.stringify(m)).toBe(true);
    // Every message type 1.8 knew is still one 1.9 takes.
    const types = new Set(FolderMessage.options.map((o) => o.shape.type.value));
    for (const t of FOLDER_TYPES_18) expect(types.has(t)).toBe(true);
  });
});
