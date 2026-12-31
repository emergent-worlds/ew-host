/**
 * The structure contract, 1.0 (H6): a folder of kind `structure` carries its manifest and
 * `structure.json`, which the Emergence Engine reads (the files and host contract page,
 * Sections 2 and 7). A structure says what a kind of thing must have, built only from the
 * engine's material: component, relationship and layer kinds, each with a description, and the
 * systems that keep them, in the rule language or sandboxed code.
 *
 * The host checks the outer shape and the namespace, so a broken structure is refused before it
 * reaches a Reality. The engine makes the deep checks when it loads: a rule that does not
 * compile, a kind that belongs to another structure, a requirement that is missing.
 */
import { z } from 'zod';
import semver from 'semver';

const Version = z.string().refine((v) => semver.valid(v) !== null, 'a version is semver, such as 1.0.0');
const Range = z.string().refine((r) => semver.validRange(r) !== null, 'a range is a semver range, such as ^1');

/** A value type as the engine names it: bool, int, float, text, entity, cell, cells, shape, any, list<T>, optional<T>. */
const SCALARS = ['bool', 'int', 'float', 'text', 'entity', 'cell', 'cells', 'shape', 'any'];
export function isValueType(t: unknown): boolean {
  if (typeof t === 'string') return SCALARS.includes(t.toLowerCase());
  if (t && typeof t === 'object' && !Array.isArray(t)) {
    const entries = Object.entries(t as Record<string, unknown>);
    if (entries.length !== 1) return false;
    const [key, inner] = entries[0]!;
    return (key.toLowerCase() === 'list' || key.toLowerCase() === 'optional') && isValueType(inner);
  }
  return false;
}

export const FieldDef = z
  .object({
    name: z.string().regex(/^[a-z][a-z0-9_]*$/, 'a field name is lower case with underscores'),
    type: z.unknown().refine(isValueType, 'a field type is one the engine knows, such as int, text or { "list": "entity" }'),
    description: z.string().min(1, 'every field has a description'),
    // The engine takes a default as a tagged value alone, and refuses a structure that gives a plain one as it is loaded.
    default: z.unknown().optional().refine((d) => d === undefined || (!!d && typeof d === 'object' && !Array.isArray(d) && typeof (d as { t?: unknown }).t === 'string'), 'a default is written with its type, such as { "t": "int", "v": 3 } or { "t": "nothing" }'),
    min: z.number().optional(),
    max: z.number().optional(),
  })
  .passthrough()
  .superRefine((f, ctx) => { const fault = defaultFault(f); if (fault) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['default'], message: fault }); });

/** What is wrong with a field's default beside its type or its bounds. A default out of bounds is refused as the structure is loaded, with words about a saved Reality (command-center #575). */
export function defaultFault(f: { name?: string; type?: unknown; default?: unknown; min?: number; max?: number }): string | undefined {
  const d = f.default as { t?: unknown; v?: unknown } | undefined;
  if (!d || typeof d !== 'object' || typeof d.t !== 'string' || d.t === 'nothing') return undefined;
  const type = typeof f.type === 'string' ? f.type.toLowerCase() : undefined;
  if (type && type !== 'any' && d.t !== type && !(type === 'float' && d.t === 'int')) return `the default of ${f.name} is a value of type ${d.t}, and the field is of type ${type}`;
  if (typeof d.v !== 'number') return undefined;
  if (f.min !== undefined && d.v < f.min) return `the default of ${f.name} is ${d.v}, below its least value, ${f.min}`;
  if (f.max !== undefined && d.v > f.max) return `the default of ${f.name} is ${d.v}, above its greatest value, ${f.max}`;
  return undefined;
}

export const KindDef = z
  .object({
    id: z.string().regex(/^[a-z][a-z0-9_-]*:[a-z0-9_.-]+$/, 'a kind is namespace:name'),
    description: z.string().min(1, 'every kind has a description'),
    fields: z.array(FieldDef).default([]),
  })
  .passthrough();

