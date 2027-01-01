/**
 * Contract 1.0 against a running Emergence Engine 2 (stage B of the build plan): the owner's host
 * makes a requester for a folder with exactly its grants; the folder's page reads and requests
 * through the bridge within them, is refused beyond them, and is refused at once when revoked.
 *
 * Runs when the engine's server is built beside this repository
 * (`../emergence-engine-rs/target/debug/emergence-server`, or `EE_SERVER`); skipped otherwise.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectHost, EngineRelay, HostBridge, Manifest, pairedTransports, RequesterAdmin, requestersFor, serveEngine, socketEngine, type HostConnection } from '../src/index.js';

const SERVER = process.env.EE_SERVER ?? resolve(__dirname, '../../emergence-engine-rs/target/debug/emergence-server');
const REALITY = resolve(__dirname, '../../emergence-engine-rs/realities/salt-harbor');
const run = existsSync(SERVER) && existsSync(REALITY);

const owner = randomBytes(16).toString('hex');
const port = 7400 + Math.floor(Math.random() * 400);
const url = `http://127.0.0.1:${port}`;
let child: ChildProcess;

async function up(): Promise<void> {
  for (let i = 0; i < 100; i++) {
    try {
      const r = await fetch(`${url}/api/describe`);
      if (r.ok) return;
    } catch {
      /* not yet */
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('the engine did not start');
}

const display = { theme: 'dark', textSize: 'default', contrast: 'default', motion: 'full', language: 'en' } as const;
const frame = { agent: { width: 160, height: 40 }, menu: { width: 48, height: 40 } };

const page = Manifest.parse({
  name: 'harbour-ledger',
  kind: 'module',
  version: '1.0.0',
  owner: '@emergentworlds',
  engine: '^2',
  uses: { 'narrative-protagonist': '^2' },
  asks: {
    surface: 'panel',
    grants: [
      { action: 'read', kind: '*' },
      { action: 'write', kind: 'ew:metadata', field: 'description' },
    ],
  },
});

