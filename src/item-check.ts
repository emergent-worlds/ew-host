/**
 * The check of a module, a pack or a structure as it is written (command-center #575, gap A2): its manifest, its contract or
 * structure file, every file they name, and that each script reads as a module. It runs nothing. What it finds is said with
 * the file and, where there is one, the line, so that whoever writes the item mends it before it is saved. The check before
 * listing (`listing-check.ts`) is another and stays as it was.
 */
import semver from 'semver';
import { CONTENT_FILE, readContent } from './content.js';
import { readContract, type FolderContract } from './contract.js';
import { readManifest, type Manifest } from './manifest.js';
import { readStructure } from './structure.js';

export const ITEM_KINDS = ['module', 'pack', 'structure'] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];
export const isItemKind = (k: unknown): k is ItemKind => (ITEM_KINDS as readonly unknown[]).includes(k);

export interface ItemProblem { path: string; line?: number; message: string }
/** What a reader of scripts says of one: where it does not read, or whether it has a default export. */
export interface ScriptRead { problem?: { line: number; message: string }; exportsDefault: boolean; imports?: readonly string[] }
export interface ItemCheck { problems: ItemProblem[]; manifest?: Manifest; contract?: FolderContract }

/** The text a structure, a pack or a module is explained by: shown on its page, searched, and read by an assistant. */
export const GUIDE_FILE = 'guide.md';
/** The rows a structure comes with, where it is incomplete without any: they go into a world once, as it is first added. */
export const STARTING_FILE = 'starting.json';
export interface StartingRows { things: { id: string; components: Record<string, unknown> }[]; links: { kind: string; from: string; to: string; fields?: Record<string, unknown> }[] }

/** Reads `starting.json`: things under names of their own, and links between those things alone. */
export function readStarting(text: string): { valid: true; rows: StartingRows } | { valid: false; issues: string[] } {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch (e) { return { valid: false, issues: [`it is not JSON: ${(e as Error).message}`] }; }
  const o = raw as { things?: unknown; links?: unknown } | null, issues: string[] = [];
  const plain = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
  if (!plain(raw) || !Array.isArray(o!.things) || (o!.links !== undefined && !Array.isArray(o!.links))) return { valid: false, issues: ['it holds { "things": [...], "links": [...] }'] };
  const ids = new Set<string>();
  for (const [i, t] of (o!.things as unknown[]).entries()) {
    if (!plain(t) || typeof t.id !== 'string' || !t.id || !plain(t.components)) { issues.push(`things.${i}: a thing has an id and components`); continue; }
    if (ids.has(t.id)) issues.push(`things.${i}: ${t.id} is there twice`);
    ids.add(t.id);
  }
  for (const [i, l] of ((o!.links ?? []) as unknown[]).entries()) {
    if (!plain(l) || typeof l.kind !== 'string' || typeof l.from !== 'string' || typeof l.to !== 'string') { issues.push(`links.${i}: a link has a kind, from and to`); continue; }
    for (const end of [l.from, l.to]) if (!ids.has(end)) issues.push(`links.${i}: there is no thing ${end} in this file`);
  }
  return issues.length ? { valid: false, issues } : { valid: true, rows: { things: o!.things, links: o!.links ?? [] } as StartingRows };
}

/**
 * What its maker says one should have, so that any assistant can look a world over by it: sentences, each with a question in
 * the rule language whose every answer is a thing that falls short of it (command-center #575, step A2).
 */
export const CHECKS_FILE = 'checks.json';
export interface StructureCheck {
  /** What one should have, as a whole sentence a person can read. */
  says: string;
  /** A query in the rule language. Its first value is the thing that falls short; what follows is told beside it, its name first. */
  ask: string;
}
const MOST_CHECKS = 60;

