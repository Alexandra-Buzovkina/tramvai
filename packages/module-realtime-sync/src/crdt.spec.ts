import { describe, expect, it } from '@jest/globals';
import { applyRgaOp, createRgaState, mergeRgaStates, rgaToString } from './crdt';

describe('crdt text (RGA-like merge)', () => {
  it('merges concurrent inserts deterministically', () => {
    const a = createRgaState('hello', 'a');
    const b = createRgaState('hello', 'b');

    applyRgaOp(a, { type: 'insert', id: 'a:ins1', prev: a.order[a.order.length - 1] ?? null, value: '!' });
    applyRgaOp(b, { type: 'insert', id: 'b:ins1', prev: b.order[b.order.length - 1] ?? null, value: '?' });

    const merged1 = mergeRgaStates(a, b);
    const merged2 = mergeRgaStates(b, a);

    expect(rgaToString(merged1)).toBe(rgaToString(merged2));
    expect(rgaToString(merged1)).toContain('hello');
    expect(rgaToString(merged1)).toContain('!');
    expect(rgaToString(merged1)).toContain('?');
  });

  it('merge is idempotent for same state', () => {
    const s = createRgaState('abc', 's1');
    const merged = mergeRgaStates(s, s);
    expect(rgaToString(merged)).toBe('abc');
  });
});
