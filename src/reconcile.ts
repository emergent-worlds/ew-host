/**
 * Reconciliation, contract 1.0 (H15; D7; the files and host contract page, Section 9). When a
 * maker publishes an update, nothing is merged into a person's Reality on its own. The platform
 * keeps the item's published form apart from its form in the Reality, shows the difference part
 * by part, and the person takes what they want, with the terminal agent reconciling. A structure
 * that is a template and one that exists once in a Reality are reconciled the same way.
 *
 * These are the shared types: the agent computes the difference, the App shows it, and the
 * platform keeps the published forms.
 */
import { z } from 'zod';
import semver from 'semver';

/** Who changed a part since the form the Reality took: the maker, the person, or both. */
export const Who = z.enum(['maker', 'person', 'both']);
export type Who = z.infer<typeof Who>;

/** What the person does with a part: take the maker's, keep their own, or reconcile the two. */
export const Choice = z.enum(['take', 'keep', 'reconcile']);
export type Choice = z.infer<typeof Choice>;

/** An item as the Reality took it, or as it is now published (`ew:item` in the Reality's Provenance). */
export const ItemForm = z.object({
  name: z.string().min(1),
  kind: z.enum(['engine', 'structure', 'reality', 'assets', 'pack', 'module']),
  version: z.string().min(1),
  author: z.string().min(1),
  /** The published form as JSON: a structure's definition, or the setup of starting content. Empty for the engine. */
  form: z.string(),
});
export type ItemForm = z.infer<typeof ItemForm>;

/** One part of the difference between the form taken, the form now published, and the Reality's own. */
export const Part = z.object({
  /** Stable within one difference, such as `system:happen` or `field:harbormaster:ew:metadata:body`. */
  id: z.string().min(1),
  /** What the person reads: the thing or the piece of the structure, and what changed. */
  label: z.string().min(1),
  who: Who,
  change: z.enum(['changed', 'added', 'removed']),
  base: z.unknown().optional(),
  theirs: z.unknown().optional(),
  mine: z.unknown().optional(),
  /** Take for a maker's change, keep for the person's own, reconcile for a conflict. */
  choice: Choice,
});
export type Part = z.infer<typeof Part>;

/** The person's decision for each part they did not leave at its default, or a value the agent wrote to reconcile. */
export const Decisions = z.record(z.union([Choice, z.object({ value: z.unknown() })]));
export type Decisions = z.infer<typeof Decisions>;

/** The default choice for a part, from who changed it. */
export function defaultChoice(who: Who): Choice {
  return who === 'maker' ? 'take' : who === 'person' ? 'keep' : 'reconcile';
}

/**
 * The version a Reality records for an item once it has reconciled an update: the maker's
 * version when it took everything, and `x.y.z+local.n` when it kept any part of its own.
 */
export function reconciledVersion(theirs: string, keptOwn: boolean, n = 1): string {
  const v = semver.parse(theirs);
  if (!keptOwn) return theirs;
  const core = v ? `${v.major}.${v.minor}.${v.patch}${v.prerelease.length ? '-' + v.prerelease.join('.') : ''}` : theirs;
  return `${core}+local.${n}`;
}
