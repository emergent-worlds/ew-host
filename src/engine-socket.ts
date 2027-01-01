/**
 * The engine messages over a socket, contract 1.0 (command-center #731). When a Reality runs in the
 * cloud, its engine is a process beside the server that holds the session, and only the server holds
 * the requesters' tokens. The App reaches it through the server: once the server has admitted the
 * connection (with the platform's join ticket) and bound it to one folder's requester, the socket
 * carries the engine messages of `EnginePort`, and the App's bridge uses `socketEngine` exactly as
 * it would use an `EngineRelay` on the computer.
 *
 * A call is `{ ew: 2, id, call, args }`, answered `{ ew: 2, reply_to, ok, result | error }`; the
 * server also sends `{ ew: 2, rows: {...} }` for a subscription and `{ ew: 2, tick, now }` each tick.
 */
import { z } from 'zod';
import { EngineRefusal, EngineRequest, ForecastAsk, type EnginePort, type QueryResult, type Rows, type UndoResult } from './engine.js';
import type { Transport } from './transport.js';

/** The largest file a connection may write into the running Reality's folder (1.6). */
export const WRITE_MAX = 8 * 1024 * 1024;
/**
 * A path a connection may write: within the folder, and neither the engine's running state (`state/`, which the
 * engine writes when it saves) nor the manifest (which the session was resolved from).
 */
export const WritablePath = z
  .string()
  .min(1)
  .max(512)
  .refine((p) => !p.startsWith('/') && !/[\\\u0000-\u001f]/.test(p) && p.split('/').every((part) => part !== '' && part !== '.' && part !== '..'), 'a path within the folder')
  .refine((p) => !p.startsWith('state/') && p !== 'manifest.json', 'not the running state or the manifest');

const Call = z.discriminatedUnion('call', [
  z.object({ ew: z.literal(2), id: z.number().int().nonnegative(), call: z.literal('query'), args: z.object({ query: z.string().min(1).max(20_000) }) }),
  z.object({ ew: z.literal(2), id: z.number().int().nonnegative(), call: z.literal('entity'), args: z.object({ entity: z.number().int().nonnegative() }) }),
  z.object({ ew: z.literal(2), id: z.number().int().nonnegative(), call: z.literal('describe'), args: z.object({}).default({}) }),
  z.object({ ew: z.literal(2), id: z.number().int().nonnegative(), call: z.literal('request'), args: z.object({ request: EngineRequest }) }),
  z.object({ ew: z.literal(2), id: z.number().int().nonnegative(), call: z.literal('forecast'), args: z.object({ forecast: ForecastAsk }) }),
  z.object({ ew: z.literal(2), id: z.number().int().nonnegative(), call: z.literal('undo'), args: z.object({ systems: z.array(z.string().min(1).max(200)).max(32).default([]) }) }),
  z.object({ ew: z.literal(2), id: z.number().int().nonnegative(), call: z.literal('history'), args: z.object({ entity: z.number().int().nonnegative(), kind: z.string().min(1), field: z.string().min(1) }) }),
  z.object({ ew: z.literal(2), id: z.number().int().nonnegative(), call: z.literal('subscribe'), args: z.object({ sub: z.string().min(1).max(100), query: z.string().min(1).max(20_000) }) }),
  z.object({ ew: z.literal(2), id: z.number().int().nonnegative(), call: z.literal('unsubscribe'), args: z.object({ sub: z.string().min(1).max(100) }) }),
  z.object({ ew: z.literal(2), id: z.number().int().nonnegative(), call: z.literal('save'), args: z.object({ reason: z.string().min(1).max(200) }) }),
  z.object({ ew: z.literal(2), id: z.number().int().nonnegative(), call: z.literal('write'), args: z.object({ path: WritablePath, data: z.string().max(Math.ceil(WRITE_MAX / 3) * 4).regex(/^[A-Za-z0-9+/]*={0,2}$/) }) }),
  z.object({ ew: z.literal(2), id: z.number().int().nonnegative(), call: z.literal('label'), args: z.object({ text: z.string().min(2).max(1024 * 1024).optional() }) }),
  z.object({ ew: z.literal(2), id: z.number().int().nonnegative(), call: z.literal('remove'), args: z.object({ path: WritablePath }) }),
  z.object({ ew: z.literal(2), id: z.number().int().nonnegative(), call: z.literal('status'), args: z.object({ line: z.string().max(140), day: z.number().int().nonnegative().optional() }) }),
  z.object({ ew: z.literal(2), id: z.number().int().nonnegative(), call: z.literal('raw'), args: z.object({ method: z.enum(['GET', 'POST', 'DELETE']), path: z.string().regex(/^\/api\/[A-Za-z0-9/_.?=&%-]*$/).max(2000).refine((p) => !p.includes('..')), body: z.string().max(4 * 1024 * 1024).optional(), as: z.string().regex(/^[a-z0-9][a-z0-9-]*$/).max(64).optional() }) }),
  // The same in the name of a module that the Reality uses, whose rights it is held to (1.32). A call of its own: a server before it would take a name it does not know for none, and answer with the agent's rights.
  z.object({ ew: z.literal(2), id: z.number().int().nonnegative(), call: z.literal('module'), args: z.object({ method: z.enum(['GET', 'POST', 'DELETE']), path: z.string().regex(/^\/api\/[A-Za-z0-9/_.?=&%-]*$/).max(2000).refine((p) => !p.includes('..')), body: z.string().max(4 * 1024 * 1024).optional(), module: z.string().regex(/^[a-z0-9][a-z0-9._-]*$/).max(100) }) }),
]);

