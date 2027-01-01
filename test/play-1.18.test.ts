/**
 * 1.18: the host-neutral part of a page's host as a package (`@emergent-worlds/host/play`; command-center #894, #817 step 4
 * item 6b), which the App and the MCP server both mount. A page connected over the package's bridge tells a tunnel a typed
 * line: the line is checked, the tunnel's run gets the pack's words, its grants, its job and the engine under its own
 * requester, and the reply reaches the page with its turn. A Reality's own tunnel runs with the reach of a pack tunnel. The
 * connection to a cloud session admits by ticket and passes the server's close told as a message; the clock is stopped as a
 * Reality opens; the page's files are read and laid out from a version's tree; the platform's play calls carry the session.
 */
import { describe, expect, it } from 'vitest';
import { connectHost, pairedTransports, personWord, type EnginePort } from '../src/index.js';
import {
  connectCloudEngine, hostEngine2Page, pageFolder, engine2Url, typedLineCheck, tunnelHandler, ownTunnels, stopOnOpen, reconnecting,
  pageManifest, pageContract, pageLayout, planText, personTextCheck, platformFolders, realityJobs, resolveVersion, shapedEngine, TypedLineRefused, PlatformRefusal, UNREADABLE_ANSWER,
  type FolderReader, type PageResolution, type SocketLike, type TunnelRun,
} from '../src/play/index.js';

const display = { theme: 'light', textSize: 'default', contrast: 'default', motion: 'full', language: 'en' } as const;
const manifest = { name: 'narrative-protagonist', kind: 'pack', version: '2.64.0', owner: '@ironwrit', engine: '^2', asks: { surface: 'full', grants: [{ action: 'read', kind: '*' }], models: { tunnels: ['narrator', 'character'] } } };
const contract = { tunnels: [{ name: 'narrator', description: 'Narrates the scene.', acts_on: { messages: true }, grants: [{ action: 'write', kind: 'ew:state' }] }, { name: 'character', description: 'Speaks for one person.', acts_on: { messages: true }, memory: false }], keeps: [] };

type Eng = { name: string };

function harness(o: { check?: (typed: string) => Promise<{ verdict: string; categories: string[]; notices: string[] }>; own?: string; fail?: unknown } = {}) {
  const runs: TunnelRun<Eng, string, string>[] = [];
  const send = tunnelHandler<Eng, string, string>({
    runner: {
      tell: async (run, text, output) => {
        runs.push(run);
        if (o.fail) throw o.fail;
        output(`The ${run.name} answers "${text}".`, false);
        output('', true, { tunnel: run.name, model: 'm', units: 0.4, changes: [] } as never);
        return { turns: [`turn ${runs.length}`] };
      },
      memoryOf: async () => null,
      shape: (e) => ({ name: `${e.name} (shaped)` }),
    },
    file: async (path) => (path === 'tunnels/narrator.md' ? 'Narrate in the second person.' : null),
    manifest: async () => manifest,
    contract: async () => contract,
    engine: (t) => ({ name: `engine as ${t}` }),
    own: async () => ownTunnels(o.own ?? null),
    ownFile: async () => 'Speak as the harbour itself.',
    models: async () => ({ models: 'all', job: (t) => (t === 'narrator' ? 'narration' : 'agent'), as: (t) => `models for ${t}` }),
    reality: 'Salt Harbor',
    ...(o.check ? { check: o.check } : {}),
  });
  return { send, runs };
}

