import { expect, it } from 'vitest';
import { EngineRelay } from '../src/index.js';

/** A live feed that answers a subscription as the engine's does: rows, or an error with the subscription's id. */
class Feed {
  static sent: string[] = [];
  readyState = 1;
  onopen: (() => void) | null = null; onmessage: ((e: { data: string }) => void) | null = null; onclose: (() => void) | null = null; onerror: ((e: unknown) => void) | null = null;
  constructor() { queueMicrotask(() => this.onopen?.()); }
  send(text: string) {
    Feed.sent.push(text);
    const s = (JSON.parse(text) as { subscribe?: { id: string; query: string } }).subscribe;
    if (s) queueMicrotask(() => this.onmessage?.({ data: JSON.stringify(s.query === 'wrong(' ? { type: 'error', id: s.id, message: 'line 1: expected a kind' } : { type: 'rows', id: s.id, columns: ['X'], added: [[{ t: 'int', v: 1 }]], removed: [] }) }));
  }
  close() { this.onclose?.(); }
}

it('says why a query cannot be watched, and goes on watching the others', async () => {
  const relay = new EngineRelay({ url: 'http://127.0.0.1:1', token: 't', WebSocket: Feed as never });
  let seen = 0;
  await relay.subscribe('right', 'a:b(X)', (r) => { seen += r.added.length; });
  expect(seen).toBe(1);
  await expect(relay.subscribe('faulty', 'wrong(', () => undefined)).rejects.toThrow('line 1: expected a kind');
  expect(Feed.sent.at(-1)).toBe(JSON.stringify({ unsubscribe: { id: 'faulty' } }));
  relay.close();
});
