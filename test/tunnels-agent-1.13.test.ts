/**
 * 1.13: tunnels watched at work, and the terminal agent reached from play (command-center #688, stages L and N). A tunnel's
 * reply carries its turn on its last part (the model, the units, each change applied or refused); a page asks which model
 * each of its tunnels runs on; the terminal opens with a text to begin with; a line in system mode or a change asked for in
 * play reaches the terminal agent, whose reply streams to the page; and the person's answer to its decision goes back to it.
 * A page built on 1.12 is unaffected: a 1.13 host sends it nothing outside 1.12's vocabulary, and a 1.13 page on a 1.12 host
 * sends none of the new messages.
 */
import { describe, expect, it } from 'vitest';
import { connectHost, EngineRelay, FolderMessage, HOST_CONTRACT, HostBridge, Manifest, pairedTransports, type Hello, type HostHandlers, type Transport, type TunnelTurn } from '../src/index.js';
import { FOLDER_TYPES_112, HostMessage112 } from './fixtures/host-message-1.12.js';

const display = { theme: 'light', textSize: 'default', contrast: 'default', motion: 'full', language: 'en' } as const;
const frame = { agent: { width: 160, height: 40 }, menu: { width: 48, height: 40 } };
const manifest = { name: 'narrative-protagonist', kind: 'pack', version: '2.25.0', owner: '@ironwrit', engine: '^2', asks: { surface: 'full', grants: [{ action: 'read', kind: '*' }], models: { tunnels: ['narrator', 'emergence'] }, agent: 'terminal' } };
const contract = { tunnels: [{ name: 'narrator', description: 'Narrates the scene.', acts_on: { messages: true } }, { name: 'emergence', description: 'Prepares what the person finds.', acts_on: { messages: true } }, { name: 'archivist', description: 'Keeps the record.', acts_on: { messages: false } }], keeps: [] };

class FakeRelay extends EngineRelay {
  constructor() {
    super({ url: 'http://engine.invalid', token: 'x' });
  }
}

function watched(t: Transport, seen: unknown[], sent: unknown[] = []): Transport {
  return { ...t, send: (m) => (sent.push(m), t.send(m)), onMessage: (l) => t.onMessage((m) => (seen.push(m), l(m))) };
}

async function open(handlers: HostHandlers, o: { seen?: unknown[]; agent?: 'terminal' | 'none' } = {}) {
  const [hostSide, pageSide] = pairedTransports();
  const m = Manifest.parse({ ...manifest, asks: { ...manifest.asks, agent: o.agent ?? 'terminal' } });
  const bridge = new HostBridge(hostSide, { manifest: m, contract: contract as never, engine: new FakeRelay(), handlers, reality: { name: 'Salt Harbor', version: '2.0.0' }, display, frame });
  const conn = await connectHost(watched(pageSide, o.seen ?? []));
  await new Promise((r) => setTimeout(r, 5));
  return { bridge, conn };
}

/** A page on 1.12: its ready reports 1.12, and it parses what the host sends it as a 1.12 page does. */
async function oldPage(handlers: HostHandlers, seen: unknown[]) {
  const [hostSide, pageSide] = pairedTransports();
  const bridge = new HostBridge(hostSide, { manifest: Manifest.parse(manifest), contract: contract as never, engine: new FakeRelay(), handlers, reality: { name: 'Salt Harbor', version: '2.0.0' }, display, frame });
  let id = 1;
  const replies = new Map<number, (m: unknown) => void>();
  pageSide.onMessage((m) => {
    seen.push(m);
    const r = m as { type?: string; reply_to?: number };
    if (r.type === 'reply' && r.reply_to !== undefined) replies.get(r.reply_to)?.(m);
  });
  pageSide.send({ ew: 2, type: 'ready', contract: '1.12.0' });
  await new Promise((r) => setTimeout(r, 5));
  const ask = (m: Record<string, unknown>) => new Promise<unknown>((resolve) => {
    const n = id++;
    replies.set(n, resolve);
    pageSide.send({ ew: 2, id: n, ...m });
  });
  return { bridge, ask };
}