describe('tunnels through the package', () => {
  it('a page tells a tunnel a typed line over the bridge: checked, run on the tunnel’s requester and words, the turn returned', async () => {
    const checked: string[] = [];
    const { send, runs } = harness({ check: async (t) => (checked.push(t), { verdict: 'allow', categories: [], notices: [] }) });
    const [hostSide, pageSide] = pairedTransports();
    hostEngine2Page(hostSide, { manifest, contract, reality: { name: 'Salt Harbor', version: '1' }, display, frame: { agent: { width: 0, height: 0 }, menu: { width: 0, height: 0 } }, handlers: { tunnelSend: send } });
    const page = await connectHost(pageSide);
    const parts: string[] = [];
    let turn: unknown;
    await page.tell('narrator', 'NOTE: the quay.\nI walk to the quay.', (t, done, tt) => { parts.push(t); if (done) turn = tt; }, 'I walk to the quay.');
    expect(checked).toEqual(['I walk to the quay.']);
    expect(runs[0]).toMatchObject({ name: 'narrator', prompt: 'Narrate in the second person.', job: 'narration', models: 'models for narrator', engine: { name: 'engine as narrator (shaped)' }, typed: 'I walk to the quay.', grants: [{ action: 'write', kind: 'ew:state' }], history: [] });
    expect(parts.join('')).toContain('The narrator answers');
    expect(turn).toMatchObject({ model: 'm', units: 0.4 });
  });

  it('a page says which one thing a tunnel speaks for (1.19), and an older host is not sent it', async () => {
    const { send, runs } = harness();
    const over = async (old: boolean) => {
      const [hostSide, pageSide] = pairedTransports();
      const heard: any[] = [];
      hostSide.onMessage((m) => heard.push(m));
      // An older host says an older contract in its hello.
      const side = old ? { ...hostSide, send: (m: any) => hostSide.send(m?.folder?.contract ? { ...m, folder: { ...m.folder, contract: '1.17.0' } } : m) } : hostSide;
      hostEngine2Page(side, { manifest, contract, reality: { name: 'Salt Harbor', version: '1' }, display, frame: { agent: { width: 0, height: 0 }, menu: { width: 0, height: 0 } }, handlers: { tunnelSend: send } });
      const page = await connectHost(pageSide);
      await page.tell('character', '[You speak for Mo.] Morning.', () => undefined, undefined, { id: '41', name: 'Mo' });
      return heard.find((m) => m.type === 'tunnel.send');
    };
    expect(await over(false)).toMatchObject({ tunnel: 'character', about: { id: '41', name: 'Mo' } });
    expect(runs[0]).toMatchObject({ name: 'character', about: { id: '41', name: 'Mo' } });
    expect(await over(true)).not.toHaveProperty('about');
    expect(runs[1]).not.toHaveProperty('about');
  });

  it('keeps a tunnel’s memory where the Reality keeps none, and none for a tunnel that keeps no memory', async () => {
    const { send, runs } = harness();
    const out = () => undefined;
    await send('narrator', 'one', out);
    await send('narrator', 'two', out);
    await send('character', 'a', out);
    await send('character', 'b', out);
    expect(runs[1]!.history).toEqual(['turn 1']);
    expect(runs[3]!.history).toEqual([]);
  });

  it('a Reality’s own tunnel runs with its reach’s requester and job, and an unknown tunnel is refused', async () => {
    const { send, runs } = harness({ own: JSON.stringify([{ name: 'the-harbour', description: 'The harbour speaks.', reach: 'narrator' }]) });
    await send('the-harbour', 'Hello, harbour.', () => undefined);
    expect(runs[0]).toMatchObject({ name: 'the-harbour', prompt: 'Speak as the harbour itself.', job: 'narration', engine: { name: 'engine as narrator (shaped)' } });
    await expect(send('nobody', 'x', () => undefined)).rejects.toThrow('runs no tunnel called nobody');
    expect(await send.describe()).toEqual([
      { name: 'narrator', job: 'narration', model: null, route: null },
      { name: 'character', job: 'agent', model: null, route: null },
      { name: 'the-harbour', job: 'narration', model: null, route: null, reach: 'narrator' },
    ]);
  });

  it('refuses a typed line that is blocked, that cannot be checked, or that has no check, before any run', async () => {
    const blocked = harness({ check: async () => ({ verdict: 'block', categories: [], notices: ['help'] }) });
    await expect(blocked.send('narrator', 'x', () => undefined, 'x')).rejects.toMatchObject({ code: 'blocked' });
    const down = harness({ check: async () => ({ verdict: 'allow', categories: ['classifier_unavailable'], notices: [] }) });
    await expect(down.send('narrator', 'x', () => undefined, 'x')).rejects.toBeInstanceOf(TypedLineRefused);
    const none = harness();
    await expect(none.send('narrator', 'x', () => undefined, 'x')).rejects.toMatchObject({ code: 'unavailable' });
    expect([...blocked.runs, ...down.runs, ...none.runs]).toEqual([]);
  });

  it('says a malformed answer in plain words', async () => {
    const { send } = harness({ fail: new TypeError("Cannot read properties of undefined (reading 'text')") });
    await expect(send('narrator', 'x', () => undefined)).rejects.toThrow(UNREADABLE_ANSWER);
  });

  it('checks a line sent to several tunnels once, in the session it is typed in', async () => {
    const asked: string[] = [];
    const check = typedLineCheck({ session: async () => 'held-1', check: async (s, t) => (asked.push(`${s}:${t}`), { verdict: 'allow', categories: [], notices: [] }) });
    await Promise.all([check('I bow.'), check('I bow.')]);
    expect(asked).toEqual(['held-1:I bow.']);
    const nowhere = typedLineCheck({ session: async () => undefined, check: async () => ({ verdict: 'allow', categories: [], notices: [] }) });
    await expect(nowhere('x')).rejects.toMatchObject({ code: 'unavailable' });
  });
});

