/**
 * The host's side of contract 1.0: one bridge per running folder page, over any transport. It
 * validates every message, refuses any ask the folder's manifest and contract do not make, sends
 * engine messages through the folder's own relay, and correlates requests with replies.
 *
 * The host gives nothing beyond the asks (Section 6). Where the engine is concerned, the grants
 * themselves are enforced by the engine on the folder's requester; the bridge refuses early what
 * no grant could allow, so a page learns at once that it asked for something it never declared.
 */
import { agentProjection, FolderMessage, HOST_CONTRACT, HostMessage, PROTOCOL_VERSION, speaks, type AgentDecision, type TunnelAbout, type CopyRecord, type Display, type FolderType, type FrameInsets, type Hello, type Filler, type Person, type TunnelDescription, type TunnelTurn } from './protocol.js';
import type { Manifest } from './manifest.js';
import type { FolderContract } from './contract.js';
import { EngineRefusal, type EnginePort, type Rows } from './engine.js';
import { HostRefusal, refusalFields } from './refusal.js';
import type { Transport } from './transport.js';

type Of<T extends FolderType> = Extract<FolderMessage, { type: T }>;

/** What the host does beyond the engine. A missing handler refuses its message. */
export interface HostHandlers {
  ready?(): void;
  fileRead?(path: string): Promise<string>;
  fileWrite?(path: string, data: string): Promise<void>;
  fileList?(prefix: string): Promise<string[]>;
  prefsGet?(): Promise<Record<string, unknown>>;
  prefsSet?(prefs: Record<string, unknown>): Promise<void>;
  /** Makes a credited copy of the Reality for the person, of the saved version named (1.11) or as it stands, and opens it. */
  copy?(m: Of<'copy.request'>): Promise<CopyRecord>;
  /**
   * Sends the person's message to a tunnel; `output` streams its reply to the page. `typed` (1.10) is the literal line
   * the person typed, contained in `text`, for the host to check as the person's own words before the tunnel has it; it
   * is absent for a page's own note and from a page before 1.10.
   */
  tunnelSend?(tunnel: string, text: string, output: (text: string, done: boolean, turn?: TunnelTurn) => void, typed?: string, about?: TunnelAbout): Promise<void>;
  /**
   * The tunnels the page may talk to, each with its job, model and route (1.13; command-center #688, stage L): the pack's,
   * and the Reality's own with the pack tunnel whose reach each runs with.
   */
  tunnelDescribe?(): Promise<TunnelDescription[]>;
  /**
   * Who the person at this page is (1.22; command-center #575): a word that is the same for them in this Reality on every
   * device and after every pause, and says nothing of them elsewhere, and the name that the others at the table see.
   */
  person?(): Promise<Person>;
  /** The modules of the Reality that fill the page's slots, each slot's in the order the person chose (1.21; command-center #575). */
  fillers?(): Promise<Filler[]>;
  /** What the person chose for a slot: these, in this order, and none of the others. */
  chooseFillers?(slot: string, items: string[]): Promise<void>;
  /** The engine in the name of a module that fills a slot, held to what that module may do; nothing where it is not in use. */
  engineOf?(item: string): Promise<{ request(request: Of<'engine.request'>['request']): Promise<unknown> } | undefined>;
  /**
   * A line from play to the terminal agent, in the same chat as the terminal (1.13; command-center #688, stage N): `output`
   * streams its reply, and the handler answers with the whole reply and any decision it asks.
   */
  agentSend?(text: string, mode: 'system' | 'change', output: (text: string, done: boolean, decision?: AgentDecision) => void): Promise<{ text: string; decision?: AgentDecision; projection?: unknown }>;
  /**
   * The person's answer to a decision the terminal agent asked, by the proposal or card it names (1.13): the agent makes,
   * plans again or drops the proposal, and the handler answers with its reply. A stale decision is refused.
   */
  decisionAnswer?(proposal: string, choice: string, note?: string): Promise<{ text: string; decision?: AgentDecision }>;
  /**
   * The Reality's own tunnels the page may also talk to (1.8; command-center #688, audit #793 theme 1): tunnels a person
   * added to the Reality, kept in its own files, which the host runs with the reach of one of the pack's tunnels.
   */
  ownTunnels?(): string[];
  image?(m: Of<'image.request'>): Promise<{ data: string; mime: string }>;
  open?(m: Of<'app.open'>): Promise<void>;
  pick?(m: Of<'file.pick'>): Promise<{ name: string; data: string } | null>;
  /** Offers the person the page's file to save where they choose; its data is the file's bytes in base64. */
  exportFile?(m: Of<'file.export'>): Promise<void>;
  /**
   * Saves the Reality now under the name given, which the person sees among its saves, and answers with the saved
   * version (1.9; command-center #688, stage G): a play page names a save where a scene closes.
   */
  save?(name: string): Promise<{ version: string }>;
  /** The page's counts of play for the meter, with no text (1.10; command-center #797). A host without it ignores them. */
  meter?(counts: Record<string, number>): void;
  /**
   * The Reality's status line and the day it reached (1.12; command-center #688, stage K), which the host keeps where the App
   * shows the Reality's name: the play session's heartbeat, its saves, the menu and the terminal.
   */
  status?(line: string, day?: number): void | Promise<void>;
  /**
   * Stops the reply of one of the folder's tunnels in flight (1.12): the run is abandoned and the `tunnelSend` that asked for
   * it fails as stopped. Answers whether a reply was in flight.
   */
  tunnelStop?(tunnel: string): Promise<boolean>;
}

