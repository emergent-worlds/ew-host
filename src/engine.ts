/**
 * The Emergence Engine as contract 1.0 names it (H2, H3, H4; the files and host contract page,
 * Sections 3 and 6).
 *
 * Every Reality runs on the one engine. Contract 0.3's engine interface and its nine calls are
 * replaced by the engine's own API, whose types are the JSON Schema generated from its Rust
 * types (`emergence-engine-rs/schema/engine-api.json`). This module does not copy that API; it
 * gives a host three things:
 *
 * - the engine's declaration, which only the Emergence Engine's own release fills;
 * - an admin client, with which the owner's host makes a requester for each running folder
 *   with exactly the grants it declared, and revokes it;
 * - a relay, which answers a folder's engine messages through the engine's HTTP API and live
 *   feed under that folder's requester, so the folder never holds a token and the engine
 *   records every change under the folder's name.
 */
import { z } from 'zod';
import semver from 'semver';
import type { Grant } from './manifest.js';
import type { FolderContract, TunnelDecl } from './contract.js';
import type { Manifest } from './manifest.js';

/* ---------- The declaration ---------- */

export const ENGINE_PROTOCOL = 'ew.engine.v2' as const;

/** The systems the engine is built for (D5): native, with no WebAssembly target. */
export const EngineTarget = z.enum(['linux-x64', 'linux-arm64', 'macos-arm64', 'macos-x64', 'windows-x64']);
export type EngineTarget = z.infer<typeof EngineTarget>;

/** What the engine's release declares: its version, its protocol, and its executable per target. */
export const EngineDeclaration = z
  .object({
    name: z.literal('emergence-engine'),
    version: z.string().refine((v) => semver.valid(v) !== null, 'a version is semver'),
    protocol: z.literal(ENGINE_PROTOCOL),
    builds: z.record(EngineTarget, z.string().min(1)).default({}),
  })
  .strict();
export type EngineDeclaration = z.infer<typeof EngineDeclaration>;

/** Whether a folder's engine range admits an engine version. */
export function engineFits(range: string | undefined, version: string): boolean {
  if (range === undefined) return true;
  return semver.satisfies(version, range, { includePrerelease: true });
}

/* ---------- The engine's types, as the relay carries them ---------- */

/** A value, tagged as the engine writes it: `{ "t": "float", "v": 3 }`. */
export const Value = z.object({ t: z.string(), v: z.unknown().optional() }).passthrough();
export type Value = z.infer<typeof Value>;

/** A command, as the engine's API takes it: `{ "op": "set", ... }`. The engine checks the rest. */
export const Command = z.object({ op: z.string().min(1) }).passthrough();
export type Command = z.infer<typeof Command>;

/**
 * A request: commands applied together at the end of the next tick. Marked `settle` (1.17; command-center #817 step 4, round
 * eight), it is taken at once and the Reality settled with no world time passing (the engine's `POST /api/settle`): every
 * request waiting applies, and the systems its structures mark to settle run until nothing more changes, so a page files an
 * act and reads its effect, any refusal and what was recorded on the answer's return, whether the clock runs or not. A
 * settling request may carry no commands, to settle what already waits. Its answer is the engine's report with `settled`
 * true; an engine that cannot settle answers `settled: false`, its commands, if any, filed as a plain request, so the page
 * lets time run instead.
 */
export const EngineRequest = z
  .object({
    commands: z.array(Command),
    when: z.string().optional(),
    whole: z.boolean().default(false),
    id: z.string().max(200).optional(),
    settle: z.boolean().optional(),
  })
  .strict()
  .refine((r) => r.settle === true || r.commands.length > 0, { message: 'a request carries at least one command, unless it settles', path: ['commands'] });
export type EngineRequest = z.infer<typeof EngineRequest>;

export const QueryResult = z.object({ columns: z.array(z.string()), rows: z.array(z.array(Value)) });
export type QueryResult = z.infer<typeof QueryResult>;

/** A forecast: the copies run with and without the change, over several seeds. */
export const ForecastAsk = z
  .object({
    query: z.string().min(1),
    ticks: z.number().int().positive().max(100_000),
    seeds: z.array(z.number().int().nonnegative()).default([]),
    changes: z.array(Command).default([]),
    /** How much world time each tick of the copies advances, where not the Reality's own (engine server `tick_length`). */
    tick_length: z.number().int().positive().optional(),
    /**
     * Conditions the copies watch, written as in `engine:watch`'s `on`: on a thing, or a query after `?` on the whole world.
     * The answer says in how many runs, and when, each first held (engine:core 2.4.0; command-center #817 step 4, EE-1).
     */
    watches: z.array(z.object({ entity: z.number().int().nonnegative().optional(), on: z.string().min(1).max(20_000) }).strict()).max(32).optional(),
  })
  .strict();
