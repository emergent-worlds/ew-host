/**
 * The page's side of contract 1.0: what a pack's or module's screens use to reach the host and,
 * through it, the engine. `connectHost` waits for the host's hello and returns a connection
 * whose methods are the protocol's requests (`protocol.ts`).
 */
import { HOST_CONTRACT, HostMessage, hostSpeaks, PROTOCOL_VERSION, STATUS_LINE_MAX, type AgentDecision, type AgentProjection, type CopyRecord, type Display, type Filler, type Person, type TunnelAbout, type FolderMessage, type FrameInsets, type Hello, type TunnelDescription, type TunnelTurn } from './protocol.js';
import type { EngineRequest, ForecastAsk, QueryResult, Value } from './engine.js';
import { refusalError } from './refusal.js';
import type { Transport } from './transport.js';

type DOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
type Outgoing = DOmit<Extract<FolderMessage, { id: number }>, 'ew' | 'id'>;

export interface HostConnection {
  readonly hello: Hello;
  query(query: string): Promise<QueryResult>;
  entity(id: number): Promise<unknown>;
  describe(): Promise<unknown>;
  /** Changes the Reality. `as` (1.21) names a module that fills a slot, in whose name and rights the change is made. */
  request(request: EngineRequest, as?: string): Promise<unknown>;
  forecast(ask: ForecastAsk): Promise<unknown>;
  history(entity: number, kind: string, field: string): Promise<unknown>;
  /**
   * Undoes the page's own last change to the engine (1.14), with what the named systems did in answer to it, keeping
   * everyone else's: a map's last stroke taken back. `undone` is false where there was no change of the page's to undo.
   * A host before 1.14 cannot, so the connection refuses there with why.
   */
  undo(systems?: string[]): Promise<{ undone: boolean; reverted?: unknown; kept?: unknown }>;
  /** Subscribes to a query; `onRows` has the first rows, then what is added and removed after each tick. Returns the unsubscriber. */
  subscribe(query: string, onRows: (rows: { columns: string[]; added: Value[][]; removed: Value[][] }) => void): Promise<() => void>;
  onTick(listener: (tick: number, now: number) => void): () => void;
  readFile(path: string): Promise<string>;
  writeFile(path: string, data: string): Promise<void>;
  listFiles(prefix: string): Promise<string[]>;
  prefs(): Promise<Record<string, unknown>>;
  setPrefs(prefs: Record<string, unknown>): Promise<void>;
  /**
   * Asks for a credited copy of the Reality. `version` (1.11) names a saved version of it to copy, such as a save the page
   * named; a host before 1.11 cannot copy from a save, so the connection refuses one there rather than copy the Reality as
   * it stands.
   */
  copy(name?: string, folder?: string, version?: string): Promise<CopyRecord>;
  /**
   * Sends a message to a tunnel; `onOutput` streams its reply until `done`. `typed` is the literal line the person typed,
   * contained in `text`, which the host checks as their own words (1.10); a host before 1.10 is sent the message without it.
   */
  tell(tunnel: string, text: string, onOutput: (text: string, done: boolean, turn?: TunnelTurn) => void, typed?: string, about?: TunnelAbout): Promise<void>;
  /**
   * The tunnels the page may talk to, each with its job, model and route (1.13). A host before 1.13 cannot say, so the
   * connection refuses there with why.
   */
  describeTunnels(): Promise<TunnelDescription[]>;
  /**
   * Who the person at this page is, to this Reality alone (1.22): `id` stays the same on every device and after every
   * pause, so that a seat they left is theirs when they come back. Null from a host that cannot say.
   */
  person(): Promise<Person | null>;
  /** The modules that fill the page's slots, each slot's in the person's order (1.21). None from a host before it. */
  fillers(): Promise<Filler[]>;
  /** Keeps what the person chose for a slot: these modules, in this order, and none of the others (1.21). */
  chooseFillers(slot: string, items: string[]): Promise<void>;
  /** Text of an answer to a call that stands in the Reality, as it is written (1.21), by its `ew:asking` and the part's name. */
  onSaid(listener: (asking: number, part: string, text: string, done: boolean) => void): () => void;
  image(job: string, prompt: string, width: number, height: number): Promise<{ data: string; mime: string }>;
  /**
   * Opens an App surface. `text` (1.13) is what the terminal agent's input begins with; a host before 1.13 opens the terminal
   * without it.
   */
  open(surface: 'agent' | 'menu' | 'library' | 'settings' | 'pleroma' | 'copies', item?: string, text?: string): Promise<void>;
  /**
   * Sends a line from play to the terminal agent, in system mode or as a change the person asks for (1.13): `onOutput` streams
   * its reply, and the answer is the whole reply with any decision it asks, and since 1.15 a what-if's projection
   * (`projection`, X11). A host before 1.13 refuses with why.
   */
  agent(text: string, mode: 'system' | 'change', onOutput?: (text: string, done: boolean, decision?: AgentDecision) => void): Promise<{ text: string; decision?: AgentDecision; projection?: AgentProjection }>;
  /** Answers a decision the terminal agent asked, by the proposal or card it names (1.13): the agent's reply. */
  answer(proposal: string, choice: string, note?: string): Promise<{ text: string; decision?: AgentDecision }>;
  /** Offers the person a file to save where they choose: its name, and its bytes in base64. */
  exportFile(name: string, data: string): Promise<void>;
  /**
   * Saves the Reality now under a name the person sees among its saves, and answers with the saved version (1.9). A host
   * that keeps no saves for its pages refuses it, as a host before 1.9 does.
   */
  save(name: string): Promise<{ version: string }>;
  /**
   * Reports counts of play for the meter, with no text (1.10): deltas since the last report, or a cumulative snapshot.
   * Nothing is sent to a host before 1.10, which keeps no meter for a page.
   */
  meter(counts: Record<string, number>): void;
  /**
   * Gives the Reality's status line, at most 140 characters, and the day it reached (1.12): the App shows it wherever the
   * Reality is named. A host before 1.12 keeps no line from a page, so nothing is sent there.
   */
  status(line: string, day?: number): Promise<void>;
  /**
   * Stops a tunnel's reply in flight (1.12): the `tell` that asked for it fails as stopped. Answers whether a reply was in
   * flight; a host before 1.12 cannot stop one, so the connection refuses there with why.
   */
  stop(tunnel: string): Promise<boolean>;
  /** The page's preferences, changed outside the page (1.12), as when the terminal agent moves a panel for the person. */
  onPrefs(listener: (prefs: Record<string, unknown>) => void): () => void;
  onDisplay(listener: (d: Display) => void): () => void;
  onFrame(listener: (f: FrameInsets) => void): () => void;
  onQuit(listener: () => void): () => void;
  close(): void;
}