describe.skipIf(!run)('contract 1.0 on a running engine 2', () => {
  const admin = new RequesterAdmin({ url, token: owner });
  let id = 0;
  let conn: HostConnection;
  let bridge: HostBridge;
  let relay: EngineRelay;

  beforeAll(async () => {
    child = spawn(SERVER, [], { env: { ...process.env, PORT: String(port), EE_OWNER_TOKEN: owner, EE_REALITY: REALITY, EE_SPEED: '20' }, stdio: 'ignore' });
    await up();
    const [ask] = requestersFor(page);
    const made = await admin.add(ask!);
    id = made.id;
    relay = new EngineRelay({ url, token: made.token });
    const [hostSide, pageSide] = pairedTransports();
    bridge = new HostBridge(hostSide, { manifest: page, engine: relay, reality: { name: 'Salt Harbor', version: '2.0.0' }, display, frame });
    conn = await connectHost(pageSide);
  }, 30_000);

  afterAll(() => {
    bridge?.close();
    relay?.close();
    child?.kill();
  });

  it('says hello with the grants the folder holds', () => {
    expect(conn.hello.folder.name).toBe('harbour-ledger');
    expect(conn.hello.grants.map((g) => `${g.action} ${g.kind}`)).toEqual(['read *', 'write ew:metadata']);
  });

  it('reads the Reality through the folder requester', async () => {
    const r = await conn.query('ew:metadata(E, name: N)');
    expect(r.columns).toContain('N');
    expect(r.rows.length).toBeGreaterThan(5);
  });

  it('requests a change within its grant, and is refused beyond it', async () => {
    const r = await conn.query('ew:metadata(E, name: N)');
    const e = Number((r.rows[0]![r.columns.indexOf('E')] as { v: number }).v);
    await expect(conn.request({ commands: [{ op: 'set', entity: e, kind: 'ew:metadata', field: 'description', value: { t: 'text', v: 'A ledger note.' } }], whole: false })).resolves.toBeTruthy();
    await expect(conn.request({ commands: [{ op: 'set', entity: e, kind: 'ew:metadata', field: 'name', value: { t: 'text', v: 'Renamed' } }], whole: false })).rejects.toMatchObject({ code: 'engine_refused' });
  });

  it('subscribes and receives rows', async () => {
    const got = await new Promise<number>((done) => {
      void conn.subscribe('ew:metadata(E, name: N)', (rows) => done(rows.added.length));
    });
    expect(got).toBeGreaterThan(5);
  });

  it('reaches the engine through a server over a socket, as the App does for a Reality in the cloud', async () => {
    // The server holds the folder's requester; the App holds only the socket.
    const [appSide, serverSide] = pairedTransports();
    const stop = serveEngine(serverSide, relay);
    const engine = socketEngine(appSide);
    const [hostSide, pageSide] = pairedTransports();
    const b = new HostBridge(hostSide, { manifest: page, engine, reality: { name: 'Salt Harbor', version: '2.0.0' }, display, frame });
    const c = await connectHost(pageSide);
    expect((await c.query('ew:metadata(E, name: N)')).rows.length).toBeGreaterThan(5);
    await expect(c.request({ commands: [{ op: 'despawn', entity: 1 }], whole: false })).rejects.toMatchObject({ code: 'engine_refused' });
    const got = await new Promise<number>((done) => void c.subscribe('ew:metadata(E, name: N)', (r) => done(r.added.length)));
    expect(got).toBeGreaterThan(5);
    b.close();
    stop();
  });

  it('carries the engine’s own API for the terminal agent’s connection only', async () => {
    const raw = async (c: { method: string; path: string; body?: string }) => {
      const r = await fetch(`${url}${c.path}`, { method: c.method, headers: { authorization: `Bearer ${owner}`, ...(c.body ? { 'content-type': 'application/json' } : {}) }, ...(c.body ? { body: c.body } : {}) });
      return { status: r.status, body: await r.text() };
    };
    const [appSide, serverSide] = pairedTransports();
    const stop = serveEngine(serverSide, relay, { raw });
    const agent = socketEngine(appSide);
    const described = await agent.raw({ method: 'GET', path: '/api/describe' });
    expect(described.status).toBe(200);
    expect(JSON.parse(described.body)).toHaveProperty('kinds');
    await expect(agent.raw({ method: 'GET', path: '/api/../etc' })).rejects.toThrow('malformed');
    stop();
    // A call as one of the folder's tunnels reaches the server's answerer with the tunnel's name (1.5).
    const [tunnelApp, tunnelServer] = pairedTransports();
    const seen: (string | undefined)[] = [];
    const stopTunnel = serveEngine(tunnelServer, relay, { raw: async (c) => (seen.push(c.as), raw(c)) });
    expect((await socketEngine(tunnelApp).raw({ method: 'GET', path: '/api/describe', as: 'narrator' })).status).toBe(200);
    await expect(socketEngine(tunnelApp).raw({ method: 'GET', path: '/api/describe', as: '../agent' })).rejects.toThrow('malformed');
    expect(seen).toEqual(['narrator']);
    stopTunnel();
    const [pageApp, pageServer] = pairedTransports();
    const stopPage = serveEngine(pageServer, relay);
    await expect(socketEngine(pageApp).raw({ method: 'GET', path: '/api/describe' })).rejects.toThrow('does not reach');
    stopPage();
  });

  it('saves on request for the host’s connection only', async () => {
    const [appSide, serverSide] = pairedTransports();
    const stop = serveEngine(serverSide, relay, { save: async (reason) => ({ version: `v-${reason}` }) });
    expect(await socketEngine(appSide).save('build level 1')).toEqual({ version: 'v-build level 1' });
    stop();
    const [pageApp, pageServer] = pairedTransports();
    const stopPage = serveEngine(pageServer, relay);
    await expect(socketEngine(pageApp).save('x')).rejects.toThrow('does not save');
    stopPage();
  });

  it('writes a file into the running Reality for the host’s connection only, never its state or manifest (1.6)', async () => {
    const [appSide, serverSide] = pairedTransports();
    const written: [string, string][] = [];
    const stop = serveEngine(serverSide, relay, { write: async (path, data) => void written.push([path, new TextDecoder().decode(data)]) });
    const host = socketEngine(appSide);
    await host.write!('audio/harbour.txt', new TextEncoder().encode('waves'));
    expect(written).toEqual([['audio/harbour.txt', 'waves']]);
    await expect(host.write!('state/reality.json', new Uint8Array(1))).rejects.toThrow();
    await expect(host.write!('manifest.json', new Uint8Array(1))).rejects.toThrow();
    await expect(host.write!('../outside', new Uint8Array(1))).rejects.toThrow();
    stop();
    const [pageApp, pageServer] = pairedTransports();
    const stopPage = serveEngine(pageServer, relay);
    await expect(socketEngine(pageApp).write!('audio/x.ogg', new Uint8Array(1))).rejects.toThrow('does not write');
    stopPage();
  });

  it('takes a change of what the Reality uses for the host\'s connection only, and a call in a module\'s own name (1.32)', async () => {
    const [appSide, serverSide] = pairedTransports(), got: unknown[] = [];
    const stop = serveEngine(serverSide, relay, { readLabel: async () => '{"uses":{"a":"^1"}}', label: async (text) => void got.push(JSON.parse(text)), raw: async (c) => { got.push(c.module ?? c.as ?? null); return { status: 200, body: '{}' }; } });
    const host = socketEngine(appSide);
    expect(await host.readLabel!()).toBe('{"uses":{"a":"^1"}}');
    await host.label!('{"uses":{}}');
    await host.raw({ method: 'POST', path: '/api/query', body: '{}', module: 'icons' });
    expect(got).toEqual([{ uses: {} }, 'icons']);
    stop();
    const [pageApp, pageServer] = pairedTransports(), stopPage = serveEngine(pageServer, relay);
    await expect(socketEngine(pageApp).label!('{"uses":{}}')).rejects.toThrow('does not change what the Reality uses');
    stopPage();
  });

  it('lists the requester without its token, and revokes it at once', async () => {
    const listed = (await admin.list()).find((r) => r.id === id);
    expect(listed?.name).toBe('harbour-ledger');
    expect(JSON.stringify(listed)).not.toContain('token');
    await admin.revoke(id);
    await expect(conn.query('ew:metadata(E, name: N)')).rejects.toBeTruthy();
  });

  it('refuses requester management to anyone but the owner', async () => {
    await expect(new RequesterAdmin({ url, token: 'not-a-token' }).list()).rejects.toMatchObject({ status: 403 });
  });
});