export type ForecastAsk = z.infer<typeof ForecastAsk>;

/** One update of a live subscription: rows added and removed since the last. */
export interface Rows {
  id: string;
  columns: string[];
  added: Value[][];
  removed: Value[][];
}

/* ---------- Requesters and grants ---------- */

/** What the host asks the engine to make for a running folder. */
export interface RequesterAsk {
  name: string;
  role: 'page' | 'module' | 'tunnel' | 'agent' | 'person';
  grants: Grant[];
}

/**
 * The requesters a folder runs as: one for its screens, with the grants its manifest asks, and
 * one for each tunnel it declares and its manifest names under `models.tunnels`, with the
 * tunnel's reads and grants. A tunnel the manifest does not name is not run.
 */
export function requestersFor(manifest: Manifest, contract?: FolderContract): RequesterAsk[] {
  const out: RequesterAsk[] = [];
  const role = manifest.kind === 'module' ? 'module' : 'page';
  out.push({ name: manifest.name, role, grants: manifest.asks?.grants ?? [] });
  const named = new Set(manifest.asks?.models?.tunnels ?? []);
  for (const t of contract?.tunnels ?? []) {
    if (!named.has(t.name)) continue;
    out.push({ name: `${manifest.name}/${t.name}`, role: 'tunnel', grants: tunnelGrants(t) });
  }
  return out;
}

export function tunnelGrants(t: TunnelDecl): Grant[] {
  const reads: Grant[] = t.reads.map((kind) => ({ action: 'read', kind, field: '*' }) as Grant);
  return [...reads, ...t.grants];
}

/** Where a host reaches a Reality's engine, and as whom. */
export interface EngineEndpoint {
  /** The engine server's base address, such as http://127.0.0.1:7421. */
  url: string;
  token: string;
  fetch?: typeof fetch;
  /** A WebSocket constructor, where the platform has no global one. */
  WebSocket?: new (url: string) => WebSocketLike;
}

export interface WebSocketLike {
  send(data: string): void;
  close(): void;
  onmessage: ((e: { data: unknown }) => void) | null;
  onopen: (() => void) | null;
  onclose: (() => void) | null;
  onerror: ((e: unknown) => void) | null;
  readyState: number;
}

/** A refusal from the engine, with what it gave as the reasons. */
export class EngineRefusal extends Error {
  constructor(
    readonly status: number,
    readonly problems: string[],
  ) {
    super(problems.join('; ') || `the engine answered ${status}`);
    this.name = 'EngineRefusal';
  }
}