export interface BridgeOptions {
  manifest: Manifest;
  contract?: FolderContract;
  /** The folder's relay to the engine, under its own requester; absent means no engine messages. */
  engine?: EnginePort;
  handlers?: HostHandlers;
  reality: { name: string; version: string };
  display: Display;
  frame: FrameInsets;
  /** `host` where whatever runs the world wakes its tunnels (1.20, `play/turns.ts`). */
  turns?: 'host';
}

const refuse = (code: string, message: string) => new HostRefusal(code, message);

export class HostBridge {
  private readonly off: () => void;
  private readonly subs = new Set<string>();
  private closed = false;
  /** The contract the page reported in its ready (1.12), or null for a page before 1.12, which reports none. */
  private pageContract: string | null = null;

  constructor(
    private readonly transport: Transport,
    private readonly o: BridgeOptions,
  ) {
    this.off = transport.onMessage((raw) => void this.receive(raw));
    transport.onClose?.(() => this.close());
    if (o.engine) o.engine.onTick((tick, now) => this.send({ ew: PROTOCOL_VERSION, type: 'engine.tick', tick, now }));
    const asks = o.manifest.asks;
    const hello: Hello = {
      ew: PROTOCOL_VERSION,
      type: 'hello',
      reality: o.reality,
      folder: { name: o.manifest.name, version: o.manifest.version, kind: o.manifest.kind, contract: HOST_CONTRACT, ...(o.turns ? { turns: o.turns } : {}) },
      display: o.display,
      frame: o.frame,
      grants: asks?.grants ?? [],
      tunnels: this.talkable(),
      players: asks?.players ?? 1,
    };
    this.send(hello);
  }

  /** Tells the page the person's display settings changed. */
  display(display: Display): void {
    this.send({ ew: PROTOCOL_VERSION, type: 'display', display });
  }

  /** Tells the page the frame's fixed parts changed size. */
  frame(frame: FrameInsets): void {
    this.send({ ew: PROTOCOL_VERSION, type: 'frame', frame });
  }

  /**
   * Tells the page its preferences changed outside it (1.12), as when the terminal agent moves a panel for the person. A page
   * before 1.12 is told nothing, since it takes no such message; it reads the preferences when it next opens.
   */
  prefsChanged(prefs: Record<string, unknown>): boolean {
    if (!this.pageSpeaks('1.12')) return false;
    this.send({ ew: PROTOCOL_VERSION, type: 'prefs.changed', prefs });
    return true;
  }