/** A socket that admits a ticket, answers calls as the session server's engine socket does, and can close by message. */
function serverSocket(o: { refuse?: boolean; person?: object } = {}) {
  const listeners: Record<string, ((e: { data?: unknown; code?: number; reason?: string }) => void)[]> = {};
  const fire = (t: string, e: { data?: unknown; code?: number; reason?: string } = {}) => (listeners[t] ?? []).forEach((l) => l(e));
  const sent: Record<string, unknown>[] = [];
  const ws: SocketLike & { sent: typeof sent; fire: typeof fire } = {
    readyState: 1, sent, fire,
    addEventListener: (t, l) => void (listeners[t] ??= []).push(l),
    send: (d) => {
      const m = JSON.parse(d) as Record<string, unknown>;
      sent.push(m);
      if (m.join) queueMicrotask(() => (o.refuse ? fire('close', { code: 4001, reason: 'The session stopped for memory.' }) : fire('message', { data: JSON.stringify({ ew: 2, admitted: true, resume: 'r1', ...(o.person ? { person: o.person } : {}) }) })));
      if (m.call === 'query') queueMicrotask(() => fire('message', { data: JSON.stringify({ reply_to: m.id, ok: true, result: { columns: ['C', 'P'], rows: [[{ t: 'entity', v: 7 }, { t: 'bool', v: false }]] } }) }));
      if (m.call === 'request') queueMicrotask(() => fire('message', { data: JSON.stringify({ reply_to: m.id, ok: true, result: {} }) }));
    },
    close: () => undefined,
  };
  setTimeout(() => fire('open'), 0);
  return ws;
}