async function call(ep: EngineEndpoint, method: string, path: string, body?: unknown): Promise<unknown> {
  const f = ep.fetch ?? fetch;
  const res = await f(ep.url.replace(/\/$/, '') + path, {
    method,
    headers: { authorization: `Bearer ${ep.token}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data: unknown = undefined;
  try {
    data = text ? JSON.parse(text) : undefined;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const d = data as { error?: string; errors?: string[] } | undefined;
    throw new EngineRefusal(res.status, d?.errors ?? (d?.error ? [d.error] : [String(text).slice(0, 300)]));
  }
  return data;
}

/** The owner's host managing the requesters of a Reality's running folders. */
export class RequesterAdmin {
  constructor(private readonly owner: EngineEndpoint) {}

  /** Makes the requester, or gives the existing one of that name and role these grants afresh; returns its new token. */
  async add(ask: RequesterAsk): Promise<{ id: number; token: string }> {
    const r = (await call(this.owner, 'POST', '/api/requesters', ask)) as { id: number; token: string };
    return { id: r.id, token: r.token };
  }

  /** Revokes a requester: its grants go at once and its tokens stop working. */
  async revoke(id: number): Promise<void> {
    await call(this.owner, 'DELETE', `/api/requesters/${id}`);
  }

  async list(): Promise<{ id: number; name: string; role: string; grants: { action: string; kind: string; field: string; entity: number | null }[] }[]> {
    return ((await call(this.owner, 'GET', '/api/requesters')) as { requesters: never[] }).requesters;
  }
}

/**
 * What a host needs of a Reality's engine for one folder: the engine messages of the protocol,
 * answered under the folder's own requester. `EngineRelay` gives it over the engine's HTTP API; a
 * socket to a server that holds the engine gives it as well (`engine-socket.ts`).
 */
export interface EnginePort {
  query(query: string): Promise<QueryResult>;
  entity(id: number): Promise<unknown>;
  describe(): Promise<unknown>;
  request(request: EngineRequest): Promise<unknown>;
  forecast(ask: ForecastAsk): Promise<unknown>;
  history(entity: number, kind: string, field: string): Promise<unknown>;
  /**
   * Undoes the folder's own last request (1.14), with what the named systems did in answer, keeping everyone else's
   * changes; `undone` is false where the folder has made no request to undo since the port opened or its last undo.
   * Absent on a port that cannot undo.
   */
  undo?(systems?: string[]): Promise<UndoResult>;
  subscribe(id: string, query: string, onRows: (r: Rows) => void): Promise<void>;
  unsubscribe(id: string): void;
  onTick(listener: ((tick: number, now: number) => void) | null): void;
  close(): void;
}

/** What an undo of a folder's own last request did (1.14): whether there was one, and the engine's report of it. */
export interface UndoResult {
  undone: boolean;
  /** The changes put back, as the engine reports them. */
  reverted?: unknown;
  /** Values changed again by someone else since, kept as they are. */
  kept?: unknown;
}

/**
 * A folder's way to the engine, held by the host. Each method is one of the engine messages of
 * the protocol (`protocol.ts`), answered under the folder's own requester.
 */
/** How long a subscription waits for its first answer before it is taken as made: an engine under load answers late, and does answer. */
const FIRST_ANSWER_MS = 10_000;

export class EngineRelay implements EnginePort {
  private socket: WebSocketLike | null = null;
  private opening: Promise<WebSocketLike> | null = null;
  private readonly subs = new Map<string, { query: string; onRows: (r: Rows) => void }>();
  /** Subscriptions whose first answer has not come: told that it came, or why the engine refused. */
  private readonly firsts = new Map<string, (refused?: string) => void>();
  private tickListener: ((tick: number, now: number) => void) | null = null;

  constructor(private readonly ep: EngineEndpoint) {}

  query(query: string): Promise<QueryResult> {
    return call(this.ep, 'POST', '/api/query', { query }) as Promise<QueryResult>;
  }
  entity(id: number): Promise<unknown> {
    return call(this.ep, 'GET', `/api/entity/${id}`);
  }
  describe(): Promise<unknown> {
    return call(this.ep, 'GET', '/api/describe');
  }
  /** Where the engine's history stood before the folder's last request, for its undo (1.14); null where there is none to undo. */
  private lastRequestAt: number | null = null;

  async request(request: EngineRequest): Promise<unknown> {
    const parsed = EngineRequest.parse(request);
    const { settle, ...body } = parsed;
    if (settle) return this.settle(body);
    // The history's length before the request, read first: the request is applied at the end of a later tick, so its entries
    // and anything its systems did in answer come after this point.
    const before = await this.entries().catch(() => null);
    const answer = await call(this.ep, 'POST', '/api/request', body);
    this.lastRequestAt = before;
    return answer;
  }
  /**
   * Files a request, if it carries commands, and settles the Reality at once (1.17): the engine's `POST /api/settle`, with the
   * request as its body, answers what applied and which settling systems ran, with `settled` true. An engine before settling
   * (emergence-engine-rs 2dcaa97) has no such route: the commands are then filed as a plain request and the answer says
   * `settled: false`, so the page lets time run to see what comes of them.
   */
  private async settle(body: Omit<EngineRequest, 'settle'>): Promise<unknown> {
    const filing = body.commands.length > 0;
    const before = filing ? await this.entries().catch(() => null) : null;
    try {
      const answer = await call(this.ep, 'POST', '/api/settle', filing ? body : undefined);
      if (filing) this.lastRequestAt = before;
      return { ...(answer && typeof answer === 'object' ? answer : {}), settled: true };
    } catch (e) {
      if (!(e instanceof EngineRefusal) || (e.status !== 404 && e.status !== 405)) throw e;
    }
    if (!filing) return { settled: false };
    const answer = await call(this.ep, 'POST', '/api/request', body);
    this.lastRequestAt = before;
    return { ...(answer && typeof answer === 'object' ? answer : {}), settled: false };
  }
  /** Undoes the folder's last request, with what the named systems did in answer (1.14). */
  async undo(systems: string[] = []): Promise<UndoResult> {
    const since = this.lastRequestAt;
    if (since === null) return { undone: false };
    const r = (await call(this.ep, 'POST', '/api/undo', { since, systems })) as { reverted?: unknown; kept?: unknown } | null;
    this.lastRequestAt = null;
    return { undone: true, ...(r?.reverted !== undefined ? { reverted: r.reverted } : {}), ...(r?.kept !== undefined ? { kept: r.kept } : {}) };
  }
  private async entries(): Promise<number | null> {
    const s = (await call(this.ep, 'GET', '/api/state')) as { entries?: unknown } | null;
    return typeof s?.entries === 'number' && Number.isInteger(s.entries) && s.entries >= 0 ? s.entries : null;
  }
  forecast(ask: ForecastAsk): Promise<unknown> {
    return call(this.ep, 'POST', '/api/forecast', ForecastAsk.parse(ask));
  }
  history(entity: number, kind: string, field: string): Promise<unknown> {
    const q = new URLSearchParams({ entity: String(entity), kind, field });
    return call(this.ep, 'GET', `/api/history?${q}`);
  }

  /** Calls `onTick` on every tick while any subscription is open. */
  onTick(listener: ((tick: number, now: number) => void) | null): void {
    this.tickListener = listener;
  }

  /**
   * Subscribes to a query: the first rows at once, then what is added and removed after each tick. A query the engine
   * cannot answer is refused with its reason; it was sent, gave nothing, and nobody was told (command-center #575).
   */
  async subscribe(id: string, query: string, onRows: (r: Rows) => void): Promise<void> {
    this.subs.set(id, { query, onRows });
    const ws = await this.open();
    await new Promise<void>((resolve, reject) => {
      const done = () => { clearTimeout(late); this.firsts.delete(id); };
      const late = setTimeout(() => { done(); resolve(); }, FIRST_ANSWER_MS);
      this.firsts.set(id, (refused) => { done(); if (refused === undefined) return resolve(); this.unsubscribe(id); reject(new EngineRefusal(400, [refused])); });
      ws.send(JSON.stringify({ subscribe: { id, query } }));
    });
  }

  unsubscribe(id: string): void {
    this.subs.delete(id);
    if (this.socket && this.socket.readyState === 1) this.socket.send(JSON.stringify({ unsubscribe: { id } }));
    if (this.subs.size === 0) this.close();
  }

  close(): void {
    this.subs.clear();
    this.socket?.close();
    this.socket = null;
    this.opening = null;
  }

  private open(): Promise<WebSocketLike> {
    if (this.socket && this.socket.readyState === 1) return Promise.resolve(this.socket);
    if (this.opening) return this.opening;
    const Ctor = this.ep.WebSocket ?? (globalThis as unknown as { WebSocket?: new (url: string) => WebSocketLike }).WebSocket;
    if (!Ctor) return Promise.reject(new Error('this platform has no WebSocket; pass one in the endpoint'));
    const url = this.ep.url.replace(/^http/, 'ws').replace(/\/$/, '') + `/api/live?token=${encodeURIComponent(this.ep.token)}`;
    this.opening = new Promise((resolve, reject) => {
      const ws = new Ctor(url);
      ws.onopen = () => {
        this.socket = ws;
        resolve(ws);
      };
      ws.onerror = (e) => reject(e instanceof Error ? e : new Error('the live feed could not open'));
      ws.onclose = () => {
        if (this.socket === ws) this.socket = null;
        this.opening = null;
      };
      ws.onmessage = (e) => {
        let m: { type?: string; id?: string; message?: string; columns?: string[]; added?: Value[][]; removed?: Value[][]; tick?: number; now?: number };
        try {
          m = JSON.parse(String(e.data));
        } catch {
          return;
        }
        if (m.type === 'tick' && this.tickListener) this.tickListener(m.tick ?? 0, m.now ?? 0);
        if (m.type === 'rows' && m.id) { this.subs.get(m.id)?.onRows({ id: m.id, columns: m.columns ?? [], added: m.added ?? [], removed: m.removed ?? [] }); this.firsts.get(m.id)?.(); }
        if (m.type === 'error' && m.id) this.firsts.get(m.id)?.(m.message ?? 'the engine could not answer this query');
      };
    });
    return this.opening;
  }
}