/**
 * One call to the engine's own API, as the terminal agent makes it (the server answers it under the
 * agent's requester), or as one of the connection's folder's tunnels (`as`, 1.5), which the server
 * answers under that tunnel's requester, with the grants the folder's contract gives it.
 */
export interface RawCall {
  method: 'GET' | 'POST' | 'DELETE';
  path: string;
  body?: string;
  /** A tunnel of the connection's folder, by its name in the folder's contract. */
  as?: string;
  /** A module that the Reality uses, by its name, in whose rights the call is made (1.32). */
  module?: string;
}
export interface RawReply {
  status: number;
  body: string;
}

export interface ServeOptions {
  /**
   * Answers the engine's own API for a connection that speaks for the terminal agent, whose tools use
   * more of the engine than a page does (describe, setup, structures, undo, copies). Absent, raw calls
   * are refused.
   */
  raw?(call: RawCall): Promise<RawReply>;
  /**
   * Saves the Reality's running state into its folder now and returns the version, for the host's
   * connection (a build saves after each level). Absent, save calls are refused.
   */
  save?(reason: string): Promise<{ version: string }>;
  /**
   * Writes a file into the running Reality's folder, kept with its next save, for the host's connection (1.6): a
   * sound or a picture a person adds in Studio while the Reality runs. Absent, write calls are refused.
   */
  write?(path: string, data: Uint8Array): Promise<void>;
  /**
   * Writes the running Reality's label, kept with its next save, for the host's connection (1.32): what it uses, as a module is
   * put in or taken out. Whoever answers holds it to `labelChange`. Absent, it is refused.
   */
  label?(text: string): Promise<void>;
  /** The running Reality's label as it stands, with what was put in or taken out since it was opened, by whoever it was (1.33). */
  readLabel?(): Promise<string>;
  /**
   * Removes a file from the running Reality's folder, so its next save leaves it out, for the host's connection (1.7):
   * the agent's change to the Reality's own files, or its undo. Absent, remove calls are refused.
   */
  remove?(path: string): Promise<void>;
  /**
   * Keeps the Reality's status line and the day it reached for the host's connection (1.12; command-center #688, stage K):
   * the line a play page gives, which the session reports with its heartbeat so the App's home and each save show it.
   * Absent, status calls are refused.
   */
  status?(line: string, day?: number): void | Promise<void>;
}
export type EngineSocketCall = z.infer<typeof Call>;

/**
 * The server's side, once the connection is admitted: answers the engine calls through `engine`,
 * the folder's own port. Returns the function that stops serving.
 */
