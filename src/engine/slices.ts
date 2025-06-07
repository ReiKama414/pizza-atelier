const TAU = Math.PI * 2;

/** Slice i covers angles [a0, a1]; slice 0 is centred at the top. */
export function sliceRange(n: number, i: number): [number, number] {
  const a0 = -Math.PI / 2 - Math.PI / n + (i * TAU) / n;
  return [a0, a0 + TAU / n];
}

export function sliceMid(n: number, i: number): number {
  const [a0, a1] = sliceRange(n, i);
  return (a0 + a1) / 2;
}

export interface SliceState {
  index: number;
  /** current offset from pizza centre (px) and rotation (rad) */
  ox: number;
  oy: number;
  rot: number;
  /** animation targets */
  tx: number;
  ty: number;
  trot: number;
  lifted: boolean;
  dragging: boolean;
}

export function restOffset(n: number, i: number, gap: number): { x: number; y: number } {
  const m = sliceMid(n, i);
  return { x: Math.cos(m) * gap, y: Math.sin(m) * gap };
}

export function makeSlices(n: number, gap: number): SliceState[] {
  return Array.from({ length: n }, (_, i) => {
    const o = restOffset(n, i, gap);
    return { index: i, ox: 0, oy: 0, rot: 0, tx: o.x, ty: o.y, trot: 0, lifted: false, dragging: false };
  });
}

const norm = (a: number) => ((a % TAU) + TAU) % TAU;

/** Is the point (relative to the slice's own origin, unrotated) inside the wedge? */
export function insideWedge(n: number, i: number, x: number, y: number, R: number): boolean {
  if (Math.hypot(x, y) > R) return false;
  const [a0] = sliceRange(n, i);
  return norm(Math.atan2(y, x) - a0) <= TAU / n;
}

/**
 * Hit-test in pizza-centre-relative coordinates, honouring each slice's own
 * offset and rotation. `order` is back-to-front draw order; hits are tested front-to-back.
 */
export function hitSlice(slices: SliceState[], n: number, px: number, py: number, R: number, order: number[]): number {
  for (let k = order.length - 1; k >= 0; k--) {
    const s = slices[order[k]];
    const dx = px - s.ox;
    const dy = py - s.oy;
    const c = Math.cos(-s.rot);
    const sn = Math.sin(-s.rot);
    if (insideWedge(n, s.index, dx * c - dy * sn, dx * sn + dy * c, R)) return s.index;
  }
  return -1;
}
