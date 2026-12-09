export type OtInsertOp = {
  type: 'insert';
  pos: number;
  text: string;
  baseRev?: number;
  clientId?: string;
};

export type OtDeleteOp = {
  type: 'delete';
  pos: number;
  count: number;
  baseRev?: number;
  clientId?: string;
};

export type OtOp = OtInsertOp | OtDeleteOp;

export type OtTextEnvelope = {
  kind: 'ot-text';
  text: string;
  rev: number;
  history?: OtOp[];
};

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export const isOtOp = (value: unknown): value is OtOp => {
  if (!value || typeof value !== 'object') return false;
  const op = value as any;
  if (op.type === 'insert') {
    return typeof op.pos === 'number' && Number.isFinite(op.pos) && typeof op.text === 'string';
  }
  if (op.type === 'delete') {
    return typeof op.pos === 'number' && Number.isFinite(op.pos) && typeof op.count === 'number' && Number.isFinite(op.count);
  }
  return false;
};

export const isOtTextEnvelope = (value: unknown): value is OtTextEnvelope => {
  return Boolean(
    value &&
      typeof value === 'object' &&
      (value as any).kind === 'ot-text' &&
      typeof (value as any).text === 'string' &&
      typeof (value as any).rev === 'number'
  );
};

export const normalizeOtOp = (op: OtOp, textLength: number): OtOp | null => {
  if (op.type === 'insert') {
    const pos = clamp(Math.floor(op.pos), 0, textLength);
    if (!op.text) return null;
    return { ...op, pos };
  }

  const pos = clamp(Math.floor(op.pos), 0, textLength);
  const maxCount = Math.max(0, textLength - pos);
  const count = clamp(Math.floor(op.count), 0, maxCount);
  if (count <= 0) return null;
  return { ...op, pos, count };
};

export const applyOtOp = (text: string, op: OtOp): string => {
  const normalized = normalizeOtOp(op, text.length);
  if (!normalized) return text;

  if (normalized.type === 'insert') {
    return text.slice(0, normalized.pos) + normalized.text + text.slice(normalized.pos);
  }

  return text.slice(0, normalized.pos) + text.slice(normalized.pos + normalized.count);
};

// Transform opA against opB (opB has already been applied to the base state).
export const transformOtOp = (opA: OtOp, opB: OtOp, _options?: { tieBreakLeft?: boolean }): OtOp => {
  const tieBreakLeft = _options?.tieBreakLeft ?? false;

  if (opB.type === 'insert') {
    if (opA.type === 'insert') {
      if (opA.pos < opB.pos) return opA;
      if (opA.pos > opB.pos) return { ...opA, pos: opA.pos + opB.text.length };
      // Same position: deterministic tie-break (default shift incoming right).
      return tieBreakLeft ? opA : { ...opA, pos: opA.pos + opB.text.length };
    }

    // delete vs insert
    if (opB.pos <= opA.pos) {
      return { ...opA, pos: opA.pos + opB.text.length };
    }
    if (opB.pos >= opA.pos + opA.count) {
      return opA;
    }
    // Insert happened inside delete range: expand delete to cover inserted text.
    return { ...opA, count: opA.count + opB.text.length };
  }

  // opB is delete
  if (opA.type === 'insert') {
    if (opA.pos <= opB.pos) return opA;
    if (opA.pos >= opB.pos + opB.count) return { ...opA, pos: opA.pos - opB.count };
    return { ...opA, pos: opB.pos };
  }

  // delete vs delete
  const aStart = opA.pos;
  const aEnd = opA.pos + opA.count;
  const bStart = opB.pos;
  const bEnd = opB.pos + opB.count;

  if (aEnd <= bStart) return opA;
  if (bEnd <= aStart) return { ...opA, pos: aStart - opB.count };

  // Overlap: remove the part already deleted by opB.
  const overlapStart = Math.max(aStart, bStart);
  const overlapEnd = Math.min(aEnd, bEnd);
  const overlap = Math.max(0, overlapEnd - overlapStart);
  const newPos = aStart < bStart ? aStart : bStart;
  const newCount = Math.max(0, opA.count - overlap);
  return { ...opA, pos: newPos, count: newCount };
};

export const transformOtOpAgainstOps = (op: OtOp, against: OtOp[], options?: { tieBreakLeft?: boolean }): OtOp => {
  return against.reduce((acc, current) => transformOtOp(acc, current, options), op);
};

export const toOtTextEnvelope = (text: string, rev = 0, history: OtOp[] = []): OtTextEnvelope => ({
  kind: 'ot-text',
  text,
  rev,
  history,
});

export const ensureOtEnvelope = (value: unknown): OtTextEnvelope => {
  if (isOtTextEnvelope(value)) return value;
  if (typeof value === 'string') return toOtTextEnvelope(value, 0, []);
  return toOtTextEnvelope('', 0, []);
};

// Basic OT merge for a single incoming op against a current envelope.
// Transforms incoming op over operations after baseRev, then applies it.
export const mergeOtText = (
  current: unknown,
  incoming: unknown,
  options?: { tieBreakLeft?: boolean }
): OtTextEnvelope => {
  const base = ensureOtEnvelope(current);

  if (isOtOp(incoming)) {
    const history = base.history ?? [];
    const baseRev = typeof incoming.baseRev === 'number' ? incoming.baseRev : base.rev;
    const concurrent = history.slice(Math.max(0, baseRev));
    const transformed = normalizeOtOp(transformOtOpAgainstOps(incoming, concurrent, options), base.text.length);
    if (!transformed) return base;
    const text = applyOtOp(base.text, transformed);
    const nextHistory = [...history, transformed].slice(-1000);
    return toOtTextEnvelope(text, base.rev + 1, nextHistory);
  }

  if (isOtTextEnvelope(incoming)) {
    // If both are envelopes, prefer incoming when newer; otherwise keep base.
    if (incoming.rev >= base.rev) {
      return { ...incoming, history: incoming.history ?? base.history ?? [] };
    }
    return base;
  }

  if (typeof incoming === 'string') {
    if (incoming === base.text) return base;
    // Represent plain-string update as a replace (simple fallback).
    const deleteOp: OtOp | null = base.text.length ? { type: 'delete', pos: 0, count: base.text.length } : null;
    const insertOp: OtOp | null = incoming.length ? { type: 'insert', pos: 0, text: incoming } : null;
    let text = base.text;
    const ops: OtOp[] = [];
    if (deleteOp) {
      text = applyOtOp(text, deleteOp);
      ops.push(deleteOp);
    }
    if (insertOp) {
      text = applyOtOp(text, insertOp);
      ops.push(insertOp);
    }
    return toOtTextEnvelope(text, base.rev + ops.length, [...(base.history ?? []), ...ops].slice(-1000));
  }

  return base;
};
