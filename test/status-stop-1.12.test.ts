/**
 * 1.12: the frame of play (command-center #688, stage K). A page gives the Reality's status line with the day it reached,
 * which the host keeps where the App names the Reality; stops a tunnel's reply in flight; and is told when its preferences
 * change outside it, as when the terminal agent moves a panel for the person. The engine socket carries the line to the
 * session that holds the Reality in the cloud. A page built on 1.11 is unaffected: a 1.12 host sends it nothing outside
 * 1.11's vocabulary, the preferences notice included, and a 1.12 page on a 1.11 host sends neither a line nor a stop.
 */
import { describe, expect, it } from 'vitest';
import { connectHost, EngineRelay, FolderMessage, HOST_CONTRACT, HostBridge, Manifest, pairedTransports, serveEngine, socketEngine, STATUS_LINE_MAX, type Hello, type HostHandlers, type Transport } from '../src/index.js';
import { FOLDER_TYPES_111, HostMessage111 } from './fixtures/host-message-1.11.js';

const display = { theme: 'light', textSize: 'default', contrast: 'default', motion: 'full', language: 'en' } as const;
const frame = { agent: { width: 160, height: 40 }, menu: { width: 48, height: 40 } };
const manifest = { name: 'narrative-protagonist', kind: 'pack', version: '2.24.0', owner: '@ironwrit', engine: '^2', asks: { surface: 'full', grants: [{ action: 'read', kind: '*' }], models: { tunnels: ['narrator'] } } };
const contract = { tunnels: [{ name: 'narrator', description: 'Narrates the scene.', acts_on: { messages: true } }, { name: 'archivist', description: 'Keeps the record.', acts_on: { messages: false } }], keeps: [] };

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

async function open(handlers: HostHandlers, seen: unknown[] = [], sent: unknown[] = []) {
  const [hostSide, pageSide] = pairedTransports();
  const bridge = new HostBridge(hostSide, { manifest: Manifest.parse(manifest), contract: contract as never, engine: new FakeRelay(), handlers, reality: { name: 'Salt Harbor', version: '2.0.0' }, display, frame });
  const conn = await connectHost(watched(pageSide, seen, sent));
  await new Promise((r) => setTimeout(r, 5));
  return { bridge, conn };
}

/** A host on 1.11: its hello reports 1.11, and it answers nothing new. */
async function openOn111(sent: unknown[]) {
  const [hostSide, pageSide] = pairedTransports();
  const hello: Hello = { ew: 2, type: 'hello', reality: { name: 'Salt Harbor', version: '2.0.0' }, folder: { name: 'narrative-protagonist', version: '2.23.0', kind: 'pack', contract: '1.11.0' }, display, frame, grants: [], tunnels: ['narrator'], players: 1 };
  const conn = connectHost(watched(pageSide, [], sent));
  hostSide.send(hello);
  return conn;
}

