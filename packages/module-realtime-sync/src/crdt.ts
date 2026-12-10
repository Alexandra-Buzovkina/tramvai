export type RgaId = string;

export type RgaNode = {
  id: RgaId;
  prev: RgaId | null;
  value: string;
  tombstone: boolean;
};

export type RgaState = {
  nodes: Record<RgaId, RgaNode>;
  order: RgaId[];
};

export type RgaInsertOp = {
  type: 'insert';
  id: RgaId;
  prev: RgaId | null;
  value: string;
};

export type RgaDeleteOp = {
  type: 'delete';
  id: RgaId;
};

export type RgaOp = RgaInsertOp | RgaDeleteOp;

const compareIds = (a: RgaId, b: RgaId) => (a < b ? -1 : a > b ? 1 : 0);

const emptyState = (): RgaState => ({ nodes: {}, order: [] });

const normalizeState = (state: RgaState | null | undefined): RgaState => {
  if (!state || typeof state !== 'object') {
    return emptyState();
  }
  if (!state.nodes || typeof state.nodes !== 'object') {
    state.nodes = {};
  }
  if (!Array.isArray(state.order)) {
    state.order = [];
  }
  return state;
};

export const createRgaState = (text = '', site = 'local'): RgaState => {
  const state: RgaState = { nodes: {}, order: [] };
  let prev: RgaId | null = null;
  Array.from(text).forEach((char, index) => {
    const id = `${site}:${index}`;
    state.nodes[id] = { id, prev, value: char, tombstone: false };
    state.order.push(id);
    prev = id;
  });
  return state;
};

const ensureOrder = (state: RgaState) => {
  const normalized = normalizeState(state);
  const children = new Map<RgaId | null, RgaNode[]>();
  Object.values(normalized.nodes).forEach((node) => {
    const list = children.get(node.prev) ?? [];
    list.push(node);
    children.set(node.prev, list);
  });

  // Deterministic sibling order: higher ids first (simple RGA tie-breaker).
  children.forEach((list) => list.sort((a, b) => compareIds(b.id, a.id)));

  const order: RgaId[] = [];
  const visit = (parent: RgaId | null) => {
    const list = children.get(parent) ?? [];
    for (const node of list) {
      order.push(node.id);
      visit(node.id);
    }
  };
  visit(null);

  // Append any orphaned nodes deterministically (defensive for malformed merges).
  if (order.length !== Object.keys(normalized.nodes).length) {
    const seen = new Set(order);
    Object.keys(normalized.nodes)
      .filter((id) => !seen.has(id))
      .sort(compareIds)
      .forEach((id) => order.push(id));
  }

  normalized.order = order;
};

export const rgaToString = (state?: RgaState | null): string => {
  if (!state || typeof state !== 'object' || !state.nodes || !Array.isArray(state.order)) {
    return '';
  }
  return state.order
    .map((id) => state.nodes[id])
    .filter((node) => node && !node.tombstone)
    .map((node) => node.value)
    .join('');
};

export const applyRgaOp = (state: RgaState | null | undefined, op: RgaOp): RgaState => {
  const target = normalizeState(state ?? undefined);

  if (!op || (op.type !== 'delete' && op.type !== 'insert')) {
    return target;
  }

  if (op.type === 'delete') {
    const node = target.nodes[op.id];
    if (node) {
      node.tombstone = true;
    }
    return target;
  }

  if (target.nodes[op.id]) {
    return target;
  }

  target.nodes[op.id] = {
    id: op.id,
    prev: op.prev ?? null,
    value: op.value,
    tombstone: false,
  };
  ensureOrder(target);
  return target;
};

export const mergeRgaStates = (
  a: RgaState | null | undefined,
  b: RgaState | null | undefined
): RgaState => {
  const merged: RgaState = { nodes: {}, order: [] };
  const aNodes = (a && typeof a === 'object' && a.nodes) || {};
  const bNodes = (b && typeof b === 'object' && b.nodes) || {};
  const ids = new Set([...Object.keys(aNodes), ...Object.keys(bNodes)]);

  ids.forEach((id) => {
    const left = aNodes[id];
    const right = bNodes[id];
    const base = left || right;
    if (!base) return;
    merged.nodes[id] = {
      id,
      prev: (left?.prev ?? right?.prev ?? null) as RgaId | null,
      value: left?.value ?? right?.value ?? '',
      tombstone: Boolean(left?.tombstone || right?.tombstone),
    };
  });

  ensureOrder(merged);
  return merged;
};

export const createInsertOp = (
  state: RgaState,
  prev: RgaId | null,
  value: string,
  id: RgaId
): RgaInsertOp => ({
  type: 'insert',
  id,
  prev,
  value,
});

export const createDeleteOp = (id: RgaId): RgaDeleteOp => ({ type: 'delete', id });

export type CrdtTextEnvelope = {
  kind: 'rga-text';
  state: RgaState;
  text: string;
};

export const toCrdtTextEnvelope = (state?: RgaState | null): CrdtTextEnvelope => {
  const normalized = normalizeState(state ?? undefined);
  return {
    kind: 'rga-text',
    state: normalized,
    text: rgaToString(normalized),
  };
};

export const isCrdtTextEnvelope = (value: unknown): value is CrdtTextEnvelope => {
  return Boolean(
    value &&
      typeof value === 'object' &&
      (value as any).kind === 'rga-text' &&
      (value as any).state &&
      typeof (value as any).state === 'object'
  );
};

export const mergeCrdtText = (left: unknown, right: unknown, site = 'local'): CrdtTextEnvelope => {
  const leftState = isCrdtTextEnvelope(left)
    ? left.state
    : createRgaState(typeof left === 'string' ? left : '', `${site}-l`);
  const rightState = isCrdtTextEnvelope(right)
    ? right.state
    : createRgaState(typeof right === 'string' ? right : '', `${site}-r`);
  return toCrdtTextEnvelope(mergeRgaStates(leftState, rightState));
};
