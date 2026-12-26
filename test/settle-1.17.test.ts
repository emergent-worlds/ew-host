/**
 * 1.17 (command-center #817 step 4, round eight): a page's request may be marked `settle`. It is then taken at once and the
 * Reality settled with no world time passing (emergence-engine-rs 2dcaa97, `POST /api/settle`), so the page reads what its
 * act did, any refusal and what was recorded in the same turn. A request that settles may carry no commands, to settle what
 * already waits. An engine before settling answers `settled: false`, the commands filed as a plain request; a host before
 * 1.17 is never sent a settling request.
 */
import { describe, expect, it } from 'vitest';
import { connectHost, EngineRelay, EngineRequest, HostBridge, Manifest, pairedTransports, type Hello, type HostHandlers, type Transport } from '../src/index.js';
import { serveEngine, socketEngine } from '../src/engine-socket.js';

const display = { theme: 'light', textSize: 'default', contrast: 'default', motion: 'full', language: 'en' } as const;
const frame = { agent: { width: 160, height: 40 }, menu: { width: 48, height: 40 } };
const SET = { op: 'set', entity: 7, kind: 'ew:level', field: 'value', value: { t: 'float', v: 3 } };

/** An engine that settles, or one before settling (`settles: false`), recording what it was asked. */
function fakeEngine(settles = true) {
  const asked: { method: string; path: string; body?: unknown }[] = [];
  let entries = 40;
  const fetch = (async (url: string, init?: RequestInit) => {
    const path = new URL(url).pathname;
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    asked.push({ method: init?.method ?? 'GET', path, ...(body === undefined ? {} : { body }) });
    const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status });
    if (path === '/api/state') return json({ tick: 9, entries });
    if (path === '/api/request') { entries += 1; return json({ queued: true }); }
    if (path === '/api/settle') {
      if (!settles) return new Response('', { status: 404 });
      if (body) entries += 3;
      return json({ settled: true, applied: body ? 1 : 0, ran: [{ system: 'ew:levy.call_up', commands: 2 }], errors: 0, tick: 9, now: 540, paused: true });
    }
    if (path === '/api/undo') return json({ reverted: [], kept: [] });
    return json({});
  }) as typeof globalThis.fetch;
  return { asked, relay: new EngineRelay({ url: 'http://engine.invalid', token: 'page', fetch }) };
}

describe('1.17: a request that settles', () => {
  it('the schema takes a settling request with no commands, and refuses a plain one with none', () => {
    expect(EngineRequest.safeParse({ commands: [], settle: true }).success).toBe(true);
    expect(EngineRequest.safeParse({ commands: [] }).success).toBe(false);
    expect(EngineRequest.safeParse({ commands: [SET] }).success).toBe(true);
  });

  it('the relay files the act and settles in one call, and its undo still takes the act back', async () => {
    const { asked, relay } = fakeEngine();
    const r = (await relay.request({ commands: [SET], whole: true, settle: true })) as { settled: boolean; ran: unknown[] };
    expect(r.settled).toBe(true);
    expect(r.ran).toEqual([{ system: 'ew:levy.call_up', commands: 2 }]);
    const call = asked.find((a) => a.path === '/api/settle');
    expect(call?.body).toEqual({ commands: [SET], whole: true });
    expect(asked.some((a) => a.path === '/api/request')).toBe(false);
    expect((await relay.undo()).undone).toBe(true);
    expect(asked.find((a) => a.path === '/api/undo')?.body).toEqual({ since: 40, systems: [] });
  });

  it('settles what waits with an empty body, leaving the undo of the last request alone', async () => {
    const { asked, relay } = fakeEngine();
    expect(((await relay.request({ commands: [], whole: false, settle: true })) as { settled: boolean }).settled).toBe(true);
    expect(asked.find((a) => a.path === '/api/settle')?.body).toBeUndefined();
    expect(await relay.undo()).toEqual({ undone: false });
  });

  it('on an engine before settling, files the act as a plain request and says it did not settle', async () => {
    const { asked, relay } = fakeEngine(false);
    const r = (await relay.request({ commands: [SET], whole: true, settle: true })) as { settled: boolean; queued?: boolean };
    expect(r).toMatchObject({ settled: false, queued: true });
    expect(asked.find((a) => a.path === '/api/request')?.body).toEqual({ commands: [SET], whole: true });
    expect(await relay.request({ commands: [], whole: false, settle: true })).toEqual({ settled: false });
  });

  it('goes over the engine socket to the server that holds the engine', async () => {
    const { asked, relay } = fakeEngine();
    const [app, server] = pairedTransports();
    serveEngine(server, relay, {});
    const engine = socketEngine(app);
    expect(((await engine.request({ commands: [], whole: false, settle: true })) as { settled: boolean }).settled).toBe(true);
    expect(asked.filter((a) => a.path === '/api/settle')).toHaveLength(1);
  });

  async function open(relay: EngineRelay) {
    const [hostSide, pageSide] = pairedTransports();
    const manifest = Manifest.parse({ name: 'np', kind: 'pack', version: '2.65.0', owner: '@ironwrit', engine: '^2', asks: { surface: 'full', grants: [{ action: 'read', kind: '*' }, { action: 'write', kind: 'ew:level' }] } });
    new HostBridge(hostSide, { manifest, contract: { tunnels: [], keeps: [] } as never, engine: relay, handlers: {} as HostHandlers, reality: { name: 'Salt Harbor', version: '2.0.0' }, display, frame });
    const conn = await connectHost(pageSide);
    await new Promise((r) => setTimeout(r, 5));
    return conn;
  }

  it('a page settles through its host and reads the report', async () => {
    const { relay } = fakeEngine();
    const conn = await open(relay);
    expect(conn.hello.folder.contract).toBe('1.17.0');
    const r = (await conn.request({ commands: [], whole: false, settle: true })) as { settled: boolean; applied: number };
    expect(r.settled).toBe(true);
  });

  it('a page on a host before 1.17 is told why and sends nothing', async () => {
    const [hostSide, pageSide] = pairedTransports();
    const sent: unknown[] = [];
    const watched: Transport = { ...pageSide, send: (m) => (sent.push(m), pageSide.send(m)) };
    const hello: Hello = { ew: 2, type: 'hello', reality: { name: 'Salt Harbor', version: '2.0.0' }, folder: { name: 'np', version: '2.64.0', kind: 'pack', contract: '1.15.0' }, display, frame, grants: [], tunnels: [], players: 1 };
    const conn = connectHost(watched);
    hostSide.send(hello);
    await expect((await conn).request({ commands: [], whole: false, settle: true })).rejects.toThrow(/cannot settle/);
    expect(sent.some((m) => (m as { type?: string }).type === 'engine.request')).toBe(false);
  });
});
