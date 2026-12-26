/**
 * A page host's calls to the platform for play, for a host that holds a bearer credential of its own and no App (command-
 * center #894, #817 step 4 item 6b): the MCP server with a person's connection token. A model call on plan compute
 * (`POST /v1/models/call`) in the play session the host's cloud session holds, so its minute counts as play and, for a
 * session an agent connection started, against that connection's compute limit; the person-text check of a typed line in
 * that session (`POST /v1/models/person-text`); what a version uses and its page (`POST /v1/versions/{id}/resolve`), the
 * Reality's jobs and their models (`GET /v1/realities/{id}/models`), and a version's files (`GET /v1/versions/{id}/tree`,
 * `GET /v1/blobs/{sha}`).
 *
 * The App makes the same calls through its own client, which adds what only a device has (a call on the person's own key,
 * replies streamed by paragraphs, a check read again after a dropped answer); the routes, their bodies and their answers
 * are the same.
 */
import type { FolderReader } from './page-files.js';
import type { PersonTextCheckResult } from './tunnels.js';

export interface PlatformAccess {
  /** The platform's API, such as https://api.example.com. */
  base: string;
  /** Headers each call carries: the host's bearer credential. */
  headers(): Record<string, string>;
  fetch?: typeof fetch;
}

/** A call the platform refused, with its code (`compute_used_up`, `blocked`, `player_absent`, `agent_compute_limit`, ...). */
export class PlatformRefusal extends Error {
  constructor(readonly code: string, readonly status: number, message: string, readonly notices: string[] = [], readonly detail?: unknown) {
    super(message);
    this.name = 'PlatformRefusal';
  }
}

async function refusal(res: Response): Promise<PlatformRefusal> {
  const e = (await res.json().catch(() => ({}))) as { error?: string; message?: string; detail?: { notices?: string[] } };
  const code = e.error ?? (res.status === 402 ? 'compute_used_up' : res.status === 422 ? 'blocked' : 'models_unavailable');
  return new PlatformRefusal(code, res.status, e.message ?? code, e.detail?.notices ?? [], e.detail);
}

/** One message of a model call on the text route. */
export interface TextMessage { role: 'user' | 'assistant'; content: string }

export interface PlanTextCall {
  job: string;
  /** The Reality, and the play session the call is made in. */
  folderId: string;
  sessionId: string;
  /** The tunnel the call is made for (host contract 1.10; #799). */
  tunnel?: string;
  system?: string;
  messages: TextMessage[];
  maxTokens?: number;
}

export interface PlanTextReply { text: string; notices: string[]; drawUnits: number; exchangeId: string; stop?: 'end' | 'limit' }

/** A text model call on plan compute through the platform, checked there before and after (`POST /v1/models/call`). */
export async function planText(api: PlatformAccess, call: PlanTextCall, signal?: AbortSignal): Promise<PlanTextReply> {
  const f = api.fetch ?? fetch;
  const body = JSON.stringify({ job: call.job, system: call.system, messages: call.messages, maxTokens: call.maxTokens ?? 1024, folderId: call.folderId, sessionId: call.sessionId, ...(call.tunnel ? { tunnel: call.tunnel } : {}) });
  let res: Response;
  try {
    res = await f(`${api.base}/v1/models/call`, { method: 'POST', headers: { ...api.headers(), 'content-type': 'application/json' }, body, ...(signal ? { signal } : {}) });
  } catch (e) {
    if (signal?.aborted) throw new PlatformRefusal('cancelled', 0, 'The call was withdrawn.');
    throw new PlatformRefusal('models_unavailable', 0, `the platform could not be reached: ${e instanceof Error ? e.message : String(e)}`);
  }
  if (!res.ok) throw await refusal(res);
  const r = (await res.json()) as PlanTextReply;
  return { text: r.text, notices: r.notices ?? [], drawUnits: r.drawUnits, exchangeId: r.exchangeId, ...(r.stop ? { stop: r.stop } : {}) };
}

/** The person-text check of a line typed in play, in the play session it is typed in (`POST /v1/models/person-text`). */
export async function personTextCheck(api: PlatformAccess, sessionId: string, text: string, signal?: AbortSignal): Promise<PersonTextCheckResult> {
  const f = api.fetch ?? fetch;
  const res = await f(`${api.base}/v1/models/person-text`, {
    method: 'POST', headers: { ...api.headers(), 'content-type': 'application/json' },
    body: JSON.stringify({ requestId: crypto.randomUUID(), text, target: { kind: 'play', sessionId } }), ...(signal ? { signal } : {}),
  });
  if (!res.ok) throw await refusal(res);
  return (await res.json()) as PersonTextCheckResult;
}

/** A job of the Reality and the model it runs on now, on plan compute (`GET /v1/realities/{id}/models`); null where none can be used. */
export interface RealityJob { job: string; kind: 'language' | 'images'; model: string | null; route: 'plan' | 'own_key' | null }

/** The Reality's jobs on plan compute: a host with no key of its own plays every job there. */
export async function realityJobs(api: PlatformAccess, folderId: string): Promise<RealityJob[]> {
  const f = api.fetch ?? fetch;
  const res = await f(`${api.base}/v1/realities/${encodeURIComponent(folderId)}/models?route=plan&keys=`, { headers: api.headers() });
  if (!res.ok) throw await refusal(res);
  const body = (await res.json()) as { jobs?: { job: string; kind: 'language' | 'images'; uses: string | null; route: 'plan' | 'own_key' | null }[] };
  return (body.jobs ?? []).map((j) => ({ job: j.job, kind: j.kind, model: j.uses, route: j.route }));
}

/** What the Reality uses and the page it plays in, on plan compute (`POST /v1/versions/{id}/resolve`), read by `page-files.ts`. */
export async function resolveVersion<R = unknown>(api: PlatformAccess, versionId: string): Promise<R> {
  const f = api.fetch ?? fetch;
  const res = await f(`${api.base}/v1/versions/${encodeURIComponent(versionId)}/resolve`, { method: 'POST', headers: { ...api.headers(), 'content-type': 'application/json' }, body: JSON.stringify({ route: 'plan' }) });
  if (!res.ok) throw await refusal(res);
  return (await res.json()) as R;
}

/** A version's files through the platform, for `page-files.ts`. */
export function platformFolders(api: PlatformAccess): FolderReader {
  const f = api.fetch ?? fetch;
  const get = async (path: string) => {
    const res = await f(`${api.base}${path}`, { headers: api.headers() });
    if (!res.ok) throw await refusal(res);
    return res;
  };
  return {
    // A tree with an entry it cannot vouch for (null) is refused whole, as the App refuses it.
    tree: async (versionId) => ((await (await get(`/v1/versions/${encodeURIComponent(versionId)}/tree`)).json()) as { files: ({ path: string; sha256: string; chunks?: string[] } | null)[] }).files.map((file) => {
      if (!file) throw new Error('The saved file tree is unavailable.');
      return file;
    }),
    blob: async (sha256) => new Uint8Array(await (await get(`/v1/blobs/${sha256}`)).arrayBuffer()),
  };
}
