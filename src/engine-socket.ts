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
import { EngineRefusal, EngineRequest, ForecastAsk, type EnginePort, type QueryResult, type Rows } from './engine.js';
import type { Transport } from './transport.js';

const Call = z.discriminatedUnion('call', [
  z.object({ ew: z.literal(2), id: z.number().int().nonnegative(), call: z.literal('query'), args: z.object({ query: z.string().min(1).max(20_000) }) }),
  z.object({ ew: z.literal(2), id: z.number().int().nonnegative(), call: z.literal('entity'), args: z.object({ entity: z.number().int().nonnegative() }) }),
  z.object({ ew: z.literal(2), id: z.number().int().nonnegative(), call: z.literal('describe'), args: z.object({}).default({}) }),
  z.object({ ew: z.literal(2), id: z.number().int().nonnegative(), call: z.literal('request'), args: z.object({ request: EngineRequest }) }),
  z.object({ ew: z.literal(2), id: z.number().int().nonnegative(), call: z.literal('forecast'), args: z.object({ forecast: ForecastAsk }) }),
  z.object({ ew: z.literal(2), id: z.number().int().nonnegative(), call: z.literal('history'), args: z.object({ entity: z.number().int().nonnegative(), kind: z.string().min(1), field: z.string().min(1) }) }),
  z.object({ ew: z.literal(2), id: z.number().int().nonnegative(), call: z.literal('subscribe'), args: z.object({ sub: z.string().min(1).max(100), query: z.string().min(1).max(20_000) }) }),
  z.object({ ew: z.literal(2), id: z.number().int().nonnegative(), call: z.literal('unsubscribe'), args: z.object({ sub: z.string().min(1).max(100) }) }),
]);
export type EngineSocketCall = z.infer<typeof Call>;

/**
 * The server's side, once the connection is admitted: answers the engine calls through `engine`,
 * the folder's own port. Returns the function that stops serving.
 */
export function serveEngine(transport: Transport, engine: EnginePort): () => void {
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

/** The App's side: an `EnginePort` over a socket to the server that holds the engine. */
export function socketEngine(transport: Transport, timeoutMs = 30_000): EnginePort {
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
    close: () => {
      off();
      for (const p of pending.values()) (clearTimeout(p.timer), p.reject(new Error('the connection closed')));
      pending.clear();
      transport.close();
    },
  };
}
