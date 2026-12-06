/**
 * The check before listing, contract 1.0 (H16; D7; the files and host contract page, Section 10).
 * Every structure, pack and module is loaded into a throwaway copy of a Reality, run for a span
 * of ticks, and checked for refusals, errors, and any reach beyond its declared grants, before
 * the Pleroma lists it. A piece asking for wide permissions also gets human review (`marks.ts`).
 *
 * These are the shapes of the check's request and result. The platform runs it (#733); Studio
 * runs the same check while a piece is made (#731).
 */
import { z } from 'zod';

export const ListingCheckRequest = z
  .object({
    item: z.string().min(1),
    version: z.string().min(1),
    /** The Reality the copy is made from; absent means a bare Reality with only what the item requires. */
    reality: z.string().optional(),
    ticks: z.number().int().positive().max(100_000),
  })
  .strict();
export type ListingCheckRequest = z.infer<typeof ListingCheckRequest>;

export const ListingFinding = z.object({
  kind: z.enum(['load', 'refusal', 'error', 'reach']),
  /** What the engine said, as the person reads it. */
  message: z.string().min(1),
  tick: z.number().int().nonnegative().optional(),
});
export type ListingFinding = z.infer<typeof ListingFinding>;

export const ListingCheckResult = z
  .object({
    item: z.string(),
    version: z.string(),
    reality: z.string(),
    /** Ticks the copy actually ran; fewer than asked means it stopped on a finding. */
    ran: z.number().int().nonnegative(),
    asked: z.number().int().positive(),
    findings: z.array(ListingFinding),
    /** Grants that need human review, from the item's manifest and contract. */
    review: z.array(z.string()),
  })
  .strict();
export type ListingCheckResult = z.infer<typeof ListingCheckResult>;

/** What the result means for listing: refused on any finding; held for review when grants are wide; otherwise listed. */
export function verdict(r: ListingCheckResult): 'refused' | 'review' | 'listed' {
  if (r.findings.length > 0 || r.ran < r.asked) return 'refused';
  return r.review.length > 0 ? 'review' : 'listed';
}