/** Reads `checks.json`: a list of { "says", "ask" }. Whether each question compiles is the engine's to say. */
export function readChecks(text: string): { valid: true; checks: StructureCheck[] } | { valid: false; issues: string[] } {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch (e) { return { valid: false, issues: [`it is not JSON: ${(e as Error).message}`] }; }
  if (!Array.isArray(raw)) return { valid: false, issues: ['it holds a list of { "says": "...", "ask": "..." }'] };
  const issues = raw.length > MOST_CHECKS ? [`it holds ${raw.length} checks, and at most ${MOST_CHECKS} are read`] : [];
  const seen = new Set<string>();
  for (const [i, c] of (raw as unknown[]).entries()) {
    const o = c as { says?: unknown; ask?: unknown } | null;
    if (!o || typeof o !== 'object' || typeof o.says !== 'string' || !o.says.trim() || typeof o.ask !== 'string' || !o.ask.trim()) { issues.push(`${i}: a check has says, a sentence, and ask, a question`); continue; }
    if (o.says.length > 400 || o.ask.length > 2000) issues.push(`${i}: says is at most 400 characters and ask at most 2,000`);
    if (!/^[A-Z]/.test(o.says.trim()) || !/[.!?]$/.test(o.says.trim())) issues.push(`${i}: says is a whole sentence, from a capital to its stop`);
    if (seen.has(o.says)) issues.push(`${i}: the same is said twice`);
    seen.add(o.says);
  }
  return issues.length ? { valid: false, issues } : { valid: true, checks: (raw as StructureCheck[]).map(({ says, ask }) => ({ says, ask })) };
}

