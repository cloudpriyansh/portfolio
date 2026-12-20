import * as T from 'three';

// Authored positions use the same centred, y-down coordinates as the paper plane.
export const lerp = T.MathUtils.lerp;
export const ease = (from: number, to: number, t: number) => T.MathUtils.smoothstep(t, from, to);
export const ink = '#102134',
  milk = '#fff9e9',
  mint = '#c7ffa2',
  ice = '#abecff',
  gold = '#ffd58c';
export type Parent = T.Object3D;
export type Brush = CanvasRenderingContext2D;
type Paint = (c: Brush) => void;
export function pose<T extends Parent>(item: T, x = 0, y = 0, z = 0, s = 1, ry = 0, rz = 0, rx = 0) {
  item.visible = s > 0.002;
  item.position.set(x, -y, z);
  item.scale.setScalar(Math.max(0.001, s));
  item.rotation.set(rx, ry, -rz);
  return item;
}
export function group(parent: Parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  parent.add(g);
  return pose(g, x, y, z);
}
export function text(
  c: Brush,
  str: string,
  x: number,
  y: number,
  size: number,
  color = milk,
  weight = 650,
  maxWidth = 2000,
  align: CanvasTextAlign = 'center',
) {
  c.fillStyle = color;
  c.font = weight + ' ' + size + 'px "DM Sans", Arial, sans-serif';
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillText(str, x, y + size * 0.04, maxWidth);
}
export function rect(c: Brush, x: number, y: number, w: number, h: number, r: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x - w / 2, y - h / 2, w, h, r);
  c.fill();
}
function painted(w: number, h: number, paint: Paint, density = 1.65) {
  const canvas = document.createElement('canvas');
  const d = Math.min(density, 1024 / Math.max(w, h));
  canvas.width = Math.ceil(w * d);
  canvas.height = Math.ceil(h * d);
  const c = canvas.getContext('2d')!;
  c.translate(canvas.width / 2, canvas.height / 2);
  c.scale(d, d);
  paint(c);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 2;
  return map;
}
export function slab(w: number, h: number, d: number, r: number) {
  const a = w / 2,
    b = h / 2;
  const path = new T.Shape();
  path.moveTo(-a + r, -b);
  path.lineTo(a - r, -b);
  path.quadraticCurveTo(a, -b, a, -b + r);
  path.lineTo(a, b - r);
  path.quadraticCurveTo(a, b, a - r, b);
  path.lineTo(-a + r, b);
  path.quadraticCurveTo(-a, b, -a, b - r);
  path.lineTo(-a, -b + r);
  path.quadraticCurveTo(-a, -b, -a + r, -b);
  const bevel = Math.min(3, r * 0.45, d * 0.35);
  return new T.ExtrudeGeometry(path, {
    depth: d,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 3,
    curveSegments: 5,
  }).translate(0, 0, -d - bevel);
}