describe('1.12: the status line, a stop and the preferences notice', () => {
  it('keeps the status line and the day, at most 140 characters', async () => {
    const kept: { line: string; day?: number }[] = [];
    const { conn } = await open({ status: (line, day) => void kept.push({ line, ...(day !== undefined ? { day } : {}) }) });
    expect(conn.hello.folder.contract).toBe(HOST_CONTRACT);
    await conn.status('day 21, morning, the Quay', 21);
    await conn.status('x'.repeat(200));
    expect(kept).toEqual([{ line: 'day 21, morning, the Quay', day: 21 }, { line: 'x'.repeat(STATUS_LINE_MAX) }]);
    expect(FolderMessage.safeParse({ ew: 2, id: 1, type: 'status.set', line: 'x'.repeat(141) }).success).toBe(false);
    expect(FolderMessage.safeParse({ ew: 2, id: 1, type: 'status.set', line: 'the Quay', day: -1 }).success).toBe(false);
    // A host that keeps no line takes it and does nothing.
    const { conn: bare } = await open({});
    await expect(bare.status('day 1, night, the Lantern', 1)).resolves.toBeUndefined();
  });

  it('stops a reply in flight, and only one of the tunnels the page may talk to', async () => {
    let abort: (() => void) | null = null;
    const handlers: HostHandlers = {
      tunnelSend: (_t, _text, output) => new Promise<void>((resolve, reject) => {
        output('The quay is', false);
        abort = () => reject(new Error('stopped'));
        void resolve;
      }),
      tunnelStop: async (tunnel) => {
        if (tunnel !== 'narrator' || !abort) return false;
        abort();
        abort = null;
        return true;
      },
    };
    const { conn } = await open(handlers);
    const parts: string[] = [];
    const told = conn.tell('narrator', 'I look at the harbour.', (t) => void parts.push(t));
    await new Promise((r) => setTimeout(r, 5));
    expect(await conn.stop('narrator')).toBe(true);
    await expect(told).rejects.toThrow(/stopped/);
    expect(parts).toEqual(['The quay is']);
    expect(await conn.stop('narrator')).toBe(false);
    await expect(conn.stop('archivist')).rejects.toMatchObject({ code: 'not_asked' });
    const { conn: bare } = await open({});
    await expect(bare.stop('narrator')).rejects.toMatchObject({ code: 'unavailable' });
  });

  it('tells a 1.12 page its preferences changed, and a page before 1.12 nothing', async () => {
    const seen: unknown[] = [];
    const { conn, bridge } = await open({}, seen);
    expect(bridge.pageSpeaks('1.12')).toBe(true);
    const got: Record<string, unknown>[] = [];
    conn.onPrefs((p) => void got.push(p));
    expect(bridge.prefsChanged({ layout: { sim: 'left' } })).toBe(true);
    await new Promise((r) => setTimeout(r, 5));
    expect(got).toEqual([{ layout: { sim: 'left' } }]);
    // A page before 1.12 says no contract in its ready, and is sent nothing it does not take.
    const [hostSide, pageSide] = pairedTransports();
    const old = new HostBridge(hostSide, { manifest: Manifest.parse(manifest), contract: contract as never, handlers: {}, reality: { name: 'Salt Harbor', version: '2.0.0' }, display, frame });
    const oldSeen: unknown[] = [];
    pageSide.onMessage((m) => void oldSeen.push(m));
    pageSide.send({ ew: 2, type: 'ready' });
    await new Promise((r) => setTimeout(r, 5));
    expect(old.pageSpeaks('1.12')).toBe(false);
    expect(old.prefsChanged({ layout: { sim: 'left' } })).toBe(false);
    await new Promise((r) => setTimeout(r, 5));
    for (const m of oldSeen) expect(HostMessage111.safeParse(m).success, JSON.stringify(m)).toBe(true);
  });

  it('sends a 1.11 host neither a line nor a stop, nor a contract in its ready', async () => {
    const sent: unknown[] = [];
    const conn = await openOn111(sent);
    await conn.status('day 21, morning, the Quay', 21);
    await expect(conn.stop('narrator')).rejects.toThrow(/cannot stop a reply/);
    expect(sent.some((m) => ['status.set', 'tunnel.stop'].includes((m as { type?: string }).type ?? ''))).toBe(false);
    const ready = sent.find((m) => (m as { type?: string }).type === 'ready') as Record<string, unknown>;
    expect(ready).toEqual({ ew: 2, type: 'ready' });
  });

  it('carries the line over the engine socket to the session that holds the Reality', async () => {
    const [server, app] = pairedTransports();
    const kept: { line: string; day?: number }[] = [];
    serveEngine(server, new FakeRelay(), { status: (line, day) => void kept.push({ line, ...(day !== undefined ? { day } : {}) }) });
    const engine = socketEngine(app);
    await engine.status('day 3, evening, the Salt Market', 3);
    expect(kept).toEqual([{ line: 'day 3, evening, the Salt Market', day: 3 }]);
    const [server2, app2] = pairedTransports();
    serveEngine(server2, new FakeRelay(), {});
    await expect(socketEngine(app2).status('day 3, evening, the Salt Market')).rejects.toThrow(/keeps no status line/);
  });

  it('leaves a page on 1.11 unaffected: what the host sends it parses as 1.11, and what it sends is taken', async () => {
    const seen: unknown[] = [];
    const { conn, bridge } = await open({ copy: async () => ({ id: 'c', name: 'Salt Harbor (copy)', folder: 'f-2', made: '2026-12-12T00:00:00Z', tick: 1, by: '@ironwrit', automatic: false }), save: async () => ({ version: 'v-2' }) }, seen);
    expect((await conn.query('ew:metadata(E, name: N)')).rows).toHaveLength(1);
    expect(await conn.save('the Quay, day 21')).toEqual({ version: 'v-2' });
    expect(await conn.copy(undefined, undefined, 'v-2')).toMatchObject({ folder: 'f-2' });
    bridge.display({ ...display, theme: 'dark' });
    bridge.quit();
    await new Promise((r) => setTimeout(r, 10));
    for (const m of seen) expect(HostMessage111.safeParse(m).success, JSON.stringify(m)).toBe(true);
    const types = new Set(FolderMessage.options.map((o) => o.shape.type.value));
    for (const t of FOLDER_TYPES_111) expect(types.has(t)).toBe(true);
    // The ready a 1.11 page sends, with no contract, is still taken.
    expect(FolderMessage.safeParse({ ew: 2, type: 'ready' }).success).toBe(true);
  });
});
