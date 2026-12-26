/**
 * The files an engine 2 page is hosted with (host contract 1.0; command-center #688; moved from the App's
 * `src/frame/engine2-page.ts` under command-center #894): a Reality's own page under the Reality's manifest, a pack's page
 * under the pack's, so the host allows what the pack asks (its grants to change the engine among them) and no more; the
 * contract of the folder the page comes from; and the Reality's own files a page's contract keeps (`keeps`). Every file is
 * read from the platform's version trees and blobs through the host's `FolderReader`, so any host reads them alike.
 */

/** The part of the platform's play resolution (`POST /v1/versions/{id}/resolve`) a page host reads. */
export interface PageResolution {
  version: { id: string };
  manifest?: unknown;
  entry?: { ref: string | null; web?: string | null } | null;
  uses: readonly { ref: string; versionId: string }[];
  engine2?: { requesters: readonly { name: string; role: string }[] } | null;
}

/** How a host reads a version's files: the platform's `GET /v1/versions/{id}/tree` and `GET /v1/blobs/{sha256}`. */
export interface FolderReader {
  tree(versionId: string): Promise<readonly { path: string; sha256: string; chunks?: readonly string[] }[]>;
  blob(sha256: string): Promise<Uint8Array>;
}

/** A file's bytes, its chunks joined where it was stored in parts. */
export async function fileBytes(read: FolderReader, entry: { sha256: string; chunks?: readonly string[] }): Promise<Uint8Array> {
  if (!entry.chunks?.length) return read.blob(entry.sha256);
  const parts = await Promise.all(entry.chunks.map((c) => read.blob(c)));
  const out = new Uint8Array(parts.reduce((n, p) => n + p.byteLength, 0));
  let at = 0;
  for (const p of parts) (out.set(p, at), (at += p.byteLength));
  return out;
}

/** A text file of a version, or null when it has none at that path. */
export async function versionFile(read: FolderReader, versionId: string, path: string): Promise<string | null> {
  const files = await read.tree(versionId);
  const entry = files.find((f) => f.path === path);
  return entry ? new TextDecoder().decode(await fileBytes(read, entry)) : null;
}

/** The version the page comes from: its pack's, or the Reality's own. */
export function pageVersion(resolution: PageResolution): string | undefined {
  const ref = resolution.entry?.ref;
  return ref ? resolution.uses.find((u) => u.ref === ref)?.versionId : resolution.version.id;
}

/** The manifest the page is hosted under: its pack's for a pack's page; the Reality's for its own. */
export async function pageManifest(read: FolderReader, resolution: PageResolution): Promise<unknown> {
  const ref = resolution.entry?.ref;
  if (!ref) return resolution.manifest;
  const use = resolution.uses.find((u) => u.ref === ref);
  if (!use) throw new Error('The page’s pack is not among what this Reality uses.');
  const text = await versionFile(read, use.versionId, 'manifest.json');
  if (text === null) throw new Error('The page’s pack has no manifest.');
  return JSON.parse(text);
}

/** A text file of the folder the page comes from: its pack's, or the Reality's own. */
export async function pageFile(read: FolderReader, resolution: PageResolution, path: string): Promise<string | null> {
  const versionId = pageVersion(resolution);
  return versionId ? versionFile(read, versionId, path) : null;
}

/** The contract of the folder the page comes from, or undefined when it has none (contract 1.0). */
export async function pageContract(read: FolderReader, resolution: PageResolution): Promise<unknown> {
  const text = await pageFile(read, resolution, 'contract.json');
  return text === null ? undefined : JSON.parse(text);
}

/** A file of the Reality's own folder, for a page reading what its contract keeps there. Refused when absent. */
export async function realityFile(read: FolderReader, resolution: PageResolution, path: string): Promise<string> {
  const text = await versionFile(read, resolution.version.id, path);
  if (text === null) throw new Error(`The Reality has no ${path}.`);
  return text;
}

/** The paths of the Reality's own files under a prefix the page's contract keeps. */
export async function realityFiles(read: FolderReader, resolution: PageResolution, prefix: string): Promise<string[]> {
  return (await read.tree(resolution.version.id)).map((f) => f.path).filter((p) => p.startsWith(prefix));
}

/**
 * Every file of the page's own folder, by its path under the page's address: the pack's files under `uses/<ref>/`, the
 * Reality's own at the root, as the App's mount lays them out. A host with no file system of its own (the MCP server's
 * headless page) serves the page from these.
 */
export async function pageLayout(read: FolderReader, resolution: PageResolution): Promise<{ entry: string; files: Map<string, { sha256: string; chunks?: readonly string[] }> }> {
  const entry = resolution.entry;
  if (!entry?.web) throw new Error('nothing it uses names a page to play it in');
  const files = new Map<string, { sha256: string; chunks?: readonly string[] }>();
  for (const f of await read.tree(resolution.version.id)) files.set(f.path, f);
  for (const u of resolution.uses) for (const f of await read.tree(u.versionId)) files.set(`uses/${u.ref}/${f.path}`, f);
  return { entry: `${entry.ref ? `uses/${entry.ref}/` : ''}${entry.web}`, files };
}