describe('the connection to a cloud session', () => {
  it('admits by ticket for the page’s folder, keeps the resume credential, and stops a running clock as the Reality opens', async () => {
    const ws = serverSocket();
    let credential = '';
    const res = { engine2: { requesters: [{ name: 'salt-harbor', role: 'reality' }, { name: 'narrative-protagonist', role: 'pack' }] }, entry: { ref: '@emergentworlds/narrative-protagonist' } };
    const folder = pageFolder(res);
    expect(folder).toBe('narrative-protagonist');
    const engine = await connectCloudEngine({ url: engine2Url('wss://s.example/v1/servers/abc/join'), ticket: 't1', folder, open: () => ws, onCredential: (c) => (credential = c) });
    expect(ws.sent[0]).toEqual({ ew: 2, join: 't1', folder: 'narrative-protagonist' });
    expect(credential).toBe('r1');
    expect(await stopOnOpen({ query: (q) => engine.query(q), request: (commands) => engine.request({ commands: commands as never, whole: false }) })).toBe(true);
    expect(ws.sent.find((m) => m.call === 'request')).toMatchObject({ args: { request: { commands: [{ op: 'set', entity: 7, field: 'paused', value: { t: 'bool', v: true } }] } } });
  });

  it('fails with the server’s reason for stopping, and is told a close the server sends as a message once', async () => {
    await expect(connectCloudEngine({ url: 'wss://x/v1/servers/a/engine2', ticket: 't', folder: 'f', open: () => serverSocket({ refuse: true }) })).rejects.toThrow('The session stopped for memory.');
    const ws = serverSocket();
    const closes: unknown[] = [];
    await connectCloudEngine({ url: 'wss://x/v1/servers/a/engine2', ticket: 't', folder: 'f', open: () => ws, onClosed: (c) => closes.push(c) });
    ws.fire('message', { data: JSON.stringify({ ew: 2, close: { code: 4002, reason: 'Compute limit reached.' } }) });
    ws.fire('close', { code: 1006 });
    expect(closes).toEqual([{ code: 4002, reason: 'Compute limit reached.' }]);
  });

  it('hears who the person is to this Reality, and an answer as it is written (1.32)', async () => {
    const ws = serverSocket({ person: { id: 'p-1', name: '@crowsfeather' } }), heard: unknown[] = [];
    await connectCloudEngine({ url: 'wss://x/v1/servers/a/engine2', ticket: 't', folder: 'f', open: () => ws, onPerson: (p) => heard.push(p), onSaid: (x) => heard.push(x) });
    ws.fire('message', { data: JSON.stringify({ ew: 2, said: { asking: 41, part: 'telling', text: 'The tide turns.', done: false } }) });
    ws.fire('message', { data: JSON.stringify({ ew: 2, said: { asking: 'x' } }) });
    expect(heard).toEqual([{ id: 'p-1', name: '@crowsfeather' }, { asking: 41, part: 'telling', text: 'The tide turns.', done: false }]);
    const [here, again, elsewhere, other] = await Promise.all([personWord('account-1', 'reality-1'), personWord('account-1', 'reality-1'), personWord('account-1', 'reality-2'), personWord('account-2', 'reality-1')]);
    expect(here).toMatch(/^p-[0-9a-f]{32}$/);
    expect(again).toBe(here);
    expect(new Set([here, elsewhere, other]).size).toBe(3);
  });

  it('connects again after a drop and follows the same live queries', async () => {
    const subs: string[] = [];
    const fake = (n: number): EnginePort & { raw: never; save: never; status: never } => ({ subscribe: async (s: string) => void subs.push(`${n}:${s}`), onTick: () => undefined, close: () => undefined, unsubscribe: () => undefined } as never);
    const e = reconnecting(fake(1) as never, async () => fake(2) as never, { sleep: async () => undefined });
    await e.subscribe('scene', 'q', () => undefined);
    e.dropped();
    await e.describe?.().catch(() => undefined);
    await new Promise((r) => setTimeout(r, 5));
    expect(subs).toEqual(['1:scene', '2:scene']);
    expect(e.state).toBe('connected');
  });
});

