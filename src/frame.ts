/**
 * The page's way into the App under contract 1.0 (command-center #731, stage D). The App loads a
 * folder's page in a sandboxed frame with an opaque origin and, once it loads, posts it one
 * `MessagePort` with `{ ewHost: 1 }` (and `journeys: true` in a journeys build). That port is the
 * page's only channel: `framePort` waits for it, and `connectFrame` connects the page's
 * `HostConnection` over it.
 */
import { connectHost, type HostConnection } from './folder.js';
import { portTransport } from './transport.js';

interface FrameWindow {
  readonly parent: unknown;
  addEventListener(type: 'message', listener: (e: { source: unknown; data: unknown; ports: readonly MessagePort[] }) => void): void;
  removeEventListener(type: 'message', listener: (e: { source: unknown; data: unknown; ports: readonly MessagePort[] }) => void): void;
}

const isHandoff = (d: unknown) => typeof d === 'object' && d !== null && (d as { ewHost?: unknown }).ewHost === 1;

/** Waits for the App to hand this frame its port. Only the parent's handoff is taken. */
export function framePort(timeoutMs = 10_000, w: FrameWindow = globalThis as unknown as FrameWindow): Promise<MessagePort> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => (w.removeEventListener('message', h), reject(new Error('no host handed this frame a port'))), timeoutMs);
    function h(e: { source: unknown; data: unknown; ports: readonly MessagePort[] }) {
      if (e.source !== w.parent || !isHandoff(e.data) || !e.ports[0]) return;
      clearTimeout(timer);
      w.removeEventListener('message', h);
      resolve(e.ports[0]);
    }
    w.addEventListener('message', h);
  });
}

/** Connects a page in the App's frame to its host: the port, then the host's hello. */
export async function connectFrame(timeoutMs = 10_000, w?: FrameWindow): Promise<HostConnection> {
  const port = await framePort(timeoutMs, w);
  return connectHost(portTransport(port), timeoutMs);
}
