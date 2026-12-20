import * as T from 'three';
import { type Brush, type Kit, type Parent, slab, rect, text, milk } from './kit';

// Ink is rasterized once. Animate the layers and the light rather than repainting type on scroll.
export const muted = '#b6c5d3';
export const paper = '#f7f6f0';
export const graphite = '#152433';
export function line(c: Brush, x1: number, y1: number, x2: number, y2: number, color: string, width = 2) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.stroke();
}
export function left(
  c: Brush,
  s: string,
  x: number,
  y: number,
  size: number,
  color = milk,
  weight = 560,
  maxWidth = 1000,
) {
  text(c, s, x, y, size, color, weight, maxWidth, 'left');
}
export function check(c: Brush, x: number, y: number, color: string) {
  c.lineCap = 'round';
  line(c, x - 8, y, x - 2, y + 6, color, 3);
  line(c, x - 2, y + 6, x + 9, y - 7, color, 3);
}
const edges = new WeakMap<T.Mesh, T.Material>();
export function fade(mesh: T.Mesh, opacity: number) {
  mesh.visible = opacity > 0.003;
  (mesh.material as T.Material).opacity = opacity;
  const edge = edges.get(mesh);
  if (edge) edge.opacity = opacity;
}

// A baked penumbra and a one-pixel rim stay attached to the plane in perspective.
// The margin is part of the texture, so a shadow requires no second draw call.
export function panel(
  k: Kit,
  parent: Parent,
  w: number,
  h: number,
  fill: string,
  paint: (c: Brush) => void,
  radius = 16,
  edge = '#ffffff36',
) {
  const face = k.face(parent, w + 60, h + 60, (c) => {
    c.save();
    c.shadowColor = '#02091460';
    c.shadowBlur = 22;
    c.shadowOffsetY = 12;
    rect(c, 0, 0, w, h, radius, fill);
    c.restore();
    c.strokeStyle = edge;
    c.lineWidth = 2;
    c.stroke();
    c.clip();
    const wash = c.createLinearGradient(-w / 2, -h / 2, w / 3, h / 2);
    wash.addColorStop(0, '#ffffff0d');
    wash.addColorStop(0.6, '#ffffff00');
    wash.addColorStop(1, '#01070b08');
    c.fillStyle = wash;
    c.fillRect(-w / 2, -h / 2, w, h);
    paint(c);
  });
  if (h >= 90) {
    // Reuse side geometry between panels of equal dimensions. The cap is
    // already painted above, so only shade the rim at oblique viewing angles.
    const shell = k.geometry('rim/' + w + '/' + h + '/' + radius, () => {
      const geo = slab(w - 4, h - 4, 6, radius - 1);
      const side = geo.groups[1];
      geo.setDrawRange(side.start, side.count);
      return geo;
    });
    const body = k.mesh(
      face,
      shell,
      new T.MeshStandardMaterial({
        color: fill,
        roughness: 0.67,
        metalness: 0.12,
        transparent: true,
        depthWrite: false,
      }),
      0,
      0,
      -0.5,
    );
    body.renderOrder = -1;
    edges.set(face, body.material as T.Material);
  }
  return face;
}
