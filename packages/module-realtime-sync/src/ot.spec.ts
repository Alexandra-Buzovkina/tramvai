import { describe, expect, it } from '@jest/globals';
import { applyOtOp, mergeOtText, toOtTextEnvelope, transformOtOp } from './ot';

describe('ot text transform', () => {
  it('merges two concurrent inserts at same position deterministically', () => {
    const base = 'abc';
    const opA = { type: 'insert' as const, pos: 1, text: 'X', baseRev: 0 };
    const opB = { type: 'insert' as const, pos: 1, text: 'Y', baseRev: 0 };

    // Server applies A first, then transforms B against A.
    const aApplied = applyOtOp(base, opA);
    const bTransformed = transformOtOp(opB, opA);
    const final1 = applyOtOp(aApplied, bTransformed);

    // Mirror order (B then A transformed against B) should converge for this simple case.
    const bApplied = applyOtOp(base, opB);
    const aTransformed = transformOtOp(opA, opB, { tieBreakLeft: true });
    const final2 = applyOtOp(bApplied, aTransformed);

    expect(final1).toBe('aXYbc');
    expect(final2).toBe('aXYbc');
  });

  it('mergeOtText transforms an incoming op against concurrent history', () => {
    const base = toOtTextEnvelope('hello', 0, []);
    const afterA = mergeOtText(base, { type: 'insert', pos: 5, text: '!', baseRev: 0 });
    const afterB = mergeOtText(afterA, { type: 'insert', pos: 0, text: 'Hi ', baseRev: 0 });

    expect(afterA.text).toBe('hello!');
    expect(afterB.text).toBe('Hi hello!');
    expect(afterB.rev).toBe(2);
  });
});
