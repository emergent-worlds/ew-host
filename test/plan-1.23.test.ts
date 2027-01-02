/** What a proposed change would do reaches the page with its decision (1.23), and the session's notices reach the host (command-center #575). */
import { describe, expect, it } from 'vitest';
import { AgentDecision, agentPlan } from '../src/protocol.js';
import { serverNotices } from '../src/play/cloud.js';

describe('a plan with a decision', () => {
  const decision = { proposal: 'p', text: 'Add a market?', kind: 'change', choices: ['do it'] };
  it('is optional, cut to what a page takes, and nothing where it holds nothing', () => {
    expect(AgentDecision.parse(decision)).toEqual(decision);
    const plan = agentPlan({ adds: ['a market', 7, ''], takes: [], unmet: ['x'.repeat(400)], missing: Array.from({ length: 30 }, (_, i) => `m${i}`), other: ['no'] })!;
    expect(Object.keys(plan)).toEqual(['adds', 'unmet', 'missing']);
    expect(plan.missing!.at(-1)).toBe('and 11 more');
    expect(AgentDecision.parse({ ...decision, plan }).plan).toEqual(plan);
    expect(agentPlan({ adds: [] })).toBeUndefined();
    expect(agentPlan(undefined)).toBeUndefined();
  });
  it('reads the notices a session server tells one person, and nothing from any other message', () => {
    expect(serverNotices({ ew: 2, notices: ['help'] })).toEqual(['help']);
    expect(serverNotices({ ew: 2, save: { state: 'saved' } })).toEqual([]);
  });
});
