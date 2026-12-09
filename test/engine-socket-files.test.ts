/**
 * The host's connection writes and removes the running Reality's own files (1.6, 1.7): a server answers them only
 * where it gives the calls, and refuses the running state and the manifest.
 */
import { describe, expect, it } from 'vitest';
import { serveEngine, socketEngine } from '../src/engine-socket.js';
import { pairedTransports } from '../src/transport.js';
import type { EnginePort } from '../src/engine.js';

const port = { onTick: () => () => undefined } as unknown as EnginePort;

describe('the running Reality’s own files over the engine socket', () => {
  it('writes and removes a file through the server’s calls', async () => {
    const [app, server] = pairedTransports();
    const files = new Map<string, string>();
    serveEngine(server, port, {
      write: async (path, data) => void files.set(path, new TextDecoder().decode(data)),
      remove: async (path) => void files.delete(path),
    });
    const engine = socketEngine(app);
    await engine.write!('page/look.css', new TextEncoder().encode('body { color: #2b1d0e; }'));
    expect(files.get('page/look.css')).toBe('body { color: #2b1d0e; }');
    await engine.remove!('page/look.css');
    expect(files.has('page/look.css')).toBe(false);
  });

  it('refuses removal where the server gives no remove, and the state and manifest always', async () => {
    const [app, server] = pairedTransports();
    serveEngine(server, port, {});
    const engine = socketEngine(app);
    await expect(engine.remove!('page/look.css')).rejects.toThrow('does not remove');
    const [app2, server2] = pairedTransports();
    serveEngine(server2, port, { remove: async () => undefined });
    const engine2 = socketEngine(app2);
    await expect(engine2.remove!('manifest.json')).rejects.toThrow();
    await expect(engine2.remove!('state/reality.json')).rejects.toThrow();
  });
});
