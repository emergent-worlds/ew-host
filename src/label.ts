/**
 * What may change in a Reality's label (`manifest.json`) while it runs (1.31; command-center #575): what it uses, when a module
 * is put in or taken out, and nothing else. Whoever runs the Reality holds every writing of it to this, whoever asks.
 */
import { readManifest } from './manifest.js';

const text = (b: Uint8Array | string) => (typeof b === 'string' ? b : new TextDecoder().decode(b));
const stable = (v: unknown): string => (v && typeof v === 'object' ? (Array.isArray(v) ? `[${v.map(stable).join(',')}]` : `{${Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => `${JSON.stringify(k)}:${stable(x)}`).join(',')}}`) : JSON.stringify(v) ?? 'null');

/** Why this label cannot take the place of that one while the Reality runs; null where it can. */
export function labelChange(before: Uint8Array | string, after: Uint8Array | string): string | null {
  const next = readManifest(text(after));
  if (!next.valid) return `the label would not hold: ${next.issues.slice(0, 3).map((i) => `${i.path}: ${i.message}`).join('; ')}`;
  const rest = (b: Uint8Array | string) => { const { uses: _uses, ...r } = JSON.parse(text(b)) as Record<string, unknown>; return stable(r); };
  try { return rest(before) === rest(after) ? null : 'only what a running Reality uses can be changed in its label'; } catch { return 'the label of this Reality cannot be read'; }
}