/** A host on 1.12: its hello reports 1.12, and it answers nothing new. */
async function openOn112(sent: unknown[]) {
  const [hostSide, pageSide] = pairedTransports();
  const hello: Hello = { ew: 2, type: 'hello', reality: { name: 'Salt Harbor', version: '2.0.0' }, folder: { name: 'narrative-protagonist', version: '2.24.0', kind: 'pack', contract: '1.12.0' }, display, frame, grants: [], tunnels: ['narrator'], players: 1 };
  const conn = connectHost(watched(pageSide, [], sent));
  hostSide.send(hello);
  hostSide.onMessage((m) => {
    const r = m as { id?: number; type?: string };
    if (r.type === 'app.open' && r.id !== undefined) hostSide.send({ ew: 2, type: 'reply', reply_to: r.id, ok: true, result: { opened: 'agent' } });
  });
  return conn;
}

const turn: TunnelTurn = {
  model: 'test.small',
  units: 1.5,
  changes: [
    { entity: 70, kind: 'ew:travel', field: '', applied: true, reason: '', rule: '' },
    { entity: 81, kind: 'ew:combatant', field: '', applied: false, reason: 'refused: This tunnel is not granted: insert ew:combatant.', rule: '' },
  ],
};

describe('1.13: tunnels watched at work, and the terminal agent from play', () => {
  it("carries a tunnel's turn on the last part of its reply", async () => {
    const { conn } = await open({ tunnelSend: async (_t, _text, output) => { output('You walk to the Chandlery.', false); output('You walk to the Chandlery.', true, turn); } });
    expect(conn.hello.folder.contract).toBe(HOST_CONTRACT);
    const parts: { text: string; done: boolean; turn?: TunnelTurn }[] = [];
    await conn.tell('narrator', 'I walk over to the Chandlery.', (text, done, t) => void parts.push({ text, done, ...(t ? { turn: t } : {}) }));
    await new Promise((r) => setTimeout(r, 5));
    expect(parts).toEqual([{ text: 'You walk to the Chandlery.', done: false }, { text: 'You walk to the Chandlery.', done: true, turn }]);
  });

  it('describes the tunnels the page may talk to, each with its job, model and route', async () => {
    const { conn } = await open({
      tunnelDescribe: async () => [
        { name: 'narrator', job: 'narrator', model: 'test.small', route: 'plan' },
        { name: 'emergence', job: 'agent', model: 'test.large', route: 'own_key' },
        { name: 'archivist', job: 'agent', model: null, route: null },
      ],
    });
    // A tunnel that takes no messages is not the page's to describe.
    expect(await conn.describeTunnels()).toEqual([
      { name: 'narrator', job: 'narrator', model: 'test.small', route: 'plan' },
      { name: 'emergence', job: 'agent', model: 'test.large', route: 'own_key' },
    ]);
    const { conn: bare } = await open({});
    await expect(bare.describeTunnels()).rejects.toMatchObject({ code: 'unavailable' });
  });

  it('opens the terminal with a text to begin with, and no other surface', async () => {
    const opened: unknown[] = [];
    const { conn } = await open({ open: async (m) => void opened.push(m) });
    await conn.open('agent', undefined, 'Change the narrator tunnel: ');
    await conn.open('menu', 'about', 'ignored');
    expect(opened).toEqual([{ ew: 2, id: expect.any(Number), type: 'app.open', surface: 'agent', text: 'Change the narrator tunnel: ' }, { ew: 2, id: expect.any(Number), type: 'app.open', surface: 'menu', item: 'about' }]);
    expect(FolderMessage.safeParse({ ew: 2, id: 1, type: 'app.open', surface: 'agent', text: '' }).success).toBe(false);
  });

  it("sends a line from play to the terminal agent and streams its reply, with the decision it asks", async () => {
    const lines: { text: string; mode: string }[] = [];
    const decision = { proposal: 'e2-c7', text: 'Establish a bank on the Quay.', kind: 'change', choices: ['do it', 'change the plan', 'never mind'] };
    const { conn } = await open({
      agentSend: async (text, mode, output) => {
        lines.push({ text, mode });
        output('I would add a bank', false);
        output('I would add a bank on the Quay.', true, decision);
        return { text: 'I would add a bank on the Quay.', decision };
      },
    });
    const parts: string[] = [];
    const got: unknown[] = [];
    const reply = await conn.agent('establish a bank on the Quay', 'change', (text, done, d) => void (parts.push(text), done && got.push(d)));
    expect(lines).toEqual([{ text: 'establish a bank on the Quay', mode: 'change' }]);
    expect(reply).toEqual({ text: 'I would add a bank on the Quay.', decision });
    expect(parts).toEqual(['I would add a bank', 'I would add a bank on the Quay.']);
    expect(got).toEqual([decision]);
    // A folder that asks for no terminal agent reaches none.
    const { conn: none } = await open({ agentSend: async () => ({ text: 'never' }) }, { agent: 'none' });
    await expect(none.agent('why is the salt price falling', 'system')).rejects.toMatchObject({ code: 'not_asked' });
  });

  it("takes the person's answer to a decision, with notes for a revision, and refuses what is not an answer", async () => {
    const answers: unknown[] = [];
    const { conn } = await open({ decisionAnswer: async (proposal, choice, note) => (answers.push({ proposal, choice, ...(note ? { note } : {}) }), { text: choice === 'never mind' ? 'Nothing changed.' : 'Planned again.' }) });
    expect(await conn.answer('e2-c7', 'change the plan', 'beside the customs house')).toEqual({ text: 'Planned again.' });
    expect(await conn.answer('e2-c8', 'never mind')).toEqual({ text: 'Nothing changed.' });
    expect(answers).toEqual([{ proposal: 'e2-c7', choice: 'change the plan', note: 'beside the customs house' }, { proposal: 'e2-c8', choice: 'never mind' }]);
    expect(FolderMessage.safeParse({ ew: 2, id: 1, type: 'decision.answer', proposal: 'e2-c7', choice: '' }).success).toBe(false);
    expect(FolderMessage.safeParse({ ew: 2, id: 1, type: 'decision.answer', proposal: 'card-11', choice: 'the Salt Market' }).success).toBe(true);
  });

  it('sends a page on 1.12 nothing outside its vocabulary: no turn, no stream from the agent', async () => {
    const seen: unknown[] = [];
    const { ask } = await oldPage({
      tunnelSend: async (_t, _text, output) => output('You walk to the Chandlery.', true, turn),
      agentSend: async (_text, _mode, output) => (output('It is the salt tax.', true), { text: 'It is the salt tax.' }),
    }, seen);
    await ask({ type: 'tunnel.send', tunnel: 'narrator', text: 'I walk over to the Chandlery.' });
    await ask({ type: 'agent.send', text: 'why is the salt price falling', mode: 'system' });
    await new Promise((r) => setTimeout(r, 5));
    expect(seen.some((m) => (m as { type?: string }).type === 'tunnel.output')).toBe(true);
    for (const m of seen) expect(HostMessage112.safeParse(m).success, JSON.stringify(m)).toBe(true);
    const types = new Set(FolderMessage.options.map((o) => o.shape.type.value));
    for (const t of FOLDER_TYPES_112) expect(types.has(t)).toBe(true);
  });

  it('sends a 1.12 host none of the new messages, and opens its terminal without the text', async () => {
    const sent: unknown[] = [];
    const conn = await openOn112(sent);
    await expect(conn.describeTunnels()).rejects.toThrow(/cannot describe its tunnels/);
    await expect(conn.agent('why is the salt price falling', 'system')).rejects.toThrow(/cannot take a line for the terminal agent/);
    await expect(conn.answer('e2-c7', 'do it')).rejects.toThrow(/cannot take an answer/);
    await conn.open('agent', undefined, 'Change the narrator tunnel: ');
    const types = sent.map((m) => (m as { type?: string }).type);
    expect(types.some((t) => ['tunnel.describe', 'agent.send', 'decision.answer'].includes(t ?? ''))).toBe(false);
    expect(sent.find((m) => (m as { type?: string }).type === 'app.open')).toEqual({ ew: 2, id: expect.any(Number), type: 'app.open', surface: 'agent' });
  });
});
