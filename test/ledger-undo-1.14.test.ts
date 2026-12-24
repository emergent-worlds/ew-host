/**
 * 1.14 (command-center #817 run 8): a tunnel's description may carry its calls from the platform's ledger, and a page may
 * undo its own last change to the engine, with what the named systems did in answer, keeping everyone else's: the map
 * module's undo of its last stroke. The relay keeps where the engine's history stood before the page's last request; the
 * engine socket carries the undo to a server that holds the engine; a host before 1.14 is never sent the message.
 */
import { describe, expect, it } from 'vitest';
import { connectHost, EngineRelay, HostBridge, Manifest, pairedTransports, TunnelDescription, type Hello, type HostHandlers, type Transport } from '../src/index.js';
import { serveEngine, socketEngine } from '../src/engine-socket.js';

const display = { theme: 'light', textSize: 'default', contrast: 'default', motion: 'full', language: 'en' } as const;
const frame = { agent: { width: 160, height: 40 }, menu: { width: 48, height: 40 } };

/** An engine that answers the state, requests and undo, and records what it was asked. */
function fakeEngine() {
  const asked: { method: string; path: string; body?: unknown }[] = [];
  let entries = 40;
  const fetch = (async (url: string, init?: RequestInit) => {
    const path = new URL(url).pathname;
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    asked.push({ method: init?.method ?? 'GET', path, ...(body === undefined ? {} : { body }) });
    const json = (v: unknown) => new Response(JSON.stringify(v), { status: 200 });
    if (path === '/api/state') return json({ tick: 9, entries });
    if (path === '/api/request') { entries += 2; return json({ queued: true }); }
    if (path === '/api/undo') return json({ reverted: [{ entity: 7, kind: 'ew:extent', field: 'cells' }], kept: [] });
    return json({});
  }) as typeof globalThis.fetch;
  return { asked, relay: new EngineRelay({ url: 'http://engine.invalid', token: 'page', fetch }) };
}

describe('1.14: a page undoes its own last change', () => {
  it('the relay undoes from where the history stood before the page’s last request, once', async () => {
    const { asked, relay } = fakeEngine();
    expect(await relay.undo()).toEqual({ undone: false });
    await relay.request({ commands: [{ op: 'set', entity: 7, kind: 'ew:extent', field: 'cells' }] } as never);
    await relay.request({ commands: [{ op: 'set', entity: 7, kind: 'ew:extent', field: 'cells' }] } as never);
    const r = await relay.undo(['extent.paint']);
    expect(r.undone).toBe(true);
    expect(r.reverted).toEqual([{ entity: 7, kind: 'ew:extent', field: 'cells' }]);
    // The second request began at entry 42, after the first added two.
    expect(asked.find((a) => a.path === '/api/undo')?.body).toEqual({ since: 42, systems: ['extent.paint'] });
    expect(await relay.undo()).toEqual({ undone: false });
  });

  it('goes over the engine socket to the server that holds the engine', async () => {
    const { asked, relay } = fakeEngine();
    const [app, server] = pairedTransports();
    serveEngine(server, relay, {});
    const engine = socketEngine(app);
    await engine.request({ commands: [{ op: 'set', entity: 7, kind: 'ew:extent', field: 'cells' }] } as never);
    expect((await engine.undo!(['extent.paint'])).undone).toBe(true);
    expect(asked.find((a) => a.path === '/api/undo')?.body).toEqual({ since: 40, systems: ['extent.paint'] });
  });

  async function open(grants: { action: string; kind: string }[], relay: EngineRelay) {
    const [hostSide, pageSide] = pairedTransports();
    const manifest = Manifest.parse({ name: 'map', kind: 'module', version: '2.6.0', owner: '@ironwrit', engine: '^2', asks: { surface: 'full', grants } });
    new HostBridge(hostSide, { manifest, contract: { tunnels: [], keeps: [] } as never, engine: relay, handlers: {} as HostHandlers, reality: { name: 'Salt Harbor', version: '2.0.0' }, display, frame });
    const conn = await connectHost(pageSide);
    await new Promise((r) => setTimeout(r, 5));
    return conn;
  }

  it('a page with the grant to change undoes through its host, and one without is refused', async () => {
    const { relay } = fakeEngine();
    const conn = await open([{ action: 'read', kind: '*' }, { action: 'write', kind: 'ew:extent' }], relay);
    await conn.request({ commands: [{ op: 'set', entity: 7, kind: 'ew:extent', field: 'cells' }] } as never);
    expect((await conn.undo(['extent.paint'])).undone).toBe(true);
    const reader = await open([{ action: 'read', kind: '*' }], fakeEngine().relay);
    await expect(reader.undo()).rejects.toThrow(/grant to change/);
  });

  it('a page on a host before 1.14 is told why and sends nothing', async () => {
    const [hostSide, pageSide] = pairedTransports();
    const sent: unknown[] = [];
    const watched: Transport = { ...pageSide, send: (m) => (sent.push(m), pageSide.send(m)) };
    const hello: Hello = { ew: 2, type: 'hello', reality: { name: 'Salt Harbor', version: '2.0.0' }, folder: { name: 'map', version: '2.5.0', kind: 'module', contract: '1.13.0' }, display, frame, grants: [], tunnels: [], players: 1 };
    const conn = connectHost(watched);
    hostSide.send(hello);
    await expect((await conn).undo()).rejects.toThrow(/cannot undo/);
    expect(sent.some((m) => (m as { type?: string }).type === 'engine.undo')).toBe(false);
  });
});

describe('1.14: a tunnel’s calls from the platform’s ledger', () => {
  it('a description may carry the ledger, and one without it is as before', () => {
    const ledger = { calls: 14, units: '11.2034', unitsPerCall: '0.8002', firstAt: '2026-12-17T10:00:00.000Z', lastAt: '2026-12-18T09:55:00.000Z' };
    expect(TunnelDescription.parse({ name: 'character', job: 'character', model: 'test.small', route: 'plan', ledger }).ledger).toEqual(ledger);
    expect(TunnelDescription.parse({ name: 'narrator', job: 'narrator', model: null, route: null }).ledger).toBeUndefined();
  });
});
