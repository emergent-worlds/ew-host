/**
 * A page in the App's frame under contract 1.0: it takes the one port its parent hands it and
 * connects over it; a handoff from anywhere else is ignored.
 */
import { describe, expect, it } from 'vitest';
import { MessageChannel } from 'node:worker_threads';
import { connectFrame, HostBridge, Manifest, portTransport, type EnginePort } from '../src/index.js';

const display = { theme: 'dark', textSize: 'default', contrast: 'default', motion: 'full', language: 'en' } as const;
const frame = { agent: { width: 160, height: 44 }, menu: { width: 44, height: 44 } };
const engine: EnginePort = {
  query: async () => ({ columns: ['N'], rows: [[{ t: 'text', v: 'Salt Harbor' }]] }),
  entity: async () => ({}), describe: async () => ({ kinds: [] }), request: async () => ({}), forecast: async () => ({}), history: async () => [],
  subscribe: async () => {}, unsubscribe: () => {}, onTick: () => {}, close: () => {},
};

function fakeWindow() {
  const parent = {};
  const listeners = new Set<(e: { source: unknown; data: unknown; ports: readonly MessagePort[] }) => void>();
  return {
    parent,
    addEventListener: (_: 'message', l: (e: { source: unknown; data: unknown; ports: readonly MessagePort[] }) => void) => void listeners.add(l),
    removeEventListener: (_: 'message', l: (e: { source: unknown; data: unknown; ports: readonly MessagePort[] }) => void) => void listeners.delete(l),
    post: (source: unknown, data: unknown, ports: readonly MessagePort[]) => [...listeners].forEach((l) => l({ source, data, ports })),
  };
}

describe('a page in the App’s frame', () => {
  it('connects over the port its parent hands it, and ignores a handoff from anywhere else', async () => {
    const w = fakeWindow();
    const page = connectFrame(2_000, w);
    const stranger = new MessageChannel();
    w.post({}, { ewHost: 1 }, [stranger.port2 as unknown as MessagePort]);
    const ch = new MessageChannel();
    new HostBridge(portTransport(ch.port1 as unknown as MessagePort), { manifest: Manifest.parse({ name: 'salt-harbor', kind: 'reality', version: '2.0.0', owner: '@emergentworlds', engine: '^2', asks: { grants: [{ action: 'read', kind: '*' }] } }), engine, reality: { name: 'Salt Harbor', version: '2.0.0' }, display, frame });
    w.post(w.parent, { ewHost: 1 }, [ch.port2 as unknown as MessagePort]);
    const host = await page;
    expect(host.hello.frame).toEqual(frame);
    expect((await host.query('ew:metadata(E, name: N)')).rows[0]![0]).toEqual({ t: 'text', v: 'Salt Harbor' });
    host.close(); ch.port1.close(); stranger.port1.close();
  });

  it('gives up when no host hands it a port', async () => {
    await expect(connectFrame(50, fakeWindow())).rejects.toThrow('no host handed this frame a port');
  });
});
