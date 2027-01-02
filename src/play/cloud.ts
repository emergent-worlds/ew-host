/**
 * A page host's connection to a cloud session's engine, and the page hosted over it (host contract 1.0; command-center
 * #894, #817 step 4 item 6b). Moved from the App (ew-app `src/frame/engine2.ts`) so that every host of an engine 2 page,
 * the App and the MCP server among them, reaches the session server and hosts the page by one path: the session server's
 * engine address beside its join address, the requester the page speaks for, the admission by join ticket or resume
 * credential, the server's close and saves told on the connection, and the bridge to the page.
 */
import { HostBridge, type BridgeOptions } from '../host.js';
import { Manifest } from '../manifest.js';
import { FolderContract } from '../contract.js';
import { socketEngine, type SocketEngine } from '../engine-socket.js';
import type { Person } from '../protocol.js';
import type { Transport } from '../transport.js';

/** The server's engine 2 address, beside the join address the platform's ticket names. */
export function engine2Url(joinUrl: string): string {
  const u = new URL(joinUrl);
  if (!/^wss?:$/.test(u.protocol) || !/\/v1\/servers\/[^/]+\/join$/.test(u.pathname)) throw new Error('The server did not give a join address.');
  u.pathname = u.pathname.replace(/\/join$/, '/engine2');
  return u.toString();
}

