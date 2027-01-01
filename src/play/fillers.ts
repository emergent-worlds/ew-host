/**
 * The modules of a Reality that fill the places of its page (1.21; command-center #575), found for any pack by what each says
 * in its contract: the place by its name and version, in whichever pack gives it, or in one pack alone. What a person chose
 * for a place is theirs to keep with the host. The App and the connector's own page host both answer a page through this.
 */
import { fits, FolderContract } from '../contract.js';
import type { Filler } from '../protocol.js';
import { fileBytes, pageContract, type FolderReader, type PageResolution } from './page-files.js';

/** What a person chose, by place: these modules, in this order, and none of the others. */
export type Chosen = Readonly<Record<string, readonly string[]>>;
/** A module that a Reality uses, as far as its page is concerned. */
export interface PageModule { ref: string; name: string; description: string; contract: FolderContract; network: string[]; grants: unknown[] }

const bare = (ref: string) => ref.replace(/^@[^/]+\//, '');
type Label = { name?: unknown; kind?: unknown; description?: unknown; asks?: { network?: unknown; grants?: unknown } } | null;

/** The modules with code for a page that a Reality uses, whether or not the page has a place for them. */
export async function pageModules(read: FolderReader, resolution: PageResolution): Promise<PageModule[]> {
  const found = await Promise.all(resolution.uses.filter((u) => u.ref !== resolution.entry?.ref).map(async (u): Promise<PageModule | null> => {
    const files = await read.tree(u.versionId), json = async <T>(path: string): Promise<T | null> => { const f = files.find((x) => x.path === path); try { return f ? (JSON.parse(new TextDecoder().decode(await fileBytes(read, f))) as T) : null; } catch { return null; } };
    const label = await json<Label>('manifest.json'), contract = label?.kind === 'module' ? FolderContract.safeParse(await json('contract.json')) : undefined;
    if (!contract?.success || !contract.data.module) return null;
    const list = (v: unknown) => (Array.isArray(v) ? v : []);
    return { ref: u.ref, name: typeof label?.name === 'string' ? label.name : bare(u.ref), description: typeof label?.description === 'string' ? label.description : '', contract: contract.data, network: list(label?.asks?.network).map(String), grants: list(label?.asks?.grants) };
  }));
  return found.filter((m): m is PageModule => !!m);
}

/** Who fills which place of the page, each place's in the order the person chose, else in the order they are used. */
export async function fillersOf(read: FolderReader, resolution: PageResolution, chosen: Chosen = {}): Promise<Filler[]> {
  const page = FolderContract.safeParse(await pageContract(read, resolution).catch(() => null));
  if (!page.success || !page.data.gives.length) return [];
  const giver = resolution.entry?.ref ? bare(resolution.entry.ref) : '', modules = await pageModules(read, resolution);
  return page.data.gives.flatMap((slot) => {
    const these = modules.filter((m) => m.contract.fills.some((f) => (f.giver === undefined || bare(f.giver) === giver) && fits(slot, f))), want = chosen[slot.name];
    const order = want ? want.flatMap((ref) => these.filter((m) => m.ref === ref)) : these;
    return order.map((m): Filler => ({
      slot: slot.name, ...(slot.version === undefined ? {} : { version: slot.version }), item: m.ref, label: m.name.replace(/[-_]/g, ' '), description: m.description,
      module: `uses/${m.ref}/${m.contract.module!.replace(/^\.?\//, '')}`, folder: `uses/${m.ref}/`,
    }));
  });
}

/** The hosts that the page and the modules it runs ask to reach, each once: what its policy lets through. */
export async function pageNetwork(read: FolderReader, resolution: PageResolution, own: readonly string[] = []): Promise<string[]> {
  const entry = resolution.entry?.ref ? resolution.uses.find((u) => u.ref === resolution.entry!.ref) : undefined;
  let pack: string[] = [];
  if (entry) { const f = (await read.tree(entry.versionId)).find((x) => x.path === 'manifest.json'); try { const l = f && (JSON.parse(new TextDecoder().decode(await fileBytes(read, f))) as Label); pack = Array.isArray(l?.asks?.network) ? l.asks.network.map(String) : []; } catch { /* a label that cannot be read asks for nothing */ } }
  return [...new Set([...own, ...pack, ...(await pageModules(read, resolution)).flatMap((m) => m.network)])];
}
