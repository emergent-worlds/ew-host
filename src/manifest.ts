/**
 * The manifest, contract 1.0: `manifest.json` at the root of every folder, the only thing the
 * platform reads to know what a folder is (the files and host contract page, Section 4).
 *
 * Under the settled layers (D6, D7) every Reality runs on the Emergence Engine. A folder names
 * the range of engine versions it works with, the structures it needs, the pack and modules it
 * uses, and other engines it carries for information only. What it asks of the host is in
 * `asks` (Section 6); a pack's or module's tunnels and slots are in its `contract.json`.
 */
import { z } from 'zod';
import semver from 'semver';

/* ---------- Names ---------- */

/** An owner: a person or an organization, by handle (Section 4). */
export const OwnerHandle = z.string().regex(/^@[a-z0-9][a-z0-9_-]{0,38}$/, 'an owner is an @handle');
export type OwnerHandle = z.infer<typeof OwnerHandle>;

/**
 * An item's name as other folders refer to it. A structure's name carries its namespace
 * (`ew:place`); a pack, module or Reality has a plain name (`map-globe`, `salt-harbor`).
 */
export const ItemName = z.string().regex(/^[a-z0-9][a-z0-9._:-]{0,99}$/, 'an item name is lower case: letters, digits, and . _ : -');

/**
 * A reference in `uses` or `structures`: an item's name, or `@owner/name` to name its owner.
 * A bare name resolves first among the folder's owner's items, then among the platform's own.
 */
export const ItemRef = z.union([
  ItemName,
  z.string().regex(/^@[a-z0-9][a-z0-9_-]{0,38}\/[a-z0-9][a-z0-9._:-]{0,99}$/, 'an owned reference is @owner/name'),
]);
export type ItemRef = z.infer<typeof ItemRef>;

const SemverVersion = z.string().refine((v) => semver.valid(v) !== null, 'a version is semver, such as 1.0.0');
const SemverRange = z.string().refine((r) => semver.validRange(r) !== null, 'a range is a semver range, such as ^1');

/* ---------- Kinds ---------- */

/** The kinds the platform acts on (Section 4). Another word is kept and not acted on. */
export const KINDS = ['reality', 'pack', 'module', 'structure', 'assets'] as const;
export type KnownKind = (typeof KINDS)[number];
export const Kind = z.string().regex(/^[a-z][a-z0-9-]{0,39}$/);
export const isKnownKind = (kind: string): kind is KnownKind => (KINDS as readonly string[]).includes(kind);

/* ---------- Lineage and terms (Section 12) ---------- */

/** How a part was taken from its source. */
export const DerivationHow = z.enum(['fork', 'copy', 'apply']);

/** One entry of `derived_from`: a folder at a version, or a registered property, the whole or a named part. */
export const Derivation = z.object({
  source: z.union([
    z.string().regex(/^(@[a-z0-9][a-z0-9_-]{0,38}\/)?[a-z0-9][a-z0-9._:-]{0,99}@[^@\s]+$/, 'a source is name@version or @owner/name@version'),
    z.string().regex(/^property:[A-Za-z0-9_-]{1,64}$/, 'a registered property is property:<id>'),
  ]),
  part: z.string().min(1).default('*'),
  how: DerivationHow,
});
export type Derivation = z.infer<typeof Derivation>;

/** What others may do with a folder. The Emergence Engine itself is used and never derived from (D7). */
export const Terms = z.object({
  mode: z.enum(['block', 'track', 'monetize']).default('track'),
  /** The share a derived work pays when monetized, 0 to 1; a fork pays 25 percent unless set (PV11). */
  share: z.number().min(0).max(1).optional(),
  credit: z.string().max(200).optional(),
  forks: z.boolean().default(true),
  licensees: z.array(OwnerHandle).default([]),
  /** A one-time price in Inspiration; absent means free (PV14). */
  price: z.number().int().min(0).optional(),
  maturity_ceiling: z.enum(['general', 'mild', 'moderate', 'restricted']).optional(),
  themes_not_allowed: z.array(z.string()).default([]),
});
export type Terms = z.infer<typeof Terms>;

/* ---------- Other engines (Section 3; H7) ---------- */

/**
 * Another engine a pack or module carries, such as a renderer for a globe in 3D. Listed on the
 * carrying item for information, with a link to its site; never resolved or downloaded (D7).
 */
export const OtherEngine = z.object({
  name: z.string().min(1).max(100),
  version: z.string().min(1).max(50).optional(),
  licence: z.string().min(1).max(100),
  site: z.string().url(),
  does: z.string().min(1).max(300),
});
export type OtherEngine = z.infer<typeof OtherEngine>;

/* ---------- The entry (Section 4) ---------- */

