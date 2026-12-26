/**
 * A tunnel's requests put into the shape the engine reads before its host's runner sends them (command-center #817 run 8,
 * rounds 3 and 4; moved from the App's `src/frame/engine2-commands.ts` under command-center #894 so every page host shapes
 * them alike). The agent's `repairCommands` puts each command in the engine's shape and types every value as the field it
 * fills from the Reality's own kinds (`engine.describe`, read by the agent's `kindsOf`). This package depends on no agent,
 * so both come in from the host. What cannot be read is left as written.
 */

/** How long the Reality's kinds are kept before they are read again: a structure added in play adds kinds. */
export const KINDS_KEPT_MS = 30_000;

/** The engine as shaping reaches it: its description, and the request it shapes. */
export interface ShapedEngineBase { describe(): Promise<unknown>; request(commands: object[], ...rest: never[]): Promise<unknown> }

/** The agent's shaping: the Reality's kinds from its description, and a list of commands repaired against them. */
export interface CommandShaping<Kinds extends { has(kind: string): boolean }> {
  kindsOf(description: unknown): Kinds;
  /** Kinds for a description that cannot be read. */
  none(): Kinds;
  repair(commands: unknown[], kinds: Kinds): unknown[];
}

/**
 * The engine a tunnel runs on, its requests put into the engine's shape first. The Reality's kinds are read once and kept
 * a short while, and read again when a request names a kind not among them.
 */
export function shapedEngine<E extends object, Kinds extends { has(kind: string): boolean }>(engine: E, shaping: CommandShaping<Kinds>, now: () => number = () => Date.now()): E {
  const base = engine as unknown as ShapedEngineBase;
  let kept: { at: number; kinds: Promise<Kinds> } | undefined;
  const read = () => {
    const kinds = Promise.resolve().then(() => base.describe()).then((d) => shaping.kindsOf(d), () => shaping.none());
    kept = { at: now(), kinds };
    return kinds;
  };
  const kindsFor = async (commands: unknown[]): Promise<Kinds> => {
    if (!kept || now() - kept.at > KINDS_KEPT_MS) return read();
    const kinds = await kept.kinds;
    const named = (list: unknown[]): string[] => list.flatMap((c) => {
      const x = c as Record<string, unknown> | null;
      return !x || typeof x !== 'object' ? [] : [...(typeof x.kind === 'string' ? [x.kind] : []), ...(Array.isArray(x.then) ? named(x.then) : [])];
    });
    return named(commands).every((k) => kinds.has(k)) ? kinds : read();
  };
  return new Proxy(engine, {
    get(target, prop, receiver) {
      if (prop === 'request') {
        return async (commands: unknown[], ...rest: unknown[]) => (target as unknown as { request(c: unknown[], ...r: unknown[]): Promise<unknown> }).request(shaping.repair(commands, await kindsFor(commands)), ...rest);
      }
      const v = Reflect.get(target, prop, receiver) as unknown;
      return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(target) : v;
    },
  });
}
