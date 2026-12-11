/**
 * The 1.0 bridge between a page and its host: the hello, what the host refuses because the
 * manifest or contract never asked for it, tunnels that stream, kept files, and the frame.
 */
import { describe, expect, it } from 'vitest';
import { connectHost, EngineRelay, FolderContract, HostBridge, Manifest, pairedTransports, type HostHandlers } from '../src/index.js';

const display = { theme: 'light', textSize: 'default', contrast: 'default', motion: 'reduced', language: 'en' } as const;
const frame = { agent: { width: 160, height: 40 }, menu: { width: 48, height: 40 } };

/** A relay that answers from memory, as the engine would for a folder holding read grants. */
class FakeRelay extends EngineRelay {
  calls: string[] = [];
  constructor() {
    super({ url: 'http://engine.invalid', token: 'x' });
  }
  override query(q: string) {
    this.calls.push(`query ${q}`);
    return Promise.resolve({ columns: ['E'], rows: [[{ t: 'entity', v: 4 }]] });
  }
  override request(r: Parameters<EngineRelay['request']>[0]) {
    this.calls.push(`request ${r.commands.length}`);
    return Promise.resolve({ queued: true });
  }
}

async function open(manifest: unknown, contract?: unknown, handlers?: HostHandlers) {
  const [hostSide, pageSide] = pairedTransports();
  const relay = new FakeRelay();
  const bridge = new HostBridge(hostSide, {
    manifest: Manifest.parse(manifest),
    contract: contract ? FolderContract.parse(contract) : undefined,
    engine: relay,
    handlers,
    reality: { name: 'Kestrel Yards', version: '1.0.0' },
    display,
    frame,
  });
  return { bridge, relay, conn: await connectHost(pageSide) };
}

const reader = { name: 'yard-board', kind: 'pack', version: '1.0.0', owner: '@ironwrit', engine: '^2', asks: { surface: 'full', grants: [{ action: 'read', kind: '*' }] } };

