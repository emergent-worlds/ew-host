// ew-host 1.16: a forecast may carry the engine's watches and tick length (command-center #817 step 4, EE-1).
import { describe, expect, it } from 'vitest';
import { ForecastAsk } from '../src/engine.js';
import { FolderMessage } from '../src/protocol.js';

describe('forecast watches (1.16)', () => {
  it('accepts query and thing watches, and a tick length', () => {
    const ask = ForecastAsk.parse({ query: 'q', ticks: 10, tick_length: 1440, watches: [{ on: '+?X :- ew:knowledge(K), ew:held_by(K, X)' }, { entity: 7, on: '-ew:life' }] });
    expect(ask.watches).toHaveLength(2);
    expect(ask.tick_length).toBe(1440);
    expect(FolderMessage.parse({ ew: 2, id: 1, type: 'engine.forecast', forecast: ask }).type).toBe('engine.forecast');
  });
  it('still accepts a forecast without them, and refuses unknown or excess fields', () => {
    expect(ForecastAsk.parse({ query: 'q', ticks: 1 }).watches).toBeUndefined();
    expect(() => ForecastAsk.parse({ query: 'q', ticks: 1, watches: [{ on: 'x', extra: 1 }] })).toThrow();
    expect(() => ForecastAsk.parse({ query: 'q', ticks: 1, watches: Array.from({ length: 33 }, () => ({ on: 'x' })) })).toThrow();
    expect(() => ForecastAsk.parse({ query: 'q', ticks: 1, tick_length: 0 })).toThrow();
  });
});