/** The requester the Reality's own page speaks for: the platform's resolution names it (contract 1.0 `requestersFor`). */
export function pageFolder(res: { engine2?: { requesters: { name: string; role: string }[] } | null; entry?: { ref: string | null } | null }): string {
  // A pack's page speaks as the pack, under the grants the pack asks (#688); a Reality's own page as the Reality.
  const ref = res.entry?.ref?.replace(/^@[^/]+\//, '');
  const page = (ref ? res.engine2?.requesters.find((r) => r.name === ref && r.role !== 'reality') : undefined) ?? res.engine2?.requesters.find((r) => r.role === 'reality') ?? res.engine2?.requesters[0];
  if (!page) throw new Error('This Reality names no page to play it in.');
  return page.name;
}

/** The minimum of a WebSocket a host uses: a browser's, Node's global one, or a test's. */
export interface SocketLike {
  readonly readyState: number;
  send(data: string): void;
  close(code?: number, reason?: string): void;
  addEventListener(type: 'open' | 'message' | 'close' | 'error', listener: (e: { data?: unknown; code?: number; reason?: string }) => void): void;
}

/** A socket as a contract 1.0 transport. Messages before `start()` are dropped. */
function socketTransport(ws: SocketLike): Transport & { start(): void } {
  const listeners = new Set<(m: unknown) => void>();
  const closers = new Set<(e: Error) => void>();
  let started = false;
  ws.addEventListener('message', (e) => {
    if (!started) return;
    let m: unknown;
    try {
      m = JSON.parse(String(e.data));
    } catch {
      return;
    }
    for (const l of listeners) l(m);
  });
  ws.addEventListener('close', () => {
    for (const c of closers) c(new Error('the connection to the Reality closed'));
  });
  return {
    start: () => void (started = true),
    send: (m) => ws.send(JSON.stringify(m)),
    onMessage: (l) => (listeners.add(l), () => listeners.delete(l)),
    onClose: (l) => (closers.add(l), () => closers.delete(l)),
    close: () => ws.close(1000, 'Closed.'),
  };
}

export interface CloudEngineOptions {
  /** The server's engine 2 address, such as wss://servers.example/v1/servers/<id>/engine2. */
  url: string;
  /** The platform's join ticket for this session; or, coming back after a drop, the slot's resume credential. */
  ticket: string;
  /** True when `ticket` is the resume credential an earlier admission gave (#704). */
  resume?: boolean;
  /** Given the resume credential the admission answers with, for coming back after a drop (#704). */
  onCredential?: (credential: string) => void;
  /** The folder whose requester the connection speaks for: the Reality's page, a module, or `agent` for the host's terminal agent. */
  folder: string;
  open?: (url: string) => SocketLike;
  timeoutMs?: number;
  /**
   * Called once when the socket closes after it was admitted, whoever closed it (#704), with the close's code and reason. A
   * server that stops a session on purpose closes with a code from 4000 to 4999 and a reason in words for the person
   * (`stopReason`; command-center #817 D12). The server sends each close it makes as a message first (`serverClose`), and
   * that message is this close; the socket's own close after it is not told again (command-center #817 run 7, D12).
   */
  onClosed?: (close: { code?: number; reason?: string }) => void;
  /**
   * Each of the session's saves as the server tells it on the admitted connection (`ServerSave`; command-center #817 D11,
   * F29): begun, with the bytes it sends once known, and landed or failed.
   */
  onSave?: (save: ServerSave) => void;
  /** Called as the connection is admitted, with whether the session's server wakes the Reality's tunnels (`turns.ts`; an older one does not). */
  onTurns?: (byHost: boolean) => void;
  /** Who the person at this connection is to this Reality, as the server says it with the admission (1.32; an older one does not): for a page's `person`. */
  onPerson?: (person: Person) => void;
  /** The text of an answer as it is written, before it stands in the Reality (`serverSaid`): for a page's `callSaid`. */
  onSaid?: (said: ServerSaid) => void;
  /** What the platform's check says this person is to see, `help` among it, as the session's server tells it (`serverNotices`). */
  onNotices?: (notices: string[]) => void;
}

/**
 * The notices the session's server tells one person on their own connection (ew-server, `{ ew: 2, notices }`; command-center
 * #575): those of a line they typed, answered in the session rather than by their own App. Empty for any other message.
 */
export function serverNotices(m: unknown): string[] {
  const list = (m as { ew?: unknown } | null)?.ew === 2 ? (m as { notices?: unknown }).notices : undefined;
  return Array.isArray(list) ? list.filter((n): n is string => typeof n === 'string') : [];
}

/** An answer as it is written by the session's server, which tells the owner's own connection (ew-server, `{ ew: 2, said }`; command-center #575). */
export interface ServerSaid { asking: number; part: string; text: string; done: boolean }
export function serverSaid(m: unknown): ServerSaid | null {
  const s = (m as { ew?: unknown } | null)?.ew === 2 ? (m as { said?: Partial<Record<keyof ServerSaid, unknown>> | null }).said : undefined;
  return s && typeof s.asking === 'number' && typeof s.part === 'string' && typeof s.text === 'string' ? { asking: s.asking, part: s.part, text: s.text, done: s.done === true } : null;
}

/**
 * A save of the session as its server tells it on the engine connection (ew-server `SaveProgress`, `{ ew: 2, save }`;
 * command-center #817, experience matrix D11 and F29): it began, and how many bytes it sends once the engine has written
 * them; it landed, the platform having confirmed it; or it ended without a save. A server before this sends none.
 */
export type ServerSave = { state: 'saving'; bytes?: number } | { state: 'saved' } | { state: 'failed' };

/** A save the server told, read from a message on the connection; null for any other message. */
export function serverSave(m: unknown): ServerSave | null {
  const save = (m as { ew?: unknown; save?: unknown } | null)?.ew === 2 ? (m as { save?: unknown }).save : undefined;
  const state = (save as { state?: unknown } | null | undefined)?.state;
  if (state === 'saved' || state === 'failed') return { state };
  if (state !== 'saving') return null;
  const bytes = (save as { bytes?: unknown }).bytes;
  return typeof bytes === 'number' && Number.isSafeInteger(bytes) && bytes >= 0 ? { state, bytes } : { state };
}

/**
 * A close the session server made, read from the message it sends before closing (ew-server `closeMessage`,
 * `{ ew: 2, close: { code, reason } }`; command-center #817 run 7, D12); null for any other message. On the beta Cloud Run's
 * front end lost every close frame the server sent, so each close reached the App as 1006 with no reason, while a message
 * sent before it arrived: the App reads the message as the close itself.
 */
export function serverClose(m: unknown): { code: number; reason: string } | null {
  const close = (m as { ew?: unknown; close?: unknown } | null)?.ew === 2 ? (m as { close?: unknown }).close : undefined;
  const code = (close as { code?: unknown } | null | undefined)?.code;
  const reason = (close as { reason?: unknown } | null | undefined)?.reason;
  return typeof code === 'number' && Number.isInteger(code) ? { code, reason: typeof reason === 'string' ? reason : '' } : null;
}

/**
 * How long one call on the connection may take. The terminal agent's forecast runs copies of the Reality ahead in time,
 * and on a large Reality (Salt Harbor on its world) that took longer than the socket's own 30 seconds, so a change could
 * not be shown first (command-center #731). A page's queries answer in well under a second either way.
 */
export const ENGINE_CALL_MS = 180_000;

/**
 * A connection the server did not admit. `presented` is false when the socket never opened, so its ticket was never sent
 * and can be presented again: the address answered with a refusal (another instance of a fleet that is scaling) or could
 * not be reached (command-center #817 D12). `stopReason` is the reason the server gave, closing it with a code from 4000
 * to 4999, for having stopped the session on purpose (command-center #817 run 7, D12 F29): the session is gone, and
 * connecting again only hears it again. It is then the error's message too.
 */
export class EngineConnectionFailed extends Error {
  constructor(message: string, readonly presented: boolean, readonly stopReason: string | null = null) {
    super(stopReason ?? message);
    this.name = 'EngineConnectionFailed';
  }
}

/** The reason a failed connection gives for its session having stopped on purpose (`EngineConnectionFailed.stopReason`), or null. */
export const refusedForStop = (e: unknown): string | null => (e instanceof EngineConnectionFailed ? e.stopReason : null);

/**
 * The reason a session server gave for stopping a session on purpose, from the close of an admitted connection: a code
 * from 4000 to 4999, the range a WebSocket leaves to the application, with a reason in words for the person (command-center
 * #817 D12). Any other close, the server's own 1000 to 1015 among them, gives none.
 */
export function stopReason(close: { code?: number; reason?: string }): string | null {
  const why = close.reason?.trim() ?? '';
  return close.code !== undefined && close.code >= 4000 && close.code <= 4999 && why ? why : null;
}

/**
 * Connects to a cloud session's engine for one folder, once the server has admitted the ticket. A close the server sends as
 * a message (`serverClose`) is read as the socket's close, before or after the admission, and the App then closes the socket
 * itself (command-center #817 run 7, D12).
 */
export function connectCloudEngine(o: CloudEngineOptions): Promise<SocketEngine> {
  const ws = (o.open ?? ((url: string) => new WebSocket(url) as unknown as SocketLike))(o.url);
  const transport = socketTransport(ws);
  return new Promise((resolve, reject) => {
    let settled = false;
    let presented = false;
    let admitted = false;
    // Whether play was told the admitted connection closed: the server's close message and the socket's own close after it
    // are one close.
    let told = false;
    const failed = (message: string) => new EngineConnectionFailed(message, presented);
    const timer = setTimeout(() => finish(failed('the Reality did not admit the connection in time')), o.timeoutMs ?? 15_000);
    function finish(error?: Error) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error) {
        ws.close(1000, 'Closed.');
        reject(error);
      } else {
        admitted = true;
        transport.start();
        // The server's word on each save reaches play; the engine port passes over a message it does not know.
        if (o.onSave) transport.onMessage((m) => { const save = serverSave(m); if (save) o.onSave!(save); });
        if (o.onNotices) transport.onMessage((m) => { const notices = serverNotices(m); if (notices.length) o.onNotices!(notices); });
        if (o.onSaid) transport.onMessage((m) => { const said = serverSaid(m); if (said) o.onSaid!(said); });
        resolve(socketEngine(transport, ENGINE_CALL_MS));
      }
    }
    /**
     * The connection's close, from the server's close message or the socket's own close, whichever comes first. Before the
     * admission it fails the connection: a server that stopped the session on purpose closes a connection it cannot admit
     * with a code from 4000 to 4999 and the reason, as it closes an admitted one (ew-server #36; command-center #817 run 7,
     * D12 F29), and any other close is a refusal. After it, play is told once.
     */
    function closed(close: { code?: number; reason?: string }) {
      if (!settled) {
        const why = stopReason(close);
        finish(why ? new EngineConnectionFailed('the Reality refused the connection', presented, why) : failed('the Reality refused the connection'));
        return;
      }
      if (!admitted || told) return;
      told = true;
      o.onClosed?.(close);
    }
    ws.addEventListener('open', () => {
      presented = true;
      ws.send(JSON.stringify({ ew: 2, ...(o.resume ? { resume: o.ticket } : { join: o.ticket }), folder: o.folder }));
    });
    ws.addEventListener('message', (e) => {
      let m: { admitted?: boolean; resume?: unknown; turns?: unknown; person?: Partial<Person> } | null;
      try {
        m = JSON.parse(String(e.data)) as typeof m;
      } catch {
        return;
      }
      // The server's close, sent as a message since Cloud Run's front end loses its close frame: read as the close, and the
      // socket closed from here (before the admission, failing it does that), its own close then told to no one (ew-server;
      // command-center #817 run 7, D12).
      const close = serverClose(m);
      if (close) {
        const open = settled;
        closed(close);
        if (open) ws.close(1000, 'Closed.');
        return;
      }
      if (settled || !m) return;
      if (m.admitted && typeof m.resume === 'string') o.onCredential?.(m.resume);
      if (m.admitted && typeof m.person?.id === 'string') o.onPerson?.({ id: m.person.id, ...(typeof m.person.name === 'string' ? { name: m.person.name } : {}) });
      if (m.admitted) { o.onTurns?.(m.turns === 'host'); finish(); }
    });
    ws.addEventListener('close', (e) => closed({ ...(typeof e.code === 'number' ? { code: e.code } : {}), ...(typeof e.reason === 'string' ? { reason: e.reason } : {}) }));
    ws.addEventListener('error', () => finish(failed('the Reality could not be reached')));
  });
}

export interface PageHostOptions extends Omit<BridgeOptions, 'manifest' | 'contract'> {
  manifest: unknown;
  contract?: unknown;
}

/** Hosts an engine 2 page on the host's side of its port, answering its engine messages through `engine`. */
export function hostEngine2Page(transport: Transport, o: PageHostOptions): HostBridge {
  const { manifest: rawManifest, contract: rawContract, ...rest } = o;
  const manifest = Manifest.parse(rawManifest);
  const options: BridgeOptions = { ...rest, manifest };
  if (rawContract !== undefined) options.contract = FolderContract.parse(rawContract);
  return new HostBridge(transport, options);
}
