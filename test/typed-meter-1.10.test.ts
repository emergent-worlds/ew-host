/**
 * 1.10: a page marks the line the person typed in a message to a tunnel, so the host checks it as the person's own words
 * before any tunnel receives it, and reports counts of play for the meter; the hello reports the contract version the
 * host serves the folder on (command-center #797). A page built on 1.9 is unaffected: everything a 1.10 host sends it
 * still parses as 1.9's vocabulary, and every message it may send is still taken. A 1.10 page on a 1.9 host sends
 * neither.
 */
import { describe, expect, it } from 'vitest';
import { connectHost, EngineRelay, FolderMessage, HOST_CONTRACT, HostBridge, hostSpeaks, Manifest, pairedTransports, type Hello, type HostHandlers, type Transport } from '../src/index.js';
import { FOLDER_TYPES_19, HostMessage19 } from './fixtures/host-message-1.9.js';

const display = { theme: 'light', textSize: 'default', contrast: 'default', motion: 'full', language: 'en' } as const;
const frame = { agent: { width: 160, height: 40 }, menu: { width: 48, height: 40 } };
const manifest = { name: 'narrative-protagonist', kind: 'pack', version: '2.16.0', owner: '@ironwrit', engine: '^2', asks: { surface: 'full', grants: [{ action: 'read', kind: '*' }], models: { tunnels: ['narrator'] } } };
const contract = { tunnels: [{ name: 'narrator', description: 'Narrates the scene.', acts_on: { messages: true } }], keeps: [{ prefix: 'page/', description: 'The Reality’s page files.' }] };

class FakeRelay extends EngineRelay {
  constructor() {
    super({ url: 'http://engine.invalid', token: 'x' });
  }
  override query() {
    return Promise.resolve({ columns: ['N'], rows: [[{ t: 'text', v: 'Salt Harbor' }]] });
  }
}

/** A page's side of a pair, recording every message each side sends. */
function watched(t: Transport, seen: unknown[], sent: unknown[] = []): Transport {
  return { ...t, send: (m) => (sent.push(m), t.send(m)), onMessage: (l) => t.onMessage((m) => (seen.push(m), l(m))) };
}

async function open(handlers: HostHandlers, seen: unknown[] = [], sent: unknown[] = []) {
  const [hostSide, pageSide] = pairedTransports();
  const bridge = new HostBridge(hostSide, { manifest: Manifest.parse(manifest), contract: contract as never, engine: new FakeRelay(), handlers, reality: { name: 'Salt Harbor', version: '2.0.0' }, display, frame });
  return { bridge, conn: await connectHost(watched(pageSide, seen, sent)) };
}

/** A host before 1.10: it says hello with no contract version, and takes only what 1.9 took. */
async function openOn19(sent: unknown[]) {
  const [hostSide, pageSide] = pairedTransports();
  hostSide.onMessage((m) => {
    const parsed = m as { type?: string; id?: number; typed?: unknown };
    if (parsed.type === 'tunnel.send' && typeof parsed.id === 'number') {
      hostSide.send({ ew: 2, type: 'tunnel.output', tunnel: 'narrator', text: 'The quay is quiet.', done: true });
      hostSide.send({ ew: 2, type: 'reply', reply_to: parsed.id, ok: true, result: { sent: true } });
    }
  });
  const hello: Hello = { ew: 2, type: 'hello', reality: { name: 'Salt Harbor', version: '2.0.0' }, folder: { name: 'narrative-protagonist', version: '2.16.0', kind: 'pack' }, display, frame, grants: [], tunnels: ['narrator'], players: 1 };
  const conn = connectHost(watched(pageSide, [], sent));
  hostSide.send(hello);
  return conn;
}