const SCRIPT = /\.m?js$/;
const inside = (from: string, to: string): string | null => {
  const parts = from.split('/').slice(0, -1);
  for (const p of to.split(/[?#]/)[0]!.split('/')) if (p === '..') { if (!parts.length) return null; parts.pop(); } else if (p && p !== '.') parts.push(p);
  return parts.join('/');
};

/** Checks an item's files, by path; a file that is no text has null. `readScript` is the host's own reader of JavaScript. */
export function checkItem(files: ReadonlyMap<string, string | null>, readScript?: (source: string) => ScriptRead): ItemCheck {
  const problems: ItemProblem[] = [], say = (path: string, message: string, line?: number) => void problems.push({ path, ...(line === undefined ? {} : { line }), message });
  const text = files.get('manifest.json');
  if (typeof text !== 'string') return { problems: [{ path: 'manifest.json', message: 'there is none; every item has one' }] };
  const read = readManifest(text);
  if (!read.valid) return { problems: read.issues.map((i) => ({ path: 'manifest.json', message: `${i.path ? `${i.path}: ` : ''}${i.message}` })) };
  const manifest = read.manifest;
  if (!isItemKind(manifest.kind)) say('manifest.json', `kind: this is a ${manifest.kind}; a module, a pack or a structure is made here`);

  let contract: FolderContract | undefined;
  const contractText = files.get('contract.json');
  if (typeof contractText === 'string') {
    const c = readContract(contractText);
    if (c.valid) contract = c.contract;
    else for (const i of c.issues) say('contract.json', `${i.path ? `${i.path}: ` : ''}${i.message}`);
  }
  // A module is finished content, or code, or both (command-center #575): a town needs no script, and a chart brings no thing.
  const content = manifest.kind === 'module' ? readContent(files) : null;
  if (content && !content.valid) for (const i of content.issues) say(i.path, i.message);
  if (manifest.kind === 'module' && !content && typeof contractText !== 'string') say('contract.json', `there is none, and no ${CONTENT_FILE} either; a module brings content, or says in its contract which slot it fills and which file is its code`);

  const scripts = new Map<string, ScriptRead>();
  const script = (path: string) => {
    const known = scripts.get(path);
    if (known) return known;
    const source = files.get(path);
    if (typeof source !== 'string' || !readScript) return undefined;
    const r = readScript(source);
    scripts.set(path, r);
    if (r.problem) say(path, r.problem.message, r.problem.line);
    for (const to of r.imports ?? []) {
      if (!/^\.{0,2}\//.test(to)) { say(path, `it imports ${to}; a script imports only the item's own files, by a relative address such as ./other.js`); continue; }
      const at = inside(path, to);
      if (at === null || !files.has(at)) say(path, `it imports ${to}, and the item has no such file`);
    }
    return r;
  };

  if (manifest.kind === 'module' && contract && (!content || contract.module || contract.fills.length || contract.gives.length)) {
    if (!contract.module) say('contract.json', 'module: name the file that is the module\'s code, such as module.js');
    if (!contract.fills.length && !contract.gives.length) say('contract.json', 'fills: name at least one slot, as { "slot": "map", "version": 1 }');
  }
  if (contract?.module) {
    if (!files.has(contract.module)) say('contract.json', `module: the item has no file ${contract.module}`);
    else if (manifest.kind === 'module' && script(contract.module)?.exportsDefault === false && !scripts.get(contract.module)?.problem) say(contract.module, 'it has no default export; the slot takes the module\'s default export');
  }
  if (manifest.kind === 'pack') {
    const web = manifest.entry?.web;
    if (!web) say('manifest.json', 'entry: a pack names its page, as { "web": "index.html" }');
    else {
      const html = files.get(web);
      if (html === undefined) say('manifest.json', `entry.web: the item has no file ${web}`);
      else if (typeof html === 'string') for (const m of html.matchAll(/<script\b(?![^>]*\bsrc\s*=)([^>]*)>([\s\S]*?)<\/script>/gi)) if (m[2]!.trim() && !/\btype\s*=\s*["']?application\/(?:ld\+)?json/i.test(m[1]!)) say(web, 'it has a script written in the page, which does not run; put it in a file of the item and load that with src', html.slice(0, m.index).split('\n').length);
      if (typeof html === 'string') for (const m of html.matchAll(/<(?:script|link|img|audio|source)\b[^>]*?\b(?:src|href)\s*=\s*["']([^"']+)["']/gi)) {
        const to = m[1]!, line = html.slice(0, m.index).split('\n').length;
        if (/^(?:data:|#)/.test(to)) continue;
        if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(to)) { say(web, `it loads ${to}; a page loads only the item's own files`, line); continue; }
        const at = inside(web, to);
        if (at === null || !files.has(at)) say(web, `it loads ${to}, and the item has no such file`, line);
      }
    }
  }
  const asked = manifest.asks?.models?.tunnels ?? [], declared = contract?.tunnels.map((t) => t.name) ?? [];
  for (const t of asked) if (!declared.includes(t)) say('contract.json', `tunnels: the manifest asks a model for ${t}, which is not declared here`);
  for (const t of declared) if (asked.includes(t) && !files.has(`tunnels/${t}.md`)) say(`tunnels/${t}.md`, `there is none; it holds the words the tunnel ${t} is given`);

  if (manifest.kind === 'structure') {
    const s = files.get('structure.json');
    if (typeof s !== 'string') say('structure.json', 'there is none; it is the structure the engine reads');
    else {
      const r = readStructure(s, manifest);
      if (!r.valid) for (const i of r.issues) say('structure.json', `${i.path ? `${i.path}: ` : ''}${i.message}`);
      // Whoever puts the structure into a world follows what it relies on through the labels, without opening each structure.
      else for (const need of r.structure.requires) if (!(need.name in manifest.structures) && !(need.name in manifest.uses)) say('manifest.json', `structures: it requires ${need.name} ${need.version}; name it here too, as { "${need.name}": "${need.version}" }`);
    }
    const rows = files.get(STARTING_FILE);
    if (rows !== undefined) { const r = readStarting(rows ?? ''); if (!r.valid) for (const m of r.issues) say(STARTING_FILE, m); }
    const checks = files.get(CHECKS_FILE);
    if (checks !== undefined) { const r = readChecks(checks ?? ''); if (!r.valid) for (const m of r.issues) say(CHECKS_FILE, m); }
  }
  for (const path of files.keys()) if (SCRIPT.test(path)) script(path);
  return { problems, manifest, ...(contract ? { contract } : {}) };
}

/** The version a change is saved as: the one written where it is later than the last, else the last with its patch raised. */
export function nextVersion(last: string | undefined, written: string): string {
  if (!last || !semver.valid(last)) return written;
  return semver.valid(written) && semver.gt(written, last) ? written : semver.inc(last, 'patch')!;
}