  /** Gives the page a part of an answer as it is written (1.21): a call that stands in the Reality is being answered. */
  callSaid(asking: number, part: string, text: string, done: boolean): boolean {
    if (!this.pageSpeaks('1.21')) return false;
    this.send({ ew: PROTOCOL_VERSION, type: 'call.said', asking, part, text, done });
    return true;
  }

  /** Whether the page reported, in its ready, a contract of at least the given version (`major.minor`). */
  pageSpeaks(version: string): boolean {
    return speaks(this.pageContract ?? undefined, version);
  }

  /** Asks the page to stop; then closes. */
  quit(): void {
    this.send({ ew: PROTOCOL_VERSION, type: 'quit' });
    this.close();
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    for (const s of this.subs) this.o.engine?.unsubscribe(s);
    this.subs.clear();
    this.off();
  }

  /** The tunnels the page may talk to: named in the manifest, declared in the contract, acting on messages. */
  private talkable(): string[] {
    const named = new Set(this.o.manifest.asks?.models?.tunnels ?? []);
    const pack = (this.o.contract?.tunnels ?? []).filter((t) => named.has(t.name) && t.acts_on.messages).map((t) => t.name);
    // The Reality's own tunnels are asked for at each message, so one added while the page is open is reached at once.
    return [...pack, ...(this.o.handlers?.ownTunnels?.() ?? []).filter((t) => !pack.includes(t))];
  }

  private send(m: HostMessage): void {
    if (this.closed && m.type !== 'quit') return;
    try {
      this.transport.send(HostMessage.parse(m));
    } catch {
      /* A transport that has gone cannot be told. */
    }
  }

  private reply(id: number, result: unknown): void {
    this.send({ ew: PROTOCOL_VERSION, type: 'reply', reply_to: id, ok: true, result: result as never });
  }

  private fail(id: number, error: unknown): void {
    if (error instanceof EngineRefusal) {
      this.send({ ew: PROTOCOL_VERSION, type: 'reply', reply_to: id, ok: false, error: error.message, code: 'engine_refused', detail: { status: error.status, problems: error.problems } });
      return;
    }
    const f = refusalFields(error);
    this.send({ ew: PROTOCOL_VERSION, type: 'reply', reply_to: id, ok: false, error: f.error, ...(f.code ? { code: f.code } : {}), ...(f.detail ? { detail: f.detail } : {}) });
  }

  /** Whether the folder declared any grant with this action. */
  private granted(action: 'read' | 'change'): boolean {
    const grants = this.o.manifest.asks?.grants ?? [];
    return action === 'read' ? grants.some((g) => g.action === 'read') : grants.some((g) => g.action !== 'read');
  }

  private kept(path: string): boolean {
    return (this.o.contract?.keeps ?? []).some((k) => path.startsWith(k.prefix));
  }

