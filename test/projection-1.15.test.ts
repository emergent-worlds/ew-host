/**
 * 1.15: a what-if's projection with the terminal agent's reply to a line from play (command-center #817 run 8, X11). The
 * host gives a page on 1.15 the findings (the ticks each run reached, the span reached, why it was cut short, and each
 * difference without and with the change), checked, and a page that reported an earlier contract none.
 */
import { describe, expect, it } from 'vitest';
import { agentProjection, connectHost, EngineRelay, HOST_CONTRACT, HostBridge, Manifest, pairedTransports, speaks, type HostHandlers } from '../src/index.js';

const display = { theme: 'light', textSize: 'default', contrast: 'default', motion: 'full', language: 'en' } as const;
const frame = { agent: { width: 160, height: 40 }, menu: { width: 48, height: 40 } };
const manifest = Manifest.parse({ name: 'narrative-protagonist', kind: 'pack', version: '2.42.0', owner: '@ironwrit', engine: '^2', asks: { surface: 'full', grants: [{ action: 'read', kind: '*' }], agent: 'terminal' } });

const projection = {
  intent: 'a bank on the Quay',
  aheadMinutes: 1440, ticksAsked: 24, tickMinutes: 60,
  runs: [{ seed: 1, ticks: 24 }, { seed: 2, ticks: 17 }],
  reached: { ticks: 17, minutes: 1020 },
  complete: false,
  cutShort: 'The forecast was cut short at the engine time limit: one run reached 17 of 24 ticks.',
  differences: [{ label: 'Salt Harbor treasury', without: '1200', with: '950', runs: 2 }, { label: 'the bank on the Quay', with: 'open', runs: 2 }],
  columns: ['L', 'V'], without: [['a', 1]], with: [['a', 2]],
};

async function page(contract: string, handlers: HostHandlers) {
  const [hostSide, pageSide] = pairedTransports();
  new HostBridge(hostSide, { manifest, contract: { tunnels: [], keeps: [] } as never, engine: new EngineRelay({ url: 'http://engine.invalid', token: 'x' }), handlers, reality: { name: 'Salt Harbor', version: '2.0.0' }, display, frame });
  let id = 1;
  const replies = new Map<number, (m: unknown) => void>();
  pageSide.onMessage((m) => { const r = m as { type?: string; reply_to?: number }; if (r.type === 'reply' && r.reply_to !== undefined) replies.get(r.reply_to)?.(m); });
  pageSide.send({ ew: 2, type: 'ready', contract });
  await new Promise((r) => setTimeout(r, 5));
  return (m: Record<string, unknown>) => new Promise<{ result?: Record<string, unknown> }>((resolve) => { const n = id++; replies.set(n, resolve as never); pageSide.send({ ew: 2, id: n, ...m }); });
}

describe('1.15: a what-if\'s projection with the agent\'s reply', () => {
  it('serves contract 1.15 or later', () => expect(speaks(HOST_CONTRACT, '1.15')).toBe(true));

  it('gives a page on 1.15 the findings, checked, with the reply', async () => {
    const [hostSide, pageSide] = pairedTransports();
    new HostBridge(hostSide, { manifest, contract: { tunnels: [], keeps: [] } as never, engine: new EngineRelay({ url: 'http://engine.invalid', token: 'x' }), handlers: { agentSend: async () => ({ text: 'Without the bank the treasury holds 1200.', projection }) }, reality: { name: 'Salt Harbor', version: '2.0.0' }, display, frame });
    const conn = await connectHost(pageSide);
    const reply = await conn.agent('what if a bank opened on the Quay', 'system');
    expect(reply.text).toBe('Without the bank the treasury holds 1200.');
    expect(reply.projection).toEqual(agentProjection(projection));
    expect(reply.projection?.reached).toEqual({ ticks: 17, minutes: 1020 });
    expect(reply.projection?.cutShort).toContain('cut short');
    expect(reply.projection?.differences[1]).toEqual({ label: 'the bank on the Quay', with: 'open', runs: 2 });
    expect(reply.projection).not.toHaveProperty('columns');
  });

  it('gives a page on 1.14 the reply alone, and drops a projection that is not one', async () => {
    const ask = await page('1.14.0', { agentSend: async () => ({ text: 'told', projection }) });
    expect((await ask({ type: 'agent.send', text: 'what if', mode: 'system' })).result).toEqual({ text: 'told' });
    const newer = await page('1.15.0', { agentSend: async () => ({ text: 'told', projection: { intent: 'x' } }) });
    expect((await newer({ type: 'agent.send', text: 'what if', mode: 'system' })).result).toEqual({ text: 'told' });
    expect(agentProjection(null)).toBeUndefined();
  });
});
