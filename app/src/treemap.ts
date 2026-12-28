export interface Box { x: number; y: number; w: number; h: number }

/** Splits a rectangle into areas proportional to `sizes`, given largest first. */
export function treemap(sizes: number[], box: Box): Box[] {
  if (sizes.length === 0) return [];
  if (sizes.length === 1) return [box];
  const total = sizes.reduce((a, b) => a + b, 0);
  const at = (i: number) => sizes[i] ?? 0;
  let first = at(0);
  let n = 1;
  while (n < sizes.length - 1 && first + at(n) / 2 < total / 2) first += at(n++);
  const share = total > 0 ? first / total : 0.5;
  const wide = box.w >= box.h;
  const a = wide ? { ...box, w: box.w * share } : { ...box, h: box.h * share };
  const b = wide
    ? { ...box, x: box.x + a.w, w: box.w - a.w }
    : { ...box, y: box.y + a.h, h: box.h - a.h };
  return [...treemap(sizes.slice(0, n), a), ...treemap(sizes.slice(n), b)];
}
