import * as T from 'three';
import { viewBox } from '../../flight/course';
import { colors, sequence } from '../sequence';
import type { Frame } from '../render';
import { Kit, type Chapter, ease, pose } from './kit';
import { recruitment, leads, voice, documentSearch } from './agents';
import { shopify, portrait, hotel, quote } from './commerce';
import { inbox, checkpoint, listings, trading } from './workflows';

const chapters: Record<string, Chapter> = {
  urecruits: recruitment,
  growstack: leads,
  'voice-agent': voice,
  mychatpdf: documentSearch,
  zyberon: shopify,
  sketchapaw: portrait,
  'hotel-social-n8n': hotel,
  'social-autonomous-n8n': inbox,
  'workforce-engine': checkpoint,
  'epulse-discovery': listings,
  'wrap-quote-agent': quote,
  'trading-engine': trading,
};
type Shot = { kit: Kit; seek: ReturnType<Chapter> };

// A single transparent surface leaves the navigation, captions and walkthrough in HTML.
export function createStage(canvas: HTMLCanvasElement, invalidate: () => void) {
  const context = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
    stencil: false,
  });
  if (!context) return;
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(30, 1, 10, 4400);
  // Only physical surfaces (the oak frame) use these lights. UI textures are
  // unlit and retain their contrast on every display.
  const key = new T.DirectionalLight(0xfff6e8, 2.35);
  key.position.set(-4, 6, 5);
  scene.add(new T.HemisphereLight(0xfff9f2, 0x998780, 1.55), key);
  const depth = 1550;
  camera.position.z = depth;
  const idle =
    typeof window.requestIdleCallback === 'function' && typeof window.cancelIdleCallback === 'function';
  let compact = false,
    w = 0,
    h = 0,
    scale = 1,
    scheduled = 0,
    anticipated = '',
    last = '',
    previousTime = 0,
    backwards = false,
    disposed = false;
  const cache = new Map<string, Shot>();
  function evict(id: string) {
    const entry = cache.get(id);
    if (entry) {
      scene.remove(entry.kit.root);
      entry.kit.dispose();
      cache.delete(id);
    }
  }
  function prepare(id: string) {
    let shot = cache.get(id);
    if (!shot) {
      const kit = new Kit(compact, colors[id][1], invalidate);
      shot = { kit, seek: chapters[id](kit) };
      kit.root.visible = false;
      scene.add(kit.root);
    }
    cache.delete(id);
    cache.set(id, shot);
    // Keep both sides of a cut, plus the last chapter for reverse scrolling.
    if (cache.size > 3) evict(cache.keys().next().value!);
    return shot;
  }
  function cancel() {
    if (scheduled) {
      if (idle) window.cancelIdleCallback(scheduled);
      else clearTimeout(scheduled);
    }
    scheduled = 0;
    anticipated = '';
  }
  function warm(next: string) {
    if (anticipated === next) return;
    cancel();
    if (!chapters[next] || cache.has(next)) return;
    anticipated = next;
    const load = () => {
      scheduled = 0;
      anticipated = '';
      if (disposed || document.hidden || context!.isContextLost()) return;
      const { kit } = prepare(next);
      kit.upload(renderer);
      // Start just this neighbour's programs in idle time. compile() lets
      // the driver link without polling for materials we might evict on a seek.
      renderer.compile(kit.root, camera, scene);
    };
    scheduled = idle ? window.requestIdleCallback(load, { timeout: 380 }) : window.setTimeout(load, 85);
  }
  let lastSample = 0,
    slowFrames = 0,
    constrained = false;
  function resize() {
    const width = canvas.clientWidth,
      height = canvas.clientHeight;
    if (!width || !height) return;
    const view = viewBox(width, height);
    if (compact !== view.small) {
      cancel();
      cache.forEach((_, id) => evict(id));
    }
    compact = view.small;
    scale = view.scale;
    w = width;
    h = height;
    const ratio = Math.min(
      devicePixelRatio,
      constrained ? 1.35 : compact ? 2 : 1.65,
      Math.sqrt((constrained ? 910000 : 1580000) / (w * h)),
    );
    const px = Math.round(w * ratio),
      py = Math.round(h * ratio);
    if (canvas.width !== px || canvas.height !== py) renderer.setSize(px, py, false);
    camera.aspect = w / h;
    camera.fov = (2 * Math.atan(h / (2 * scale * depth)) * 180) / Math.PI;
    camera.updateProjectionMatrix();
  }
  function render(f: Frame) {
    if (!w || !h || disposed || context!.isContextLost() || !chapters[f.id] || (f.mix && !chapters[f.next]))
      return false;
    // Use sustained missed frames, ignoring time at rest. Downshift once per
    // stage lifetime to avoid repeatedly reallocating the drawing buffer.
    const now = performance.now();
    const elapsed = now - lastSample;
    lastSample = now;
    if (!constrained && canvas.width > w * 1.35) {
      slowFrames = elapsed > 24 && elapsed < 100 ? slowFrames + 1 : Math.max(0, slowFrames - 2);
      if (slowFrames >= 12) {
        constrained = true;
        resize();
      }
    }
    cache.forEach((s) => (s.kit.root.visible = false));
    const p = ease(0, 1, f.mix),
      pop = ease(0.56, 1, f.intro);
    const horizontal = [
      'growstack',
      'mychatpdf',
      'sketchapaw',
      'social-autonomous-n8n',
      'epulse-discovery',
    ].includes(f.id);
    const dir = ['growstack', 'sketchapaw', 'epulse-discovery'].includes(f.id) ? 1 : -1;
    // Keep the framing identical at each end of a cut. A shallow, off-axis
    // dolly separates the moving layers without drifting while people read.
    const push = f.id === 'zyberon' || f.still ? 0 : Math.sin(Math.PI * f.t) ** 2;
    camera.position.set(push * (compact ? 26 : 64) * dir, push * 16, depth - push * (compact ? 32 : 70));
    camera.lookAt(0, 0, 0);
    function place(id: string, t: number, u: number) {
      const { kit, seek } = prepare(id);
      seek(t);
      const turn = Math.abs(u);
      const x = horizontal ? ((u * dir * w) / scale) * 1.07 : ((u * w) / scale) * 0.14;
      const y = horizontal ? ((turn * h) / scale) * 0.08 : ((-u * h) / scale) * 1.15;
      pose(
        kit.root,
        x,
        y,
        -turn * 290 - 275 * (1 - pop),
        1 - 0.125 * turn,
        horizontal ? u * dir * 0.73 : 0,
        u * 0.034,
        horizontal ? 0 : -u * 0.67 + (1 - pop) * 0.43,
      );
    }
    place(f.id, f.t, p);
    if (p > 0) place(f.next, 0, p - 1);
    const index = sequence.indexOf(f.id);
    // Both action and cut advance monotonically, even across the chapter boundary.
    const time = index + (f.t + f.mix) / 2;
    if (last !== f.id) {
      cancel();
      last = f.id;
    }
    if (previousTime !== time) backwards = time < previousTime;
    previousTime = time;
    const neighbour = sequence[index + (backwards ? -1 : 1)];
    if (neighbour && !f.still && p === 0 && f.intro > 0.95) warm(neighbour);
    renderer.render(scene, camera);
    return true;
  }
  return {
    render,
    resize,
    destroy() {
      disposed = true;
      cancel();
      cache.forEach((_, id) => evict(id));
      renderer.dispose();
      if (!context.isContextLost()) renderer.forceContextLoss();
    },
  };
}
