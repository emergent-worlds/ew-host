/**
 * The contract of a pack or module, 1.0: `contract.json` beside its manifest (H8, H9, H11).
 *
 * A pack is a complete experience built on structures: its screens and the tunnels it runs.
 * A module adds to a pack and is its own Pleroma item; a module may give slots of its own, so
 * the map module hosts the galaxy, globe, region and city map modules (D6; #682). Slot names
 * are chosen by whoever gives them. A tunnel is a continuing language-model session with its
 * own building context, which acts after each message or event (D6); the host runs it as a
 * requester of its own, so its changes are recorded under its name and can be reverted alone.
 */
import { z } from 'zod';
import { Grant, ItemRef, JobName } from './manifest.js';

/** A path to a file inside the folder: relative, no leading slash, no `..`. */
export const FolderPath = z
  .string()
  .min(1)
  .max(512)
  .refine((p) => !p.startsWith('/') && !p.split('/').includes('..'), 'a path inside the folder');

export const SlotName = z.string().regex(/^[a-z][a-z0-9-]{0,39}$/, 'a slot name is lower case with hyphens');

/** Which form of a slot is meant: what a filler is given and answers can change, and then the number goes up. */
export const SlotVersion = z.number().int().min(1).max(999);

/** A slot this folder gives others to fill: a pack gives `map`, and any module that fills `map` in that form fits. */
export const GivenSlot = z
  .object({
    name: SlotName,
    /** The form in which it is called. One without belongs to this folder alone, and is filled by naming it. */
    version: SlotVersion.optional(),
    description: z.string().min(1).max(500),
    /** Whether one module or several fill it at once. */
    takes: z.enum(['one', 'many']).default('one'),
  })
  .strict();

/**
 * A slot this one fills: in whatever folder gives it, by its name and the form it is called in (command-center #575), or in
 * one folder alone, which is named. The first is for what fits any pack, such as a map or a sound.
 */
export const FilledSlot = z
  .object({ giver: ItemRef.optional(), slot: SlotName, version: SlotVersion.optional() })
  .strict()
  .refine((f) => f.giver !== undefined || f.version !== undefined, 'name the version of the slot, as { "slot": "map", "version": 1 }, or the giver whose slot it is');

/** Whether a slot that is given is the one that is filled. */
export const fits = (given: { name: string; version?: number | undefined }, filled: { slot: string; version?: number | undefined }): boolean => given.name === filled.slot && (filled.version === undefined || given.version === filled.version);

/** The slots that a contract gives, as the marks read them (`MarkContext.gives`): by name, and one with a version by both. */
export const givenNames = (contract: { gives: readonly { name: string; version?: number | undefined }[] } | undefined): string[] => (contract?.gives ?? []).flatMap((g) => (g.version === undefined ? [g.name] : [g.name, `${g.name} ${g.version}`]));

/** What wakes a tunnel. */
export const ActsOn = z
  .object({
    /** The person's messages addressed to it in play. */
    messages: z.boolean().default(false),
    /** New records of these kinds, such as ew:occurrence. */
    events: z.array(z.string().regex(/^[a-z][a-z0-9_-]*:[a-z0-9_.-]+$/)).default([]),
    /** A cadence in the Reality's minutes. A tunnel never holds the clock. */
    every: z.number().int().positive().optional(),
  })
  .strict()
  .refine((a) => a.messages || a.events.length > 0 || a.every !== undefined, 'a tunnel acts on messages, events or a cadence');

/** A tunnel a pack or module runs (Section 8; H11). */
export const TunnelDecl = z
  .object({
    name: JobName,
    description: z.string().min(1).max(1000),
    acts_on: ActsOn,
    /** The kinds it builds its context from; `*` for all it may read. */
    reads: z.array(z.string().min(1)).default(['*']),
    /** What it may change, as the host grants its requester. Reading is granted by `reads`. */
    grants: z.array(Grant).default([]),
    /** Whether it keeps memory across its calls, in the Reality. */
    memory: z.boolean().default(true),
    /** The model it recommends, as a catalogue id; the person's settings choose, and this is only the recommendation. */
    recommends: z.string().min(1).max(200).optional(),
    image_jobs: z.array(JobName).default([]),
  })
  .strict()
  .superRefine((t, ctx) => {
    t.grants.forEach((g, i) => {
      if (g.action === 'read') ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['grants', i], message: 'a tunnel reads through `reads`; its grants are what it may change' });
    });
  });
export type TunnelDecl = z.infer<typeof TunnelDecl>;

/** The check every structure, pack and module passes on a throwaway copy before listing (H16). */
export const CheckDecl = z
  .object({
    /** The Reality the check loads the item into; absent means a bare Reality with only what the item requires. */
    reality: ItemRef.optional(),
    /** How many ticks the copy runs. */
    ticks: z.number().int().positive().max(100_000).default(1440),
  })
  .strict();

export const FolderContract = z
  .object({
    /** The ES module the App loads for the folder's screens: a pack's page, a module's slot fillers. */
    module: FolderPath.optional(),
    gives: z.array(GivenSlot).default([]),
    fills: z.array(FilledSlot).default([]),
    tunnels: z.array(TunnelDecl).default([]),
    /** The files it keeps in a Reality's folder, by prefix, in a form its documents describe. */
    keeps: z.array(z.object({ prefix: z.string().min(1).max(512), description: z.string().max(500) }).strict()).default([]),
    check: CheckDecl.default({}),
  })
  .strict()
  .superRefine((c, ctx) => {
    const names = new Set<string>();
    c.tunnels.forEach((t, i) => {
      if (names.has(t.name)) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['tunnels', i, 'name'], message: `the tunnel ${t.name} is declared twice` });
      names.add(t.name);
    });
    const slots = new Set<string>();
    c.gives.forEach((s, i) => {
      if (slots.has(s.name)) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['gives', i, 'name'], message: `the slot ${s.name} is given twice` });
      slots.add(s.name);
    });
  });
export type FolderContract = z.infer<typeof FolderContract>;

/** Reads `contract.json` text. Never throws on bad input. */
export function readContract(text: string): { valid: true; contract: FolderContract } | { valid: false; issues: { path: string; message: string }[] } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    return { valid: false, issues: [{ path: '', message: `contract.json is not JSON: ${(e as Error).message}` }] };
  }
  const parsed = FolderContract.safeParse(raw);
  if (parsed.success) return { valid: true, contract: parsed.data };
  return { valid: false, issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) };
}