describe('1.10: the line the person typed, and the meter', () => {
  it('reports the contract version the host serves the folder on', async () => {
    const { conn } = await open({});
    expect(conn.hello.folder.contract).toBe(HOST_CONTRACT);
    expect(hostSpeaks(conn.hello, '1.10')).toBe(true);
    expect(hostSpeaks(conn.hello, '1.11')).toBe(false);
    expect(hostSpeaks(conn.hello, '1.9')).toBe(true);
    expect(hostSpeaks({ folder: { name: 'x', version: '1', kind: 'pack' } }, '1.10')).toBe(false);
  });

  it('hands the host the typed line with the message, and nothing for a page’s own note', async () => {
    const got: { text: string; typed: string | undefined; args: number }[] = [];
    const { conn } = await open({ tunnelSend: async (_t, text, output, ...rest) => (got.push({ text, typed: rest[0], args: 3 + rest.length }), output('The quay is quiet.', true)) });
    await new Promise<void>((done) => void conn.tell('narrator', '[The player plays Wenna Varre at the Quay.]\nI look around.', (_t, d) => d && done(), 'I look around.'));
    await new Promise<void>((done) => void conn.tell('narrator', '[Round 3 of the battle was fought.]', (_t, d) => d && done()));
    expect(got).toEqual([
      { text: '[The player plays Wenna Varre at the Quay.]\nI look around.', typed: 'I look around.', args: 4 },
      { text: '[Round 3 of the battle was fought.]', typed: undefined, args: 3 },
    ]);
  });

  it('refuses a typed line that is not in the message, before any tunnel receives it', async () => {
    let reached = false;
    const { conn } = await open({ tunnelSend: async () => void (reached = true) });
    await expect(conn.tell('narrator', 'I look around.', () => undefined, 'I draw my knife.')).rejects.toMatchObject({ code: 'malformed' });
    expect(reached).toBe(false);
  });

  it('gives the host the page’s counts, and ignores them where the host keeps no meter', async () => {
    const counted: Record<string, number>[] = [];
    const { conn } = await open({ meter: (c) => void counted.push(c) });
    conn.meter({ turns: 1 });
    conn.meter({ day: 21, starts: 1 });
    await new Promise((r) => setTimeout(r, 10));
    expect(counted).toEqual([{ turns: 1 }, { day: 21, starts: 1 }]);
    const { conn: bare } = await open({});
    expect(() => bare.meter({ turns: 1 })).not.toThrow();
    // A count that is not a whole number, or a name the meter does not take, is not a meter message.
    expect(FolderMessage.safeParse({ ew: 2, type: 'meter', counts: { turns: 1.5 } }).success).toBe(false);
    expect(FolderMessage.safeParse({ ew: 2, type: 'meter', counts: { 'Turns!': 1 } }).success).toBe(false);
  });

  it('sends a host before 1.10 neither the typed line nor the meter', async () => {
    const sent: unknown[] = [];
    const conn = await openOn19(sent);
    expect(hostSpeaks(conn.hello, '1.10')).toBe(false);
    await new Promise<void>((done) => void conn.tell('narrator', 'I look around.', (_t, d) => d && done(), 'I look around.'));
    conn.meter({ turns: 1 });
    const send = sent.find((m) => (m as { type?: string }).type === 'tunnel.send') as Record<string, unknown>;
    expect(send).toMatchObject({ tunnel: 'narrator', text: 'I look around.' });
    expect('typed' in send).toBe(false);
    expect(sent.some((m) => (m as { type?: string }).type === 'meter')).toBe(false);
  });

  it('leaves a page on 1.9 unaffected: what the host sends it parses as 1.9, and what it sends is taken', async () => {
    const seen: unknown[] = [];
    const tunnelArgs: number[] = [];
    const { conn, bridge } = await open(
      {
        save: async () => ({ version: 'v-2' }),
        tunnelSend: async (_t, text, output, ...rest) => (tunnelArgs.push(3 + rest.length), output(`You said: ${text}.`, true)),
        meter: () => undefined,
      },
      seen,
    );
    // What a page on 1.9 does: reads, talks to a tunnel without a typed line, names a save.
    expect((await conn.query('ew:metadata(E, name: N)')).rows).toHaveLength(1);
    await new Promise<void>((done) => void conn.tell('narrator', 'look around', (_t, d) => d && done()));
    expect(await conn.save('the Quay, day 21')).toEqual({ version: 'v-2' });
    bridge.display({ ...display, theme: 'dark' });
    bridge.quit();
    await new Promise((r) => setTimeout(r, 10));
    expect(tunnelArgs).toEqual([3]);
    expect(seen.length).toBeGreaterThan(4);
    for (const m of seen) expect(HostMessage19.safeParse(m).success, JSON.stringify(m)).toBe(true);
    // A 1.9 page's hello keeps only what 1.9 knew: the contract version is dropped from `folder`, not refused.
    const hello = HostMessage19.parse(seen.find((m) => (m as { type?: string }).type === 'hello'));
    expect(hello.type === 'hello' && hello.folder).toEqual({ name: 'narrative-protagonist', version: '2.16.0', kind: 'pack' });
    // Every message type 1.9 knew is still one 1.10 takes.
    const types = new Set(FolderMessage.options.map((o) => o.shape.type.value));
    for (const t of FOLDER_TYPES_19) expect(types.has(t)).toBe(true);
  });
});