// A chapter owns all its GPU resources. Text and surface finishes are prepared only once.
export class Kit {
  root = new T.Group();
  private resources = new Set<{ dispose(): void }>();
  private cache = new Map<string, T.BufferGeometry>();
  private finishes = new Map<string, T.Material>();
  private alive = true;
  private warmRenderer?: T.WebGLRenderer;
  private ready(map: T.Texture) {
    if (!this.alive) return;
    const renderer = this.warmRenderer;
    if (renderer && !this.root.visible && !document.hidden && !renderer.getContext().isContextLost()) {
      renderer.initTexture(map);
    }
    this.invalidate();
  }
  private metal?: T.CanvasTexture;
  private matcap() {
    return (this.metal ??= this.own(
      painted(
        128,
        128,
        (c) => {
          const gr = c.createLinearGradient(-26, -64, 24, 64);
          ['#fff', '#b6ceea', '#fff', '#7e90ab', '#f4faff', '#455266', '#233342', '#a1b0c2', '#fff'].forEach(
            (v, i) => gr.addColorStop(i / 8, v),
          );
          c.fillStyle = gr;
          c.fillRect(-64, -64, 128, 128);
          const light = c.createRadialGradient(-37, 20, 0, -37, 20, 45);
          light.addColorStop(0, '#fff');
          light.addColorStop(1, '#fff0');
          c.fillStyle = light;
          c.fillRect(-64, -64, 128, 128);
        },
        1,
      ),
    ));
  }
  constructor(
    public small: boolean,
    public accent: string,
    private invalidate: () => void,
  ) {}
  own<T extends { dispose(): void }>(o: T) {
    this.resources.add(o);
    return o;
  }
  // Upload static faces ahead of the cut, outside the scroll handler.
  upload(renderer: T.WebGLRenderer) {
    this.warmRenderer = renderer;
    this.resources.forEach((value) => {
      if (value instanceof T.Texture && value.image) renderer.initTexture(value);
    });
  }
  dispose() {
    this.alive = false;
    this.warmRenderer = undefined;
    this.resources.forEach((r) => r.dispose());
    this.resources.clear();
  }
  geometry(id: string, create: () => T.BufferGeometry) {
    if (!this.cache.has(id)) this.cache.set(id, this.own(create()));
    return this.cache.get(id)!;
  }
  finish(color: string, flat = false) {
    const id = color + flat;
    if (!this.finishes.has(id))
      this.finishes.set(
        id,
        this.own(
          flat
            ? new T.MeshBasicMaterial({ color })
            : new T.MeshMatcapMaterial({ color, matcap: this.matcap() }),
        ),
      );
    return this.finishes.get(id)!;
  }
  mesh(parent: Parent, geo: T.BufferGeometry, mat: T.Material, x = 0, y = 0, z = 0) {
    this.own(geo);
    this.own(mat);
    const mesh = new T.Mesh(geo, mat);
    parent.add(mesh);
    return pose(mesh, x, y, z);
  }
  solid(parent: Parent, w: number, h: number, d: number, r: number, color: string, x = 0, y = 0, z = 0) {
    return this.mesh(
      parent,
      this.geometry([w, h, d, r].join('/'), () => slab(w, h, d, r)),
      this.finish(color),
      x,
      y,
      z,
    );
  }
  face(parent: Parent, w: number, h: number, paint: Paint, x = 0, y = 0, z = 1) {
    const map = this.own(painted(w, h, paint));
    return this.mesh(
      parent,
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.02, depthWrite: false }),
      x,
      y,
      z,
    );
  }
  // Keep the same opaque surface while the optional photograph loads. A late
  // decode can arrive during the result hold, when there are no scroll frames.
  poster(
    parent: Parent,
    src: string,
    w: number,
    h: number,
    paint: (c: Brush, img?: HTMLImageElement) => void,
  ) {
    const map = this.own(painted(w, h, paint, 2));
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (!this.alive) return;
      const c = map.image.getContext('2d')!;
      paint(c, img);
      map.needsUpdate = true;
      this.ready(map);
    };
    this.own({
      dispose: () => {
        img.onload = null;
      },
    });
    img.src = src;
    return this.mesh(parent, new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }));
  }
  card(parent: Parent, w: number, h: number, fill: string, paint: Paint, r = 18, d = 11, trim = '#a2b3c4') {
    const card = group(parent);
    this.solid(card, w, h, d, r, trim);
    this.face(card, w + 2, h + 2, (c) => {
      rect(c, 0, 0, w + 1, h + 1, r, fill);
      c.clip();
      const sheen = c.createLinearGradient(-w * 0.38, -h * 0.5, w * 0.4, h * 0.5);
      sheen.addColorStop(0, '#ffffff23');
      sheen.addColorStop(0.5, '#ffffff00');
      sheen.addColorStop(1, '#030e2014');
      c.fillStyle = sheen;
      c.fillRect(-w, -h, w * 2, h * 2);
      paint(c);
    });
    return card;
  }
  photo(parent: Parent, src: string, w: number, h: number, x = 0, y = 0, z = 2) {
    const map = this.own(
      new T.TextureLoader().load('/demos/' + src + '.webp', (texture) => {
        this.ready(texture);
      }),
    );
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 2;
    return this.mesh(
      parent,
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, alphaTest: 0.02 }),
      x,
      y,
      z,
    );
  }
  wire(parent: Parent, points: number[][], radius: number, color: string) {
    const curve = new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, -y, z)));
    const line = this.mesh(parent, new T.TubeGeometry(curve, 40, radius, 7, false), this.finish(color, true));
    return { curve, line };
  }
  batch(parent: Parent, geo: T.BufferGeometry, count: number, color = '#fff', flat = false) {
    const mesh = this.own(new T.InstancedMesh(this.own(geo), this.finish(color, flat), count));
    mesh.frustumCulled = false;
    parent.add(mesh);
    // Single program for coloured and monochrome instances, including the first chapter.
    mesh.setColorAt(0, new T.Color(0xffffff));
    const o = new T.Object3D();
    const shade = new T.Color(),
      tinted: boolean[] = [];
    const set = (i: number, x: number, y: number, z: number, w = 1, h = 1, d = 1, rz = 0, tint?: string) => {
      o.position.set(x, -y, z);
      o.scale.set(w, h, d);
      o.rotation.z = -rz;
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      mesh.instanceMatrix.needsUpdate = true;
      if (tint && !tinted[i]) {
        mesh.setColorAt(i, shade.set(tint));
        mesh.instanceColor!.needsUpdate = true;
        tinted[i] = true;
      }
    };
    return { mesh, set };
  }
}
export type Chapter = (k: Kit) => (progress: number) => void;
