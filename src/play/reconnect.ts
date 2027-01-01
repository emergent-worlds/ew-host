/**
 * The engine of a cloud session, kept across a dropped connection (command-center #704). The server keeps the
 * session through the host's grace period after its connection closes (ew-server HOST_GRACE_MS, 120 seconds); a
 * page or an agent whose socket dropped went on sending into it, each call waiting out its timeout, until the
 * session stopped. Here the host holds one engine whose socket is replaced when it drops: a fresh join ticket,
 * a new connection for the same folder, and the live queries the page follows asked again. Calls made while it
 * reconnects wait for it; once it cannot reconnect, they are refused at once with the reason.
 */
import type { QueryResult, Rows } from '../engine.js';
import type { SocketEngine } from '../engine-socket.js';

/** How long to wait before each attempt to connect again, inside the server's grace period. */
export const RECONNECT_DELAYS_MS = [0, 1_000, 3_000, 7_000, 15_000, 30_000, 40_000];

export type ConnectionState = 'connected' | 'reconnecting' | 'lost';

export interface ReconnectingEngine extends SocketEngine {
  /**
   * The socket under it closed without the App closing it: connect again, unless `stopped`, the server having closed it
   * because it stopped the session on purpose (command-center #817 run 7, D12 F29), when the connection is lost at once.
   */
  dropped(stopped?: boolean): void;
  readonly state: ConnectionState;
}

export interface ReconnectOptions {
  delaysMs?: readonly number[];
  onState?(state: ConnectionState): void;
  sleep?(ms: number): Promise<void>;
  /**
   * Whether an attempt's failure is final: the server refused it because it stopped the session on purpose, so no attempt
   * after it is made (command-center #817 run 7, D12 F29). On the beta the App went on knocking on a stopped server.
   */
  final?(e: unknown): boolean;
}

/**
 * An engine over `first` that, when told its socket dropped, opens another with `reopen` (null when the App cannot
 * reconnect, such as with no way to ask for a ticket) and follows the same live queries on it.
 */
export function reconnecting(first: SocketEngine, reopen: (() => Promise<SocketEngine>) | null, o: ReconnectOptions = {}): ReconnectingEngine {
  const delays = o.delaysMs ?? RECONNECT_DELAYS_MS;
  const sleep = o.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  let current: SocketEngine | undefined = first;
  let ready: Promise<SocketEngine> = Promise.resolve(first);
  let state: ConnectionState = 'connected';
  let closing = false;
  let tick: ((t: number, n: number) => void) | null = null;
  const subs = new Map<string, { query: string; onRows: (r: Rows) => void }>();
  const set = (s: ConnectionState) => { state = s; o.onState?.(s); };
  const lost = new Error('the connection to the Reality closed and could not be made again');

  const reconnect = async (): Promise<SocketEngine> => {
    let last: unknown = lost;
    for (const ms of delays) {
      if (closing) break;
      if (ms) await sleep(ms);
      if (closing) break;
      try {
        const e = await reopen!();
        if (closing) { e.close(); break; }
        e.onTick(tick);
        for (const [sub, s] of subs) await e.subscribe(sub, s.query, s.onRows);
        current = e;
        set('connected');
        return e;
      } catch (err) {
        last = err;
        if (o.final?.(err)) break;
      }
    }
    set('lost');
    throw last instanceof Error && closing ? new Error('the connection closed') : o.final?.(last) ? last : lost;
  };

  const engine = () => ready;
  const via = <T>(f: (e: SocketEngine) => Promise<T>) => engine().then(f);

  return {
    get state() { return state; },
    dropped(stopped = false) {
      if (closing || state !== 'connected') return;
      const old = current;
      current = undefined;
      // The state changes first, so a close the old socket reports as it is closed below is not taken as another drop.
      const again = !!reopen && !stopped;
      set(again ? 'reconnecting' : 'lost');
      // The old socket's waiting calls are refused at once rather than left to time out.
      try { old?.close(); } catch { /* already gone */ }
      ready = again ? reconnect() : Promise.reject(lost);
      ready.catch(() => undefined);
    },
    query: (q) => via((e) => e.query(q)) as Promise<QueryResult>,
    entity: (id) => via((e) => e.entity(id)),
    describe: () => via((e) => e.describe()),
    request: (r) => via((e) => e.request(r)),
    forecast: (f) => via((e) => e.forecast(f)),
    history: (id, kind, field) => via((e) => e.history(id, kind, field)),
    // The page's undo of its own last change (host contract 1.14; #817 run 8): a connection made again since knows no
    // change of the page's to undo, and says so.
    undo: (systems) => via((e) => (e.undo ? e.undo(systems) : Promise.resolve({ undone: false }))),
    subscribe: async (sub, query, onRows) => {
      subs.set(sub, { query, onRows });
      await via((e) => e.subscribe(sub, query, onRows));
    },
    unsubscribe: (sub) => {
      subs.delete(sub);
      current?.unsubscribe(sub);
    },
    onTick: (l) => {
      tick = l;
      current?.onTick(l);
    },
    save: (reason) => via((e) => e.save(reason)),
    // A file added to the running Reality (host contract 1.6), over whichever connection holds it now (#688).
    write: (path, data) => via((e) => {
      if (!e.write) throw new Error('this connection does not write the Reality’s files');
      return e.write(path, data);
    }),
    // What the Reality uses, changed in its label while it runs (host contract 1.32's socket; command-center #575).
    label: (text) => via((e) => {
      if (!e.label) throw new Error('this connection does not change what the Reality uses');
      return e.label(text);
    }),
    readLabel: () => via((e) => {
      if (!e.readLabel) throw new Error('this connection does not read the running Reality’s label');
      return e.readLabel();
    }),
    // A file removed from the running Reality, for the undo of the agent's change to its files (host contract 1.7; #731).
    remove: (path) => via((e) => {
      if (!e.remove) throw new Error('this connection does not remove the Reality’s files');
      return e.remove(path);
    }),
    raw: (c) => via((e) => e.raw(c)),
    // The Reality's status line, which the session's heartbeat reports (host contract 1.12; #688 stage K).
    status: (line, day) => via((e) => e.status(line, day)),
    close: () => {
      closing = true;
      const e = current;
      current = undefined;
      e?.close();
    },
  };
}