/** A system an installed build can be made for. */
export const BuildTarget = z.enum(['windows-x64', 'macos-arm64', 'macos-x64', 'linux-x64', 'server']);
export type BuildTarget = z.infer<typeof BuildTarget>;
const installedPath = (path: string) =>
  !!path &&
  path.length <= 512 &&
  /^[\x20-\x7e]+$/.test(path) &&
  !/[\\:*?"<>|%#]/.test(path) &&
  path.split('/').every((p) => !!p && p !== '.' && p !== '..' && !/[. ]$/.test(p) && !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(p));

/**
 * How a folder is shown: a page the App draws in its frame, builds that install on a computer,
 * or both. The engine runs every Reality with no screen, so 1.0 has no headless module.
 */
export const Entry = z
  .object({
    web: z.string().min(1).optional(),
    installs: z.record(BuildTarget, z.string().min(1)).optional(),
    /** A checked installed server can pair this private protocol with its licensed web page. */
    playerProjection: z.literal('ew.remote-player.v1').optional(),
    /** Exact own-tree executable for every installed target. */
    executables: z.record(BuildTarget, z.string().min(1)).optional(),
  })
  .refine((e) => e.web !== undefined || e.installs !== undefined, 'an entry names a page, builds that install, or both')
  .superRefine((entry, ctx) => {
    if (entry.playerProjection && (!entry.web || !entry.installs?.server))
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['playerProjection'], message: 'installed player projection needs a web page and a server build' });
    if (entry.executables === undefined) return;
    const targets = Object.keys(entry.installs ?? {});
    const declared = Object.keys(entry.executables);
    const prefixes = Object.values(entry.installs ?? {});
    const folded = prefixes.map((p) => p.toLowerCase());
    if (
      !targets.length ||
      targets.length !== declared.length ||
      targets.some((t) => !Object.hasOwn(entry.executables!, t)) ||
      prefixes.some((p) => !installedPath(p)) ||
      folded.some((p, i) => folded.some((q, j) => i !== j && (p === q || p.startsWith(q + '/'))))
    ) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['executables'], message: 'executables name exactly the installed targets with confined non-overlapping prefixes' });
      return;
    }
    for (const [target, path] of Object.entries(entry.executables))
      if (!installedPath(path) || !path.startsWith(entry.installs![target as BuildTarget]! + '/'))
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['executables', target], message: 'the executable is a confined own-tree path within its target prefix' });
  });
export type Entry = z.infer<typeof Entry>;

/* ---------- The asks (Section 6) ---------- */

/** Where a folder draws. */
export const SurfaceAsk = z.enum(['none', 'full', 'panel', 'window']);
/** What reaches a folder. */
export const InputKind = z.enum(['text', 'pointer', 'keys', 'touch']);

/** What a grant lets a requester do, as the engine's gateway checks it. */
export const GrantAction = z.enum(['read', 'write', 'spawn', 'despawn']);
export type GrantAction = z.infer<typeof GrantAction>;

/** A component or relationship kind, or `*` for every kind. */
const KindName = z.union([z.literal('*'), z.string().regex(/^[a-z][a-z0-9_-]*:[a-z0-9_.-]+$/, 'a kind is namespace:name, such as ew:place')]);

/**
 * A grant on the engine (Section 6): an action, a kind, optionally one field and one thing.
 * The host makes a requester for the folder with exactly these grants; the engine checks each
 * request when it is sent and again when it is applied, and records it under the folder's name.
 */
export const Grant = z
  .object({
    action: GrantAction,
    kind: KindName,
    field: z.string().min(1).max(100).default('*'),
    /** One thing in a Reality. Meaningful only for a Reality's own pages, whose things are known. */
    entity: z.number().int().nonnegative().optional(),
  })
  .strict();
export type Grant = z.infer<typeof Grant>;

/** A name a folder gives a tunnel or an image job. */
export const JobName = z.string().regex(/^[a-z][a-z0-9_.-]{0,63}$/);

/**
 * What a folder asks of the host. An ask left out is not granted. The terminal agent over play
 * is in every Reality and needs no ask (D7); `agent` asks for it inside the folder as well.
 */
export const Asks = z
  .object({
    surface: SurfaceAsk.default('none'),
    input: z.array(InputKind).default([]),
    grants: z.array(Grant).default([]),
    /**
     * Model calls for the tunnels it runs, each declared in its contract, and its image jobs.
     * No folder names a model or a provider; the person's settings choose (decided 2026-10-15).
     */
    models: z
      .object({
        tunnels: z.array(JobName).default([]),
        image_jobs: z.array(JobName).default([]),
        pictures: z.enum(['optional', 'needed']).default('optional'),
      })
      .optional(),
    /** The terminal agent inside the folder, as a terminal or an oracle. */
    agent: z.enum(['none', 'terminal', 'oracle']).default('none'),
    network: z.array(z.string().regex(/^[a-z0-9.-]+(:\d{1,5})?$/i, 'a host name, with an optional port')).default([]),
    /** Whether it may run with no screen, at the pace the owner sets (PV23). */
    while_away: z.boolean().default(false),
    /** The most people present at once: one unless set, at most 10 (PV24). */
    players: z.number().int().min(1).max(10).default(1),
  })
  .strict();
export type Asks = z.infer<typeof Asks>;