export function serveEngine(transport: Transport, engine: EnginePort, options: ServeOptions = {}): () => void {
  const subs = new Set<string>();
  engine.onTick((tick, now) => {
    try {
      transport.send({ ew: 2, tick, now });
    } catch {
      /* gone */
    }
  });
  const off = transport.onMessage(async (raw) => {
    const parsed = Call.safeParse(raw);
    if (!parsed.success) {
      const id = (raw as { id?: unknown })?.id;
      if (typeof id === 'number') transport.send({ ew: 2, reply_to: id, ok: false, error: 'malformed engine call' });
      return;
    }
    const m = parsed.data;
    try {
      let result: unknown;
      switch (m.call) {
        case 'query': result = await engine.query(m.args.query); break;
        case 'entity': result = await engine.entity(m.args.entity); break;
        case 'describe': result = await engine.describe(); break;
        case 'request': result = await engine.request(m.args.request); break;
        case 'forecast': result = await engine.forecast(m.args.forecast); break;
        case 'history': result = await engine.history(m.args.entity, m.args.kind, m.args.field); break;
        // The folder's own last request undone (1.14), where the engine's port can.
        case 'undo':
          if (!engine.undo) throw new Error('this engine cannot undo a page’s change');
          result = await engine.undo(m.args.systems);
          break;
        case 'subscribe':
          subs.add(m.args.sub);
          await engine.subscribe(m.args.sub, m.args.query, (r) => transport.send({ ew: 2, rows: r }));
          result = { subscribed: m.args.sub };
          break;
        case 'unsubscribe':
          subs.delete(m.args.sub);
          engine.unsubscribe(m.args.sub);
          result = { unsubscribed: m.args.sub };
          break;
        case 'save':
          if (!options.save) throw new Error('this connection does not save the Reality');
          result = await options.save(m.args.reason);
          break;
        case 'write': {
          if (!options.write) throw new Error('this connection does not write the Reality’s files');
          const bytes = Uint8Array.from(atob(m.args.data), (c) => c.charCodeAt(0));
          if (bytes.length > WRITE_MAX) throw new Error('a file written is at most 8 MiB');
          await options.write(m.args.path, bytes);
          result = { written: m.args.path };
          break;
        }
        case 'label':
          if (m.args.text === undefined) {
            if (!options.readLabel) throw new Error('this connection does not read the running Reality’s label');
            result = { text: await options.readLabel() };
            break;
          }
          if (!options.label) throw new Error('this connection does not change what the Reality uses');
          await options.label(m.args.text);
          result = { written: 'manifest.json' };
          break;
        case 'remove':
          if (!options.remove) throw new Error('this connection does not remove the Reality’s files');
          await options.remove(m.args.path);
          result = { removed: m.args.path };
          break;
        case 'status':
          if (!options.status) throw new Error('this connection keeps no status line');
          await options.status(m.args.line, m.args.day);
          result = { set: true };
          break;
        case 'raw':
        case 'module':
          if (!options.raw) throw new Error('this connection does not reach the engine’s own API');
          result = await options.raw(m.args);
          break;
      }
      transport.send({ ew: 2, reply_to: m.id, ok: true, result });
    } catch (e) {
      const problems = e instanceof EngineRefusal ? e.problems : undefined;
      transport.send({ ew: 2, reply_to: m.id, ok: false, error: (e as Error).message ?? 'the engine refused', ...(problems ? { problems, status: (e as EngineRefusal).status } : {}) });
    }
  });
  return () => {
    off();
    for (const s of subs) engine.unsubscribe(s);
    engine.onTick(null);
  };
}