  private async receive(raw: unknown): Promise<void> {
    if (this.closed) return;
    const parsed = FolderMessage.safeParse(raw);
    if (!parsed.success) {
      const id = (raw as { id?: unknown })?.id;
      if (typeof id === 'number') this.fail(id, refuse('malformed', parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')));
      return;
    }
    const m = parsed.data;
    if (m.type === 'ready') {
      this.pageContract = m.contract ?? null;
      return void this.o.handlers?.ready?.();
    }
    if (m.type === 'reply') return;
    if (m.type === 'meter') {
      try { this.o.handlers?.meter?.(m.counts); } catch { /* a meter that cannot count loses nothing of play */ }
      return;
    }
    if (m.type === 'engine.unsubscribe') {
      this.subs.delete(m.sub);
      this.o.engine?.unsubscribe(m.sub);
      return;
    }
    try {
      this.reply(m.id, await this.answer(m));
    } catch (e) {
      this.fail(m.id, e);
    }
  }

  private async answer(m: Exclude<FolderMessage, { type: 'ready' | 'reply' | 'engine.unsubscribe' | 'meter' }>): Promise<unknown> {
    const h = this.o.handlers ?? {};
    const asks = this.o.manifest.asks;
    const engine = () => {
      if (!this.o.engine) throw refuse('no_engine', 'this folder is not connected to an engine');
      return this.o.engine;
    };
    const missing = (what: string): never => {
      throw refuse('unavailable', `the host does not offer ${what} here`);
    };
    switch (m.type) {
      case 'engine.query':
      case 'engine.entity':
      case 'engine.describe':
      case 'engine.history':
      case 'engine.subscribe':
      case 'engine.forecast':
        if (!this.granted('read')) throw refuse('not_asked', 'the manifest asks for no grant to read the engine');
        if (m.type === 'engine.query') return engine().query(m.query);
        if (m.type === 'engine.entity') return engine().entity(m.entity);
        if (m.type === 'engine.describe') return engine().describe();
        if (m.type === 'engine.history') return engine().history(m.entity, m.kind, m.field);
        if (m.type === 'engine.forecast') return engine().forecast(m.forecast);
        this.subs.add(m.sub);
        await engine().subscribe(m.sub, m.query, (r: Rows) => this.send({ ew: PROTOCOL_VERSION, type: 'engine.rows', sub: r.id, columns: r.columns, added: r.added, removed: r.removed }));
        return { subscribed: m.sub };
      case 'engine.request':
        if (!this.granted('change')) throw refuse('not_asked', 'the manifest asks for no grant to change the engine');
        if (m.as !== undefined) {
          const own = await h.engineOf?.(m.as);
          if (!own) throw refuse('not_asked', `${m.as} is no module of this Reality that changes it`);
          return own.request(m.request);
        }
        return engine().request(m.request);
      case 'engine.undo': {
        if (!this.granted('change')) throw refuse('not_asked', 'the manifest asks for no grant to change the engine');
        const port = engine();
        if (!port.undo) return missing('an undo of the page’s own change');
        return port.undo(m.systems ?? []);
      }
      case 'file.read':
      case 'file.write':
        if (!this.kept(m.path)) throw refuse('not_kept', `the contract keeps no files under ${m.path}`);
        if (m.type === 'file.read') return h.fileRead ? { data: await h.fileRead(m.path) } : missing('its files');
        // A page may read the label where its contract keeps it, and write it nowhere: that would be to change what the Reality uses.
        if (/^[./]*manifest\.json$/i.test(m.path)) throw refuse('not_kept', 'a page does not write the Reality’s label');
        return h.fileWrite ? (await h.fileWrite(m.path, m.data), { written: m.path }) : missing('its files');
      case 'file.list':
        if (!this.kept(m.prefix)) throw refuse('not_kept', `the contract keeps no files under ${m.prefix}`);
        return h.fileList ? { paths: await h.fileList(m.prefix) } : missing('its files');
      case 'prefs.get':
        return h.prefsGet ? h.prefsGet() : missing('preferences');
      case 'prefs.set':
        return h.prefsSet ? (await h.prefsSet(m.prefs), { saved: true }) : missing('preferences');
      case 'copy.request':
        return h.copy ? h.copy(m) : missing('copies');
      case 'save.request': {
        if (!h.save) return missing('saves');
        const { version } = await h.save(m.name);
        return { version };
      }
      case 'status.set':
        // A status line is the page's to give; a host that keeps none takes it and does nothing.
        await h.status?.(m.line, m.day);
        return { set: true };
      case 'tunnel.stop':
        if (!this.talkable().includes(m.tunnel)) throw refuse('not_asked', `the folder runs no tunnel ${m.tunnel} that takes messages`);
        if (!h.tunnelStop) return missing('a way to stop a tunnel');
        return { stopped: await h.tunnelStop(m.tunnel) };
      case 'tunnel.describe': {
        if (!h.tunnelDescribe) return missing('a description of its tunnels');
        const talkable = this.talkable();
        return { tunnels: (await h.tunnelDescribe()).filter((t) => talkable.includes(t.name)) };
      }
      case 'person.who':
        if (!h.person) return missing('a way to say who is playing');
        return { person: await h.person() };
      case 'modules.fillers':
        if (!h.fillers) return missing('a way to find its modules');
        return { fillers: await h.fillers() };
      case 'modules.choose':
        if (!h.chooseFillers) return missing('a way to choose among its modules');
        await h.chooseFillers(m.slot, m.items);
        return { chosen: true };
      case 'agent.send': {
        if ((asks?.agent ?? 'none') === 'none') throw refuse('not_asked', 'the manifest asks for no terminal agent');
        if (!h.agentSend) return missing('the terminal agent');
        // The page is told of the reply as it streams only where it took 1.13's vocabulary; any page has the whole reply.
        const streams = this.pageSpeaks('1.13');
        const output = (text: string, done: boolean, decision?: AgentDecision) => {
          if (streams) this.send({ ew: PROTOCOL_VERSION, type: 'agent.output', text, done, ...(decision ? { decision } : {}) });
        };
        const reply = await h.agentSend(m.text, m.mode, output);
        // A what-if's projection goes to a page that took 1.15's vocabulary, as its findings only (X11).
        const { projection, ...rest } = reply;
        const p = this.pageSpeaks('1.15') ? agentProjection(projection) : undefined;
        return p ? { ...rest, projection: p } : rest;
      }
      case 'decision.answer':
        if ((asks?.agent ?? 'none') === 'none') throw refuse('not_asked', 'the manifest asks for no terminal agent');
        if (!h.decisionAnswer) return missing('the terminal agent');
        return h.decisionAnswer(m.proposal, m.choice, m.note);
      case 'tunnel.send': {
        if (!this.talkable().includes(m.tunnel)) throw refuse('not_asked', `the folder runs no tunnel ${m.tunnel} that takes messages`);
        // The person's line is checked as their own words, so it must be the line the tunnel receives (1.10).
        if (m.typed !== undefined && !m.text.includes(m.typed)) throw refuse('malformed', 'typed: the line the person typed is not in the message');
        if (!h.tunnelSend) return missing('tunnels');
        // The turn rides the last part only to a page that took 1.13's vocabulary; an older page would refuse the field.
        const turns = this.pageSpeaks('1.13');
        const output = (text: string, done: boolean, turn?: TunnelTurn) => this.send({ ew: PROTOCOL_VERSION, type: 'tunnel.output', tunnel: m.tunnel, text, done, ...(turn && done && turns ? { turn } : {}) });
        await (m.about ? h.tunnelSend(m.tunnel, m.text, output, m.typed, m.about) : m.typed === undefined ? h.tunnelSend(m.tunnel, m.text, output) : h.tunnelSend(m.tunnel, m.text, output, m.typed));
        return { sent: true };
      }
      case 'image.request': {
        const jobs = new Set([...(asks?.models?.image_jobs ?? []), ...(this.o.contract?.tunnels ?? []).flatMap((t) => t.image_jobs)]);
        if (!jobs.has(m.job)) throw refuse('not_asked', `the folder names no image job ${m.job}`);
        return h.image ? h.image(m) : missing('pictures');
      }
      case 'app.open':
      case 'file.pick':
      case 'file.export':
        if ((asks?.surface ?? 'none') === 'none') throw refuse('not_asked', 'a folder that draws nothing opens nothing');
        if (m.type === 'app.open') {
          if (m.text !== undefined && m.surface !== 'agent') throw refuse('malformed', 'text: only the terminal agent begins with a text');
          return h.open ? (await h.open(m), { opened: m.surface }) : missing('that surface');
        }
        if (m.type === 'file.pick') return h.pick ? h.pick(m) : missing('file dialogs');
        return h.exportFile ? (await h.exportFile(m), { exported: m.name }) : missing('file dialogs');
    }
  }
}
