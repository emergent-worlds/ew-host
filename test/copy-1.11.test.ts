/**
 * 1.11: a page asks for a credited copy of a saved version of the Reality (command-center #688, stage H): an ending's
 * "copy and start" copies the save named for the ending, and a scene's "start a Reality from here" the save named where
 * it folded. A page built on 1.10 is unaffected: everything a 1.11 host sends it still parses as 1.10's vocabulary, and
 * every message it may send is still taken. A 1.11 page on a 1.10 host refuses to copy from a save rather than copy the
 * Reality as it stands.
 */
import { describe, expect, it } from 'vitest';
import { connectHost, EngineRelay, FolderMessage, HOST_CONTRACT, HostBridge, hostSpeaks, Manifest, pairedTransports, type CopyRecord, type Hello, type HostHandlers, type Transport } from '../src/index.js';
import { FOLDER_TYPES_110, HostMessage110 } from './fixtures/host-message-1.10.js';

const display = { theme: 'light', textSize: 'default', contrast: 'default', motion: 'full', language: 'en' } as const;
const frame = { agent: { width: 160, height: 40 }, menu: { width: 48, height: 40 } };
const manifest = { name: 'narrative-protagonist', kind: 'pack', version: '2.23.0', owner: '@ironwrit', engine: '^2', asks: { surface: 'full', grants: [{ action: 'read', kind: '*' }], models: { tunnels: ['narrator'] } } };
const contract = { tunnels: [{ name: 'narrator', description: 'Narrates the scene.', acts_on: { messages: true } }], keeps: [{ prefix: 'page/', description: 'The Reality’s page files.' }] };
const record = (over: Partial<CopyRecord> = {}): CopyRecord => ({ id: 'copy-1', name: 'Salt Harbor (copy)', folder: 'f-2', made: '2026-12-12T00:00:00Z', tick: 412, by: '@ironwrit', automatic: false, ...over });

class FakeRelay extends EngineRelay {
  constructor() {
    super({ url: 'http://engine.invalid', token: 'x' });
  }
  override query() {
    return Promise.resolve({ columns: ['N'], rows: [[{ t: 'text', v: 'Salt Harbor' }]] });
  }
}

function watched(t: Transport, seen: unknown[], sent: unknown[] = []): Transport {
  return { ...t, send: (m) => (sent.push(m), t.send(m)), onMessage: (l) => t.onMessage((m) => (seen.push(m), l(m))) };
}

async function open(handlers: HostHandlers, seen: unknown[] = []) {
  const [hostSide, pageSide] = pairedTransports();
  const bridge = new HostBridge(hostSide, { manifest: Manifest.parse(manifest), contract: contract as never, engine: new FakeRelay(), handlers, reality: { name: 'Salt Harbor', version: '2.0.0' }, display, frame });
  return { bridge, conn: await connectHost(watched(pageSide, seen)) };
}

/** A host on 1.10: its hello reports 1.10, and it answers a copy as 1.10 did. */
async function openOn110(sent: unknown[]) {
  const [hostSide, pageSide] = pairedTransports();
  hostSide.onMessage((m) => {
    const parsed = m as { type?: string; id?: number };
    if (parsed.type === 'copy.request' && typeof parsed.id === 'number') hostSide.send({ ew: 2, type: 'reply', reply_to: parsed.id, ok: true, result: record() });
  });
  const hello: Hello = { ew: 2, type: 'hello', reality: { name: 'Salt Harbor', version: '2.0.0' }, folder: { name: 'narrative-protagonist', version: '2.22.0', kind: 'pack', contract: '1.10.0' }, display, frame, grants: [], tunnels: ['narrator'], players: 1 };
  const conn = connectHost(watched(pageSide, [], sent));
  hostSide.send(hello);
  return conn;
}

describe('1.11: a copy of a saved version', () => {
  it('reports 1.11 and hands the host the version to copy', async () => {
    const asked: { name?: string; folder?: string; version?: string }[] = [];
    const { conn } = await open({ copy: async (m) => (asked.push({ ...(m.name ? { name: m.name } : {}), ...(m.version ? { version: m.version } : {}) }), record({ name: m.name ?? 'Salt Harbor (copy)' })) });
    expect(conn.hello.folder.contract).toBe(HOST_CONTRACT);
    expect(hostSpeaks(conn.hello, '1.11')).toBe(true);
    expect(await conn.copy('The Sea Won', undefined, 'v-ending')).toMatchObject({ name: 'The Sea Won', folder: 'f-2' });
    await conn.copy();
    expect(asked).toEqual([{ name: 'The Sea Won', version: 'v-ending' }, {}]);
  });

  it('refuses a version that is not a version, and a host with no copies says so', async () => {
    expect(FolderMessage.safeParse({ ew: 2, id: 1, type: 'copy.request', version: '' }).success).toBe(false);
    expect(FolderMessage.safeParse({ ew: 2, id: 1, type: 'copy.request', version: 'x'.repeat(201) }).success).toBe(false);
    const { conn } = await open({});
    await expect(conn.copy(undefined, undefined, 'v-1')).rejects.toMatchObject({ code: 'unavailable' });
  });

  it('copies from a save only on a host that can, and otherwise as 1.10 did', async () => {
    const sent: unknown[] = [];
    const conn = await openOn110(sent);
    expect(hostSpeaks(conn.hello, '1.11')).toBe(false);
    await expect(conn.copy('The Sea Won', undefined, 'v-ending')).rejects.toThrow(/cannot start a copy from a save/);
    expect(sent.some((m) => (m as { type?: string }).type === 'copy.request')).toBe(false);
    expect(await conn.copy('Salt Harbor again')).toMatchObject({ folder: 'f-2' });
    const asked = sent.find((m) => (m as { type?: string }).type === 'copy.request') as Record<string, unknown>;
    expect(asked).toMatchObject({ name: 'Salt Harbor again' });
    expect('version' in asked).toBe(false);
  });

  it('leaves a page on 1.10 unaffected: what the host sends it parses as 1.10, and what it sends is taken', async () => {
    const seen: unknown[] = [];
    const { conn, bridge } = await open({ copy: async () => record(), save: async () => ({ version: 'v-2' }), meter: () => undefined }, seen);
    expect((await conn.query('ew:metadata(E, name: N)')).rows).toHaveLength(1);
    expect(await conn.copy()).toMatchObject({ folder: 'f-2' });
    expect(await conn.save('the Quay, day 21')).toEqual({ version: 'v-2' });
    conn.meter({ turns: 1 });
    bridge.display({ ...display, theme: 'dark' });
    bridge.quit();
    await new Promise((r) => setTimeout(r, 10));
    expect(seen.length).toBeGreaterThan(3);
    for (const m of seen) expect(HostMessage110.safeParse(m).success, JSON.stringify(m)).toBe(true);
    const hello = HostMessage110.parse(seen.find((m) => (m as { type?: string }).type === 'hello')) as { folder: { contract?: string } };
    expect(hello.folder.contract).toBe(HOST_CONTRACT);
    const types = new Set(FolderMessage.options.map((o) => o.shape.type.value));
    for (const t of FOLDER_TYPES_110) expect(types.has(t)).toBe(true);
  });
});
