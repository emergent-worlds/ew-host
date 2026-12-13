/**
 * 1.13.1: a message to a tunnel that fails takes away only its own output listener. A newer message to the same tunnel
 * sets its own as it is sent; when the older one failed after that, its failure deleted the newer listener and the newer
 * reply reached nothing, so a line in Salt Harbor was never answered (command-center #817 run 7).
 */
import { describe, expect, it } from 'vitest';
import { connectHost, pairedTransports, type Hello } from '../src/index.js';

const display = { theme: 'light', textSize: 'default', contrast: 'default', motion: 'full', language: 'en' } as const;
const frame = { agent: { width: 160, height: 40 }, menu: { width: 48, height: 40 } };

describe('1.13.1: a failed message to a tunnel keeps a newer message’s listener', () => {
  it('delivers the newer reply after the older message fails', async () => {
    const [hostSide, pageSide] = pairedTransports();
    const sends: number[] = [];
    hostSide.onMessage((m) => {
      const parsed = m as { type?: string; id?: number };
      if (parsed.type === 'tunnel.send' && typeof parsed.id === 'number') sends.push(parsed.id);
    });
    const hello: Hello = { ew: 2, type: 'hello', reality: { name: 'Salt Harbor', version: '2.0.0' }, folder: { name: 'narrative-protagonist', version: '2.29.3', kind: 'pack', contract: '1.13' }, display, frame, grants: [], tunnels: ['character'], players: 1 };
    const opening = connectHost(pageSide);
    hostSide.send(hello);
    const conn = await opening;

    const older: string[] = [];
    const newer: string[] = [];
    const first = conn.tell('character', 'Jory reacts to the lamp-keeper.', (t) => void older.push(t));
    const second = new Promise<string>((done) => void conn.tell('character', 'What do I look like?', (t, d) => (newer.push(t), d && done(t))));
    await new Promise((r) => setTimeout(r, 0));
    expect(sends).toHaveLength(2);

    // The older message fails after the newer one was sent; the newer one is answered and its reply follows.
    hostSide.send({ ew: 2, type: 'reply', reply_to: sends[0], ok: false, error: 'a newer message to this tunnel', code: 'stopped' });
    await expect(first).rejects.toMatchObject({ code: 'stopped' });
    hostSide.send({ ew: 2, type: 'reply', reply_to: sends[1], ok: true, result: { sent: true } });
    hostSide.send({ ew: 2, type: 'tunnel.output', tunnel: 'character', text: 'Jory looks you over.', done: true });

    expect(await second).toBe('Jory looks you over.');
    expect(newer).toEqual(['Jory looks you over.']);
    expect(older).toEqual([]);
  });
});