export const SystemDef = z
  .object({
    name: z.string().regex(/^[a-z][a-z0-9_-]*$/, 'a system has a local name, such as ageing'),
    description: z.string().min(1, 'every system has a description'),
    every: z.number().int().positive().optional(),
    budget: z.number().int().positive().optional(),
    rules: z.union([z.string(), z.array(z.string())]).optional(),
    code: z.unknown().optional(),
  })
  .passthrough()
  .refine((s) => s.rules !== undefined || s.code !== undefined, 'a system has rules or sandboxed code');

export const Requirement = z.object({ name: z.string().regex(/^[a-z][a-z0-9_-]*:[a-z0-9_.-]+$/), version: Range }).strict();

export const Migration = z
  .object({
    from: Range,
    /** The structure the kinds come from, where they move here from another. */
    structure: z.string().regex(/^[a-z][a-z0-9_-]*:[a-z0-9_.-]+$/).optional(),
    rename_kinds: z.array(z.tuple([z.string(), z.string()])).default([]),
    rename_fields: z.array(z.tuple([z.string(), z.string(), z.string()])).default([]),
  })
  .strict();

export const StructureFile = z
  .object({
    name: z.string().regex(/^[a-z][a-z0-9_-]*:[a-z0-9_.-]+$/, 'a structure is named in its namespace, such as ew:place'),
    version: Version,
    description: z.string().min(1, 'a structure has a description'),
    requires: z.array(Requirement).default([]),
    components: z.array(KindDef).default([]),
    relationships: z.array(KindDef).default([]),
    layers: z.array(KindDef).default([]),
    systems: z.array(SystemDef).default([]),
    snaps: z.array(z.string()).default([]),
    migrations: z.array(Migration).default([]),
  })
  .passthrough()
  .superRefine((s, ctx) => {
    const ns = s.name.split(':')[0]!;
    const seen = new Set<string>();
    (['components', 'relationships', 'layers'] as const).forEach((group) =>
      s[group].forEach((k, i) => {
        if (k.id.split(':')[0] !== ns) ctx.addIssue({ code: z.ZodIssueCode.custom, path: [group, i, 'id'], message: `the kind ${k.id} is outside the structure's namespace ${ns}:` });
        if (seen.has(k.id)) ctx.addIssue({ code: z.ZodIssueCode.custom, path: [group, i, 'id'], message: `the kind ${k.id} is declared twice` });
        seen.add(k.id);
      }),
    );
    const systems = new Set<string>();
    s.systems.forEach((sys, i) => {
      if (systems.has(sys.name)) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['systems', i, 'name'], message: `the system ${sys.name} is declared twice` });
      systems.add(sys.name);
    });
    if (s.requires.some((r) => r.name === s.name)) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['requires'], message: 'a structure does not require itself' });
  });
export type StructureFile = z.infer<typeof StructureFile>;

/** Reads `structure.json` text, and checks it against its manifest's name and version when given. */
export function readStructure(text: string, manifest?: { name: string; version: string }): { valid: true; structure: StructureFile } | { valid: false; issues: { path: string; message: string }[] } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    return { valid: false, issues: [{ path: '', message: `structure.json is not JSON: ${(e as Error).message}` }] };
  }
  const parsed = StructureFile.safeParse(raw);
  if (!parsed.success) return { valid: false, issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) };
  const issues: { path: string; message: string }[] = [];
  if (manifest && manifest.name !== parsed.data.name) issues.push({ path: 'name', message: `the manifest names ${manifest.name}, the structure ${parsed.data.name}` });
  if (manifest && manifest.version !== parsed.data.version) issues.push({ path: 'version', message: `the manifest is version ${manifest.version}, the structure ${parsed.data.version}` });
  return issues.length ? { valid: false, issues } : { valid: true, structure: parsed.data };
}
