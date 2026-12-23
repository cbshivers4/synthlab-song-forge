/**
 * Largest scale (minScale…maxScale) at which content fits a box without scrolling.
 * With maxScale above 1 a panel with room to spare grows, so its controls are never left small.
 * `measure(scale)` lays the content out at width / scale and returns its natural size,
 * so a smaller scale also gives the content more room across (rows reflow and get shorter).
 */
export function fitScale(
  width: number,
  height: number,
  measure: (scale: number) => { width: number; height: number },
  minScale = 0.55,
  maxScale = 1,
): number {
  const fits = (scale: number) => {
    const size = measure(scale);
    return size.height * scale <= height + 0.5 && size.width <= width / scale + 1;
  };
  const top = Math.max(1, maxScale);
  if (fits(top)) return top;
  const grow = top > 1 && fits(1);
  if (!grow && !fits(minScale)) return minScale;
  let lo = grow ? 1 : minScale;
  let hi = grow ? top : 1;
  for (let i = 0; i < 8; i++) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) lo = mid;
    else hi = mid;
  }
  return Math.floor(lo * 1000) / 1000;
}