export function connectHost(transport: Transport, timeoutMs = 30_000): Promise<HostConnection> {
  return new Promise((resolve, reject) => {
    let nextId = 1;
    let sub = 1;
    const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
    const rows = new Map<string, (r: { columns: string[]; added: Value[][]; removed: Value[][] }) => void>();
    const outputs = new Map<string, (text: string, done: boolean, turn?: TunnelTurn) => void>();
    // The terminal agent's reply to a line from play, as it streams (1.13): one line at a time.
    let agentOutput: ((text: string, done: boolean, decision?: AgentDecision) => void) | null = null;
    const listeners = { tick: new Set<(t: number, n: number) => void>(), display: new Set<(d: Display) => void>(), frame: new Set<(f: FrameInsets) => void>(), quit: new Set<() => void>(), prefs: new Set<(p: Record<string, unknown>) => void>(), said: new Set<(asking: number, part: string, text: string, done: boolean) => void>() };
    let hello: Hello | null = null;
    const timer = setTimeout(() => reject(new Error('the host did not say hello')), timeoutMs);

    const call = (m: Outgoing): Promise<unknown> =>
      new Promise((res, rej) => {
        const id = nextId++;
        pending.set(id, { resolve: res, reject: rej });
        try {
          transport.send({ ew: PROTOCOL_VERSION, id, ...m });
        } catch (e) {
          pending.delete(id);
          rej(e as Error);
        }
      });
    const add = <T>(set: Set<T>, l: T) => (set.add(l), () => void set.delete(l));

    const off = transport.onMessage((raw) => {
      const parsed = HostMessage.safeParse(raw);
      if (!parsed.success) return;
      const m = parsed.data;
      switch (m.type) {
        case 'hello':
          if (hello) return;
          hello = m;
          clearTimeout(timer);
          // A host on 1.12 or later is told the page's contract, so it may send what a 1.12 page takes; an older host would
          // refuse the field, so it is told nothing.
          transport.send({ ew: PROTOCOL_VERSION, type: 'ready', ...(hostSpeaks(m, '1.12') ? { contract: HOST_CONTRACT } : {}) });
          resolve(connection(m));
          return;
        case 'reply': {
          const p = pending.get(m.reply_to);
          if (!p) return;
          pending.delete(m.reply_to);
          if (m.ok) p.resolve(m.result);
          else p.reject(refusalError({ error: m.error, code: m.code, detail: m.detail as never }, 'the host refused'));
          return;
        }
        case 'engine.rows':
          rows.get(m.sub)?.({ columns: m.columns, added: m.added, removed: m.removed });
          return;
        case 'engine.tick':
          listeners.tick.forEach((l) => l(m.tick, m.now));
          return;
        case 'tunnel.output':
          outputs.get(m.tunnel)?.(m.text, m.done, m.turn);
          if (m.done) outputs.delete(m.tunnel);
          return;
        case 'agent.output':
          agentOutput?.(m.text, m.done, m.decision);
          return;
        case 'display':
          listeners.display.forEach((l) => l(m.display));
          return;
        case 'frame':
          listeners.frame.forEach((l) => l(m.frame));
          return;
        case 'call.said':
          listeners.said.forEach((l) => l(m.asking, m.part, m.text, m.done));
          return;
        case 'prefs.changed':
          listeners.prefs.forEach((l) => l(m.prefs));
          return;
        case 'quit':
          listeners.quit.forEach((l) => l());
          close(new Error('the host asked the page to stop'));
          return;
      }
    });
    transport.onClose?.((e) => close(e));

    let closed = false;
    function close(error = new Error('the connection closed')) {
      if (closed) return;
      closed = true;
      off();
      clearTimeout(timer);
      for (const p of pending.values()) p.reject(error);
      pending.clear();
      if (!hello) reject(error);
    }

    function connection(h: Hello): HostConnection {
      return {
        hello: h,
        query: (query) => call({ type: 'engine.query', query }) as Promise<QueryResult>,
        entity: (entity) => call({ type: 'engine.entity', entity }),
        describe: () => call({ type: 'engine.describe' }),
        // A settling request (1.17) is sent only to a host that speaks it; an older one would refuse the whole message.
        request: (request, as) => {
          if (request.settle && !hostSpeaks(h, '1.17')) return Promise.reject(new Error('this App cannot settle the Reality from here; let time run to see what comes of the request'));
          return call({ type: 'engine.request', request, ...(as !== undefined && hostSpeaks(h, '1.21') ? { as } : {}) });
        },
        forecast: (forecast) => call({ type: 'engine.forecast', forecast }),
        history: (entity, kind, field) => call({ type: 'engine.history', entity, kind, field }),
        undo: async (systems) => {
          if (!hostSpeaks(h, '1.14')) throw new Error('this App cannot undo a change from here; update it, or ask the terminal agent to undo it');
          return (await call({ type: 'engine.undo', ...(systems?.length ? { systems } : {}) })) as { undone: boolean; reverted?: unknown; kept?: unknown };
        },
        subscribe: async (query, onRows) => {
          const id = `s${sub++}`;
          rows.set(id, onRows);
          try {
            await call({ type: 'engine.subscribe', sub: id, query });
          } catch (e) {
            rows.delete(id);
            throw e;
          }
          return () => {
            rows.delete(id);
            if (!closed) transport.send({ ew: PROTOCOL_VERSION, type: 'engine.unsubscribe', sub: id });
          };
        },
        onTick: (l) => add(listeners.tick, l),
        readFile: async (path) => ((await call({ type: 'file.read', path })) as { data: string }).data,
        writeFile: async (path, data) => void (await call({ type: 'file.write', path, data })),
        listFiles: async (prefix) => ((await call({ type: 'file.list', prefix })) as { paths: string[] }).paths,
        prefs: () => call({ type: 'prefs.get' }) as Promise<Record<string, unknown>>,
        setPrefs: async (prefs) => void (await call({ type: 'prefs.set', prefs })),
        copy: async (name, folder, version) => {
          if (version && !hostSpeaks(h, '1.11')) throw new Error('this App cannot start a copy from a save; update it to copy from one');
          return (await call({ type: 'copy.request', ...(name ? { name } : {}), ...(folder ? { folder } : {}), ...(version ? { version } : {}) })) as CopyRecord;
        },
        tell: async (tunnel, text, onOutput, typed, about) => {
          outputs.set(tunnel, onOutput);
          try {
            await call({ type: 'tunnel.send', tunnel, text, ...(typed && hostSpeaks(h, '1.10') ? { typed } : {}), ...(about && hostSpeaks(h, '1.19') ? { about } : {}) });
          } catch (e) {
            // Only this message's own listener goes: a newer message to the same tunnel may have set its own since, and
            // deleting that lost its reply (command-center #817 run 7, a line in Salt Harbor never answered).
            if (outputs.get(tunnel) === onOutput) outputs.delete(tunnel);
            throw e;
          }
        },
        describeTunnels: async () => {
          if (!hostSpeaks(h, '1.13')) throw new Error('this App cannot describe its tunnels; update it to see their models');
          return ((await call({ type: 'tunnel.describe' })) as { tunnels?: TunnelDescription[] } | undefined)?.tunnels ?? [];
        },
        person: async () => (hostSpeaks(h, '1.22') ? ((await call({ type: 'person.who' }).catch(() => undefined)) as { person?: Person } | undefined)?.person ?? null : null),
        fillers: async () => (hostSpeaks(h, '1.21') ? ((await call({ type: 'modules.fillers' })) as { fillers?: Filler[] } | undefined)?.fillers ?? [] : []),
        chooseFillers: async (slot, items) => void (await call({ type: 'modules.choose', slot, items })),
        onSaid: (l) => (listeners.said.add(l), () => void listeners.said.delete(l)),
        image: (job, prompt, width, height) => call({ type: 'image.request', job, prompt, width, height }) as Promise<{ data: string; mime: string }>,
        open: async (surface, item, text) => void (await call({ type: 'app.open', surface, ...(item ? { item } : {}), ...(text && surface === 'agent' && hostSpeaks(h, '1.13') ? { text } : {}) })),
        agent: async (text, mode, onOutput) => {
          if (!hostSpeaks(h, '1.13')) throw new Error('this App cannot take a line for the terminal agent from play; update it, or open the terminal');
          agentOutput = onOutput ?? null;
          try {
            return (await call({ type: 'agent.send', text, mode })) as { text: string; decision?: AgentDecision; projection?: AgentProjection };
          } finally {
            if (agentOutput === onOutput) agentOutput = null;
          }
        },
        answer: async (proposal, choice, note) => {
          if (!hostSpeaks(h, '1.13')) throw new Error('this App cannot take an answer from play; update it, or answer in the terminal');
          return (await call({ type: 'decision.answer', proposal, choice, ...(note ? { note } : {}) })) as { text: string; decision?: AgentDecision };
        },
        exportFile: async (name, data) => void (await call({ type: 'file.export', name, data })),
        save: async (name) => {
          const version = ((await call({ type: 'save.request', name })) as { version?: unknown } | undefined)?.version;
          if (typeof version !== 'string' || !version) throw new Error('the host answered the save with no version');
          return { version };
        },
        meter: (counts) => {
          if (closed || !hostSpeaks(h, '1.10')) return;
          try {
            transport.send({ ew: PROTOCOL_VERSION, type: 'meter', counts });
          } catch {
            /* A transport that has gone cannot be told. */
          }
        },
        status: async (line, day) => {
          if (closed || !hostSpeaks(h, '1.12')) return;
          await call({ type: 'status.set', line: line.slice(0, STATUS_LINE_MAX), ...(day !== undefined && Number.isSafeInteger(day) && day >= 0 ? { day } : {}) });
        },
        stop: async (tunnel) => {
          if (!hostSpeaks(h, '1.12')) throw new Error('this App cannot stop a reply; update it to stop one');
          return !!((await call({ type: 'tunnel.stop', tunnel })) as { stopped?: unknown } | undefined)?.stopped;
        },
        onPrefs: (l) => add(listeners.prefs, l),
        onDisplay: (l) => add(listeners.display, l),
        onFrame: (l) => add(listeners.frame, l),
        onQuit: (l) => add(listeners.quit, l),
        close: () => close(),
      };
    }
  });
}