/** The App's side of a socket engine: the folder's port, and the engine's own API where the server allows it. */
export interface SocketEngine extends EnginePort {
  raw(call: RawCall): Promise<RawReply>;
  save(reason: string): Promise<{ version: string }>;
  /** Writes a file into the running Reality's folder, kept with its next save (1.6); absent where the engine runs no server. */
  write?(path: string, data: Uint8Array): Promise<void>;
  /** Writes the running Reality's label, in which only what it uses may be another (1.32); kept with its next save. */
  label?(text: string): Promise<void>;
  /** The running Reality's label as it stands now, whoever changed it last (1.33). A server before refuses. */
  readLabel?(): Promise<string>;
  /** Removes a file from the running Reality's folder, left out of its next save (1.7); absent where the engine runs no server. */
  remove?(path: string): Promise<void>;
  /** Gives the session the Reality's status line and the day it reached (1.12), which its heartbeat reports to the platform. */
  status(line: string, day?: number): Promise<void>;
}

/** The App's side: an `EnginePort` over a socket to the server that holds the engine. */
export function socketEngine(transport: Transport, timeoutMs = 30_000): SocketEngine {
  let next = 1;
  const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void; timer: ReturnType<typeof setTimeout> }>();
  const rows = new Map<string, (r: Rows) => void>();
  let tick: ((t: number, n: number) => void) | null = null;
  const off = transport.onMessage((raw) => {
    const m = raw as { reply_to?: number; ok?: boolean; result?: unknown; error?: string; problems?: string[]; status?: number; rows?: Rows; tick?: number; now?: number };
    if (typeof m?.reply_to === 'number') {
      const p = pending.get(m.reply_to);
      if (!p) return;
      pending.delete(m.reply_to);
      clearTimeout(p.timer);
      if (m.ok) p.resolve(m.result);
      else p.reject(m.problems ? new EngineRefusal(m.status ?? 403, m.problems) : new Error(m.error ?? 'the engine refused'));
    } else if (m?.rows) rows.get(m.rows.id)?.(m.rows);
    else if (typeof m?.tick === 'number') tick?.(m.tick, m.now ?? 0);
  });
  const call = (name: EngineSocketCall['call'], args: Record<string, unknown>) =>
    new Promise<unknown>((resolve, reject) => {
      const id = next++;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error('the engine did not answer in time'));
      }, timeoutMs);
      pending.set(id, { resolve, reject, timer });
      try {
        transport.send({ ew: 2, id, call: name, args });
      } catch (e) {
        pending.delete(id);
        clearTimeout(timer);
        reject(e as Error);
      }
    });
  return {
    query: (query) => call('query', { query }) as Promise<QueryResult>,
    entity: (entity) => call('entity', { entity }),
    describe: () => call('describe', {}),
    request: (request) => call('request', { request }),
    forecast: (forecast) => call('forecast', { forecast }),
    history: (entity, kind, field) => call('history', { entity, kind, field }),
    undo: (systems) => call('undo', { systems: systems ?? [] }) as Promise<UndoResult>,
    subscribe: async (sub, query, onRows) => {
      rows.set(sub, onRows);
      await call('subscribe', { sub, query });
    },
    unsubscribe: (sub) => {
      rows.delete(sub);
      void call('unsubscribe', { sub }).catch(() => undefined);
    },
    onTick: (l) => {
      tick = l;
    },
    save: (reason) => call('save', { reason }) as Promise<{ version: string }>,
    write: async (path, data) => {
      let text = '';
      for (let i = 0; i < data.length; i += 0x8000) text += String.fromCharCode(...data.subarray(i, i + 0x8000));
      await call('write', { path, data: btoa(text) });
    },
    label: async (text) => void (await call('label', { text })),
    readLabel: async () => ((await call('label', {})) as { text: string }).text,
    remove: async (path) => void (await call('remove', { path })),
    status: async (line, day) => void (await call('status', { line: line.slice(0, 140), ...(day !== undefined && Number.isSafeInteger(day) && day >= 0 ? { day } : {}) })),
    raw: (c) => call(c.module === undefined ? 'raw' : 'module', { method: c.method, path: c.path, ...(c.body === undefined ? {} : { body: c.body }), ...(c.module !== undefined ? { module: c.module } : c.as === undefined ? {} : { as: c.as }) }) as Promise<RawReply>,
    close: () => {
      off();
      for (const p of pending.values()) (clearTimeout(p.timer), p.reject(new Error('the connection closed')));
      pending.clear();
      transport.close();
    },
  };
}