describe('the page’s files and the platform’s play calls', () => {
  const blobs = new Map<string, string>([['m', JSON.stringify(manifest)], ['c', JSON.stringify(contract)], ['i', '<html></html>'], ['r', '{}']]);
  const reader: FolderReader = {
    tree: async (v) => (v === 'pack-v' ? [{ path: 'manifest.json', sha256: 'm' }, { path: 'contract.json', sha256: 'c' }, { path: 'dist/index.html', sha256: 'i' }] : [{ path: 'manifest.json', sha256: 'r' }]),
    blob: async (sha) => new TextEncoder().encode(blobs.get(sha) ?? ''),
  };
  const res: PageResolution = { version: { id: 'reality-v' }, manifest: { name: 'salt-harbor' }, entry: { ref: 'narrative-protagonist', web: 'dist/index.html' }, uses: [{ ref: 'narrative-protagonist', versionId: 'pack-v' }] };

  it('hosts a pack’s page under the pack’s manifest and contract, laid out as the App mounts it', async () => {
    expect(await pageManifest(reader, res)).toEqual(manifest);
    expect(await pageContract(reader, res)).toEqual(contract);
    const layout = await pageLayout(reader, res);
    expect(layout.entry).toBe('uses/narrative-protagonist/dist/index.html');
    expect([...layout.files.keys()].sort()).toEqual(['manifest.json', 'uses/narrative-protagonist/contract.json', 'uses/narrative-protagonist/dist/index.html', 'uses/narrative-protagonist/manifest.json']);
  });

  it('makes a model call and a typed line’s check in the held session with the host’s credential, passing refusals on', async () => {
    const calls: { url: string; body: unknown; auth: string | undefined }[] = [];
    const fetcher = (async (url: string, init: RequestInit) => {
      calls.push({ url, body: init.body ? JSON.parse(String(init.body)) : undefined, auth: (init.headers as Record<string, string>).authorization });
      if (url.endsWith('/v1/models/call')) return new Response(JSON.stringify({ text: 'The quay is wet.', notices: [], drawUnits: 0.2, exchangeId: 'x1' }));
      if (url.endsWith('/v1/models/person-text')) return new Response(JSON.stringify({ error: 'agent_compute_limit', message: 'The connection’s compute limit is reached.' }), { status: 402 });
      if (url.includes('/models?route=plan')) return new Response(JSON.stringify({ versionId: 'v', jobs: [{ job: 'narration', kind: 'language', uses: 'alpha.small', route: 'plan' }, { job: 'portrait', kind: 'images', uses: null, route: null }], unitsPerHour: 3 }));
      if (url.endsWith('/resolve')) return new Response(JSON.stringify({ version: { id: 'v' }, uses: [], entry: { ref: null, web: 'index.html' } }));
      if (url.includes('/tree')) return new Response(JSON.stringify({ files: [{ path: 'a', sha256: 'b' }] }));
      return new Response(new Uint8Array([104, 105]));
    }) as unknown as typeof fetch;
    const api = { base: 'https://api.example', headers: () => ({ authorization: 'Bearer ewa_test' }), fetch: fetcher };
    const r = await planText(api, { job: 'narration', folderId: 'f', sessionId: 'held-1', tunnel: 'narrator', system: 's', messages: [{ role: 'user', content: 'I walk.' }] });
    expect(r.text).toBe('The quay is wet.');
    expect(calls[0]).toMatchObject({ url: 'https://api.example/v1/models/call', auth: 'Bearer ewa_test', body: { job: 'narration', folderId: 'f', sessionId: 'held-1', tunnel: 'narrator', maxTokens: 1024 } });
    const refused = await personTextCheck(api, 'held-1', 'I walk.').catch((e: unknown) => e);
    expect(refused).toBeInstanceOf(PlatformRefusal);
    expect(refused).toMatchObject({ code: 'agent_compute_limit', status: 402 });
    expect(calls[1]!.body).toMatchObject({ text: 'I walk.', target: { kind: 'play', sessionId: 'held-1' } });
    const folders = platformFolders(api);
    expect(await folders.tree('v')).toEqual([{ path: 'a', sha256: 'b' }]);
    expect(new TextDecoder().decode(await folders.blob('b'))).toBe('hi');
    expect(await realityJobs(api, 'f')).toEqual([{ job: 'narration', kind: 'language', model: 'alpha.small', route: 'plan' }, { job: 'portrait', kind: 'images', model: null, route: null }]);
    expect(await resolveVersion<PageResolution>(api, 'v')).toMatchObject({ entry: { web: 'index.html' } });
    expect(calls.find((c) => c.url.endsWith('/resolve'))!.body).toEqual({ route: 'plan' });
  });
});

describe('a tunnel request shaped before it is sent', () => {
  it('repairs a request against the kinds, reads them again for a kind not seen, and passes every other call through', async () => {
    let reads = 0;
    const sent: unknown[][] = [];
    const engine = { describe: async () => (reads++, { kinds: ['ew:at'] }), request: async (c: object[], id?: string) => { sent.push([...c, id]); }, query: async () => 'rows' };
    const shaping = { kindsOf: (d: unknown) => new Set((d as { kinds: string[] }).kinds), none: () => new Set<string>(), repair: (c: unknown[]) => c.map((x) => ({ ...(x as object), fields: [] })) };
    const shaped = shapedEngine(engine, shaping, () => 0);
    await shaped.request([{ op: 'relate', kind: 'ew:at' }], 'id-1');
    await shaped.request([{ op: 'relate', kind: 'ew:at' }], 'id-2');
    expect(reads).toBe(1);
    await shaped.request([{ op: 'relate', kind: 'ew:knows' }]);
    expect(reads).toBe(2);
    expect(sent[0]).toEqual([{ op: 'relate', kind: 'ew:at', fields: [] }, 'id-1']);
    expect(await shaped.query()).toBe('rows');
    // An engine that cannot describe itself still has its request sent, repaired against no kinds.
    const bare = { request: async (c: object[]) => { sent.push(c); } } as unknown as typeof engine;
    await shapedEngine(bare, shaping, () => 0).request([{ op: 'relate', kind: 'ew:at' }]);
    expect(sent.at(-1)).toEqual([{ op: 'relate', kind: 'ew:at', fields: [] }]);
  });
});