/* ---------- The manifest ---------- */

/** One item another goes well with, and why, in one line. */
export const GoesWith = z.object({ ref: ItemRef, why: z.string().max(200).default('') }).strict();
export type GoesWith = z.infer<typeof GoesWith>;

/** `requires_structures: ["ew:frame ^1"]`, written by the first engine 2 modules, read as `structures`. */
function normalize(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return raw;
  const m = { ...(raw as Record<string, unknown>) };
  const listed = m.requires_structures;
  if (Array.isArray(listed) && m.structures === undefined) {
    const structures: Record<string, string> = {};
    for (const entry of listed) {
      if (typeof entry !== 'string') return raw;
      const [name, range = '*'] = entry.trim().split(/\s+/, 2);
      if (name) structures[name] = range;
    }
    m.structures = structures;
    delete m.requires_structures;
  }
  return m;
}

export const Manifest = z.preprocess(
  normalize,
  z
    .object({
      name: ItemName,
      kind: Kind,
      description: z.string().max(2000).default(''),
      version: SemverVersion,
      owner: OwnerHandle,
      /** The range of Emergence Engine versions it works with, such as ^2. */
      engine: SemverRange.optional(),
      /** The pack and modules it uses, by reference and range. */
      uses: z.record(ItemRef, SemverRange).default({}),
      /** The structures it needs, by name and range; the engine checks each as it loads. */
      structures: z.record(ItemRef, SemverRange).default({}),
      /** Other engines it carries, for information (H7). */
      engines: z.array(OtherEngine).default([]),
      derived_from: z.array(Derivation).default([]),
      terms: Terms.default({}),
      entry: Entry.optional(),
      asks: Asks.optional(),
      tags: z.array(z.string().regex(/^[a-z0-9][a-z0-9 -]{0,39}$/)).max(20).default([]),
      /**
       * What it goes well with: other items its maker recommends beside it, each with a reason of one line. It asks for
       * nothing: what an item cannot do without is in `uses` and `structures`.
       */
      goes_with: z.array(GoesWith).max(40).optional(),
    })
    .strict()
    .superRefine((m, ctx) => {
      const issue = (path: (string | number)[], message: string) => ctx.addIssue({ code: z.ZodIssueCode.custom, path, message });
      if (isKnownKind(m.kind) && m.kind !== 'assets' && m.engine === undefined) issue(['engine'], 'a reality, pack, module or structure names the engine versions it works with, such as ^2');
      if (m.engine !== undefined && semver.validRange(m.engine) && !semver.intersects(m.engine, '>=2.0.0-0')) issue(['engine'], 'contract 1.0 is for the Emergence Engine 2 and later; engine 1 folders keep contract 0.3');
      if (m.kind === 'structure') {
        if (m.asks) issue(['asks'], 'a structure runs inside the engine and makes no asks');
        if (m.entry) issue(['entry'], 'a structure has no entry');
        if (m.engines.length) issue(['engines'], 'a structure carries no other engine');
        if (!m.name.includes(':')) issue(['name'], 'a structure is named in its namespace, such as ew:place');
      }
      const goes = (m.goes_with ?? []).map((g) => g.ref);
      if (new Set(goes).size !== goes.length) issue(['goes_with'], 'an item is named once');
      if (goes.includes(m.name) || goes.includes(`${m.owner}/${m.name}`)) issue(['goes_with'], 'an item does not go with itself');
      if (m.engines.length && m.kind !== 'pack' && m.kind !== 'module') issue(['engines'], 'only a pack or a module carries other engines (Section 3)');
      if (m.asks && m.kind === 'assets') issue(['asks'], 'a set of assets makes no asks');
    }),
);
export type Manifest = z.infer<typeof Manifest>;

/** The result of reading a manifest: a manifest is stored even when invalid, flagged. */
export type ReadResult = { valid: true; manifest: Manifest } | { valid: false; issues: { path: string; message: string }[] };

/** Reads `manifest.json` text. Never throws on bad input. */
export function readManifest(text: string): ReadResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    return { valid: false, issues: [{ path: '', message: `manifest.json is not JSON: ${(e as Error).message}` }] };
  }
  const parsed = Manifest.safeParse(raw);
  if (parsed.success) return { valid: true, manifest: parsed.data };
  return { valid: false, issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) };
}

/**
 * The tags the platform reads from a manifest rather than the maker choosing them (Section 4):
 * the pack it uses, the engines it carries, and whether it installs on a computer.
 * `kindOf` maps a used item to its kind, since the manifest names items, not kinds.
 */
export function readTags(m: Manifest, kindOf: (ref: string) => string | undefined): string[] {
  const tags: string[] = [];
  for (const ref of Object.keys(m.uses)) if (kindOf(ref) === 'pack') tags.push(`uses ${ref}`);
  for (const e of m.engines) tags.push(`carries ${e.name}`);
  if (m.entry?.installs && Object.keys(m.entry.installs).length > 0) tags.push('installs on your computer');
  return tags;
}
