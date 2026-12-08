// A tiny perspective camera. The plates are drawn in 2D (SVG and absolutely
// positioned cards), so every element is projected here instead of relying on
// CSS 3D, which keeps depth sorting, shadows and glow fully under control.

export type Vec3 = { x: number; y: number; z: number };
export type Camera = { yaw: number; pitch: number; distance: number; focal: number; cx: number; cy: number; target: Vec3 };
export type Projected = { x: number; y: number; depth: number; scale: number };

export function project(p: Vec3, cam: Camera): Projected {
  // World: x right, y away from the viewer along the ground, z up.
  const dx = p.x - cam.target.x, dy = p.y - cam.target.y, dz = p.z - cam.target.z;
  const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
  const rx = dx * cy - dy * sy;
  const ry = dx * sy + dy * cy;
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  // Tilt the ground away from the camera.
  const depth = ry * cp + dz * sp + cam.distance;
  const up = -ry * sp + dz * cp;
  const scale = cam.focal / Math.max(1, depth);
  return { x: cam.cx + rx * scale, y: cam.cy - up * scale, depth, scale };
}

/** The ground point (z = 0) under a screen position: the inverse of project(). */
export function unproject(x: number, y: number, cam: Camera): Vec3 {
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const v = (y - cam.cy) / cam.focal;
  const ry = (v * cam.distance) / (sp - v * cp);
  const scale = cam.focal / (ry * cp + cam.distance);
  const rx = (x - cam.cx) / scale;
  const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
  return { x: cam.target.x + rx * cy + ry * sy, y: cam.target.y - rx * sy + ry * cy, z: 0 };
}

/** Samples a cubic Bézier on the ground plane (z = 0) between two points. */
export function groundCurve(a: Vec3, b: Vec3, steps = 28): Vec3[] {
  const mx = (b.x - a.x) * .5;
  const c1 = { x: a.x + mx, y: a.y, z: 0 }, c2 = { x: b.x - mx, y: b.y, z: 0 };
  const out: Vec3[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, u = 1 - t;
    out.push({
      x: u * u * u * a.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * b.x,
      y: u * u * u * a.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * b.y,
      z: 0,
    });
  }
  return out;
}

export const toPath = (points: Projected[]) => points.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('');

/** Point at fraction t (0..1) along a polyline, by arc length. */
export function along(points: Projected[], t: number): Projected {
  const lengths = [0];
  for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  const target = lengths[lengths.length - 1] * Math.min(1, Math.max(0, t));
  let i = 1;
  while (i < lengths.length - 1 && lengths[i] < target) i++;
  const span = lengths[i] - lengths[i - 1] || 1, k = (target - lengths[i - 1]) / span;
  const a = points[i - 1], b = points[i];
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, depth: a.depth + (b.depth - a.depth) * k, scale: a.scale + (b.scale - a.scale) * k };
}