describe('the 1.0 bridge', () => {
  it('says hello with the Reality, the folder, the display and the frame', async () => {
    const { conn } = await open(reader);
    expect(conn.hello.reality.name).toBe('Kestrel Yards');
    expect(conn.hello.frame.agent.width).toBe(160);
    expect(conn.hello.display.motion).toBe('reduced');
  });

  it('reads through the relay, and refuses a change the manifest never asked for', async () => {
    const { conn, relay } = await open(reader);
    expect((await conn.query('ew:metadata(E)')).rows).toHaveLength(1);
    await expect(conn.request({ commands: [{ op: 'despawn', entity: 4 }], whole: false })).rejects.toMatchObject({ code: 'not_asked' });
    expect(relay.calls).toEqual(['query ew:metadata(E)']);
  });

  it('refuses every engine message to a folder with no grants', async () => {
    const { conn } = await open({ ...reader, asks: { surface: 'full' } });
    await expect(conn.query('ew:metadata(E)')).rejects.toMatchObject({ code: 'not_asked' });
  });

  it('streams a tunnel’s reply to the page, and refuses a tunnel not named or not taking messages', async () => {
    const manifest = { ...reader, asks: { ...reader.asks, models: { tunnels: ['narrator', 'chronicler'] } } };
    const contract = {
      tunnels: [
        { name: 'narrator', description: 'Narrates the scene.', acts_on: { messages: true } },
        { name: 'chronicler', description: 'Writes down what happened.', acts_on: { events: ['ew:occurrence'] } },
        { name: 'whisperer', description: 'Not named in the manifest.', acts_on: { messages: true } },
      ],
    };
    const handlers: HostHandlers = {
      tunnelSend: async (_t, text, output) => {
        output(`You said: ${text}.`, false);
        output(' The harbour is quiet.', true);
      },
    };
    const { conn } = await open(manifest, contract, handlers);
    expect(conn.hello.tunnels).toEqual(['narrator']);
    const parts: string[] = [];
    await new Promise<void>((done) => void conn.tell('narrator', 'look around', (t, d) => (parts.push(t), d && done())));
    expect(parts.join('')).toBe('You said: look around. The harbour is quiet.');
    await expect(conn.tell('chronicler', 'hello', () => {})).rejects.toMatchObject({ code: 'not_asked' });
    await expect(conn.tell('whisperer', 'hello', () => {})).rejects.toMatchObject({ code: 'not_asked' });
  });

  it('reaches a tunnel of the Reality\'s own that its handlers report, added while the page is open (1.8)', async () => {
    const manifest = { ...reader, asks: { ...reader.asks, models: { tunnels: ['narrator'] } } };
    const contract = { tunnels: [{ name: 'narrator', description: 'Narrates the scene.', acts_on: { messages: true } }] };
    const own: string[] = [];
    const told: string[] = [];
    const handlers: HostHandlers = { ownTunnels: () => own, tunnelSend: async (t, _text, output) => (told.push(t), output('Noted.', true)) };
    const { conn } = await open(manifest, contract, handlers);
    await expect(conn.tell('chronicler', 'what happened?', () => {})).rejects.toMatchObject({ code: 'not_asked' });
    own.push('chronicler');
    await new Promise<void>((done) => void conn.tell('chronicler', 'what happened?', (_t, d) => d && done()));
    expect(told).toEqual(['chronicler']);
  });

  it('keeps files only under the prefixes the contract keeps', async () => {
    const store = new Map<string, string>();
    const handlers: HostHandlers = { fileWrite: async (p, d) => void store.set(p, d), fileRead: async (p) => store.get(p) ?? '' };
    const { conn } = await open(reader, { keeps: [{ prefix: 'yard/', description: 'The board’s notes.' }] }, handlers);
    await conn.writeFile('yard/notes.json', 'e30=');
    expect(await conn.readFile('yard/notes.json')).toBe('e30=');
    await expect(conn.writeFile('other/x.json', 'e30=')).rejects.toMatchObject({ code: 'not_kept' });
  });

  it('refuses image jobs not named, and surfaces to a folder that draws nothing', async () => {
    const { conn } = await open({ ...reader, asks: { surface: 'none', grants: [], models: { image_jobs: ['portrait'] } } }, undefined, { image: async () => ({ data: '', mime: 'image/png' }), open: async () => {} });
    await expect(conn.image('landscape', 'a quay at dusk', 512, 512)).rejects.toMatchObject({ code: 'not_asked' });
    await expect(conn.image('portrait', 'a harbourmaster', 512, 512)).resolves.toMatchObject({ mime: 'image/png' });
    await expect(conn.open('agent')).rejects.toMatchObject({ code: 'not_asked' });
  });

  it('tells the page when the frame changes and when to quit', async () => {
    const { conn, bridge } = await open(reader);
    const seen = await new Promise<number>((done) => {
      conn.onFrame((f) => done(f.agent.width));
      bridge.frame({ agent: { width: 200, height: 40 }, menu: { width: 48, height: 40 } });
    });
    expect(seen).toBe(200);
    const quit = new Promise<void>((done) => conn.onQuit(done));
    bridge.quit();
    await quit;
  });

  it('refuses a malformed message with what was wrong', async () => {
    const [hostSide, pageSide] = pairedTransports();
    new HostBridge(hostSide, { manifest: Manifest.parse(reader), engine: new FakeRelay(), reality: { name: 'K', version: '1.0.0' }, display, frame });
    const reply = await new Promise<Record<string, unknown>>((done) => {
      pageSide.onMessage((m) => {
        if ((m as { type: string }).type === 'reply') done(m as Record<string, unknown>);
      });
      pageSide.send({ ew: 2, id: 9, type: 'engine.query', query: '' });
    });
    expect(reply).toMatchObject({ reply_to: 9, ok: false, code: 'malformed' });
  });
});
