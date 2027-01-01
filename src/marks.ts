/**
 * Whether pieces work together, contract 1.0 (H14; the files and host contract page, Section 7):
 * works, may work, won't work, as a mod menu shows it (decided 2026-10-12). Read from the engine
 * range, the structures a piece requires, the pack and modules it uses, and the grants it
 * declares. Other engines are not checked; they are listed for information (D7).
 *
 * Alongside the mark, the grants a piece declares are read for review (Section 10): writing kinds
 * outside its own namespace, or reaching the network, is marked for human review before listing.
 */
import semver from 'semver';
import type { Manifest } from './manifest.js';
import type { FolderContract } from './contract.js';

export type Mark = 'works' | 'may work' | "won't work";

export interface MarkContext {
  /** The engine version the Reality runs. */
  engine: string;
  /** The structures present, by name and version. */
  structures: Record<string, string>;
  /** The packs and modules present, by reference and version. */
  items: Record<string, string>;
  /** The slots each of them gives, where its contract was read: by name, and one with a version by "name version" as well. One left out is not judged. */
  gives?: Record<string, string[]>;
}

export interface Marked {
  mark: Mark;
  /** Why it is not "works": what is missing, out of range or unconfirmed. */
  reasons: string[];
  /** Grants that need human review before the Pleroma lists the piece. */
  review: string[];
}

const fits = (version: string, range: string) => semver.satisfies(version, range, { includePrerelease: true });
const bare = (ref: string) => ref.replace(/^@[^/]+\//, '');

/** The namespaces a piece may write without review: its owner's, and `ew` for the platform's own. */
export function ownNamespaces(m: Manifest, extra: string[] = []): string[] {
  const owner = m.owner.slice(1);
  return [owner, ...(m.owner === '@emergentworlds' ? ['ew'] : []), ...extra];
}

export function reviewOf(m: Manifest, contract?: FolderContract, namespaces: string[] = ownNamespaces(m)): string[] {
  const out: string[] = [];
  const grants = [...(m.asks?.grants ?? []).map((g) => ({ g, who: m.name })), ...(contract?.tunnels ?? []).flatMap((t) => t.grants.map((g) => ({ g, who: `${m.name}/${t.name}` })))];
  for (const { g, who } of grants) {
    if (g.action === 'read') continue;
    if (g.kind === '*') out.push(`${who} may ${g.action} every kind`);
    else if (!namespaces.includes(g.kind.split(':')[0]!)) out.push(`${who} may ${g.action} ${g.kind}, outside its own kinds`);
  }
  for (const host of m.asks?.network ?? []) out.push(`${m.name} reaches ${host}`);
  return out;
}

/**
 * The slots a contract fills that their giver, present and read, does not give. Such a module is loaded and never shown:
 * a slot's name written wrong was said by no check (command-center #575).
 */
export function slotsNotGiven(contract: FolderContract | undefined, gives: Record<string, string[]> | undefined): string[] {
  return (contract?.fills ?? []).flatMap(({ giver, slot, version }) => {
    if (giver === undefined) {
      const any = Object.values(gives ?? {});
      return !any.length || any.some((g) => g.includes(`${slot} ${version}`)) ? [] : [`fills the slot ${slot} in its form ${version}, which nothing in this Reality gives, so nothing of it is shown`];
    }
    const there = gives?.[giver] ?? gives?.[bare(giver)];
    return !there || there.includes(slot) ? [] : [`fills the slot ${slot} of ${giver}, which gives no slot of that name, so nothing of it is shown: ${there.length ? `it gives ${there.join(', ')}` : 'it gives none'}`];
  });
}

export function markOf(m: Manifest, ctx: MarkContext, contract?: FolderContract): Marked {
  const wont: string[] = [];
  const may: string[] = [];
  if (m.engine !== undefined && !fits(ctx.engine, m.engine)) wont.push(`needs the Emergence Engine ${m.engine}; this Reality runs ${ctx.engine}`);
  for (const [ref, range] of Object.entries(m.structures)) {
    const have = ctx.structures[ref] ?? ctx.structures[bare(ref)];
    if (have === undefined) wont.push(`needs the structure ${ref} ${range}, which is missing`);
    else if (!fits(have, range)) wont.push(`needs the structure ${ref} ${range}; this Reality has ${have}`);
  }
  for (const [ref, range] of Object.entries(m.uses)) {
    const have = ctx.items[ref] ?? ctx.items[bare(ref)];
    if (have === undefined) wont.push(`uses ${ref} ${range}, which is missing`);
    else if (!fits(have, range)) wont.push(`uses ${ref} ${range}; this Reality has ${have}`);
  }
  const declared = new Set((contract?.tunnels ?? []).map((t) => t.name));
  for (const t of m.asks?.models?.tunnels ?? []) if (!declared.has(t)) wont.push(`names the tunnel ${t}, which its contract does not declare`);
  for (const f of contract?.fills ?? []) {
    const giver = f.giver;
    if (giver === undefined) continue;
    if (ctx.items[giver] === undefined && ctx.items[bare(giver)] === undefined) may.push(`fills the slot ${f.slot} of ${giver}, which is not present`);
  }
  may.push(...slotsNotGiven(contract, ctx.gives));
  if (m.engine === undefined && m.kind !== 'assets') may.push('names no engine range');
  const mark: Mark = wont.length ? "won't work" : may.length ? 'may work' : 'works';
  return { mark, reasons: [...wont, ...may], review: reviewOf(m, contract) };
}
