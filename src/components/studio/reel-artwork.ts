import { reelTapeRadius } from "@/lib/synclab/reel-audio";

/** Shared physical flange geometry for the shelf and the loaded reel. */
export function reelFlange(finish: string, size: number) {
  const plastic = size < 10;
  const count = plastic ? 6 : finish === "black" ? 4 : 3;
  const spread = plastic ? 0.28 : count === 4 ? 0.4 : 0.62;
  const inner = plastic ? 48 : 44;
  const outer = plastic ? 96 : 100;
  const windows = Array.from({ length: count }, (_, i) => {
    const t = (i * 2 * Math.PI) / count;
    const p = (r: number, a: number) => `${120 + r * Math.sin(a)} ${120 - r * Math.cos(a)}`;
    return `M${p(inner, t - spread * 0.9)} L${p(outer, t - spread)} A${outer} ${outer} 0 0 1 ${p(outer, t + spread)} L${p(inner, t + spread * 0.9)} A${inner} ${inner} 0 0 0 ${p(inner, t - spread * 0.9)}Z`;
  });
  return { count, plastic, path: `M120 6a114 114 0 1 0 0.01 0Z ${windows.join(" ")}` };
}

/** Lower outside common tangent between a changing tape pack and its guide roller. */
export function reelThreadSide(fill: number, right: boolean) {
  const radius = reelTapeRadius(fill) * 1.15;
  const dx = 32,
    dy = 158,
    guideRadius = 12;
  const angle = Math.atan2(dy, dx) + Math.acos((radius - guideRadius) / Math.hypot(dx, dy));
  const nx = Math.cos(angle),
    ny = Math.sin(angle);
  const mirror = (x: number) => (right ? 600 - x : x);
  return {
    radius,
    pack: { x: mirror(144 + radius * nx), y: 138 + radius * ny },
    guide: { x: mirror(176 + guideRadius * nx), y: 296 + guideRadius * ny },
  };
}

export function reelThreadPath(progress: number) {
  const left = reelThreadSide(1 - progress, false),
    right = reelThreadSide(progress, true);
  const p = (point: { x: number; y: number }) => `${point.x} ${point.y}`;
  return `M${p(left.pack)} L${p(left.guide)} A12 12 0 0 0 176 308 H424 A12 12 0 0 0 ${p(right.guide)} L${p(right.pack)}`;
}
