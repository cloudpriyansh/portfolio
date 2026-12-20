import { Pen, ease, sin, PI } from './paint';
import { media, drawScene, bridge } from './scenes';
import { flightInFilm, viewBox, type FilmCue } from '../flight/course';
import { colors, fit } from './sequence';
import type { WorkItem } from '@/lib/scenes';

export type Frame = FilmCue;
function buffer() {
  const canvas = document.createElement('canvas');
  return canvas.getContext('2d')!;
}
// One scratch canvas for type compositing and match cuts. No video seeks or React renders per frame.
export function director(canvas: HTMLCanvasElement, items: WorkItem[], invalidate: () => void, animate: boolean) {
  const ctx = canvas.getContext('2d')!,
    second = buffer();
  let W = 0,
    H = 0,
    scale = 1,
    phone = false,
    disposed = false;
  const images = new Map<string, HTMLImageElement>();
  const load = (url: string) => {
    if (!images.has(url)) {
      const img = new Image();
      img.decoding = 'async';
      images.set(url, img);
      img.onload = () => {
        if (!disposed) invalidate();
      };
      img.src = url;
    }
    return images.get(url);
  };
  const screen = canvas.parentElement!;
  const surface = document.createElement('canvas');
  surface.setAttribute('aria-hidden', 'true');
  surface.style.pointerEvents = 'none';
  let gpu: ReturnType<typeof import('./three/director').createStage>;
  let attempted = false;
  function fallback() {
    surface.removeEventListener('webglcontextlost', fallback);
    gpu?.destroy();
    gpu = undefined;
    surface.remove();
    canvas.style.visibility = '';
    invalidate();
  }
  function enable() {
    if (attempted || !window.WebGL2RenderingContext) return;
    attempted = true;
    void import('./three/director')
      .then(({ createStage }) => {
        if (disposed) return;
        gpu = createStage(surface, invalidate);
        if (!gpu) return;
        canvas.before(surface);
        surface.addEventListener('webglcontextlost', fallback);
        gpu.resize();
        invalidate();
      })
      .catch(() => {
        if (!disposed) fallback();
      });
  }
  if (animate) enable();
  function resize() {
    gpu?.resize();
    const width = canvas.clientWidth,
      height = canvas.clientHeight;
    if (!height || !width) return;
    const view = viewBox(width, height);
    phone = view.small;
    const ratio = Math.min(2, devicePixelRatio, Math.sqrt(1780000 / (width * height)));
    W = Math.round(width * ratio);
    H = Math.round(height * ratio);
    if (W !== canvas.width || H !== canvas.height) {
      canvas.width = W;
      canvas.height = H;
    }
    scale = view.scale * ratio;
  }
  function fill(c: CanvasRenderingContext2D, id: string, t: number, tilt = 0, flight?: FilmCue) {
    c.resetTransform();
    c.clearRect(0, 0, W, H);
    c.setTransform(scale, 0, 0, scale, W / 2, H / 2);
    const [ink, light] = colors[id] || colors.growstack;
    const plane =
      flight && !flight.still && !tilt && (id === 'growstack' || id === 'voice-agent')
        ? flightInFilm(flight, phone)
        : null;
    const p = new Pen(c, phone, ink, light, tilt !== 0, plane);
    c.save();
    c.transform(1, tilt * 0.055, -tilt * 0.09, 1 - tilt * 0.07, tilt * 90, tilt * 11);
    if (colors[id]) drawScene(p, t, id, load);
    else {
      const fallback = items.find((item) => item.id === id);
      const poster = fallback && load(fallback.poster);
      if (poster?.naturalWidth) {
        const x = phone ? 278 : 380;
        c.drawImage(poster, -x, -x * 0.625, x * 2, x * 1.25);
      } else p.type(fallback?.name || id, 0, 0, 32);
    }
    c.restore();
  }
  // The edge is a continuous curve. Repaint only a narrow, slightly magnified ribbon
  // of the next scene to create refraction without sampling or copying pixels on the CPU.
  function liquid(k: number) {
    const edge = ease(0, 1, k),
      bend = sin(PI * k);
    const X = (1 - edge) * W,
      wave = W * bend * 0.138;
    const curve = (shift: number) => {
      const r = new Path2D();
      r.moveTo(X + shift - wave * 0.27, 0);
      r.bezierCurveTo(X + shift + wave * 2, H * 0.32, X + shift - wave * 1.7, H * 0.54, X + shift + wave * 0.5, H);
      return r;
    };
    const lens = Math.max(1, Math.min(W * 0.055, 68) * bend);
    const right = (shift: number) => {
      const path = curve(shift);
      path.lineTo(W + 100, H);
      path.lineTo(W + 100, 0);
      path.closePath();
      return path;
    };
    ctx.resetTransform();
    ctx.save();
    ctx.clip(right(0));
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(second.canvas, X * 0.68, 0, W, H);
    ctx.restore();
    ctx.save();
    const pane = right(-lens);
    pane.addPath(right(lens));
    ctx.clip(pane, 'evenodd');
    ctx.drawImage(
      second.canvas,
      X * 0.68 - W * 0.066 * bend,
      -H * 0.1 * bend,
      W * (1 + 0.14 * bend),
      H * (1 + 0.2 * bend),
    );
    const g = ctx.createLinearGradient(X - wave * 0.5, 0, X + wave * 0.5, H);
    g.addColorStop(0, '#ffffff08');
    g.addColorStop(0.35, '#e8fff852');
    g.addColorStop(0.54, '#b8fff921');
    g.addColorStop(1, '#faffff03');
    ctx.globalAlpha = bend;
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#eafffea1';
    ctx.lineWidth = 2;
    ctx.stroke(curve(-lens + 1));
    ctx.restore();
  }
  // A live crop of the running scene forms the ink of the two words. The camera travels into it.
  function title(progress: number) {
    const c = second;
    c.resetTransform();
    c.clearRect(0, 0, W, H);
    const pulse = ease(0.51, 0.99, progress),
      zoom = 1 + pulse ** 3 * 13;
    const fontSize = Math.min(W / 5.34, H / 2.23);
    c.save();
    c.translate(W / 2, H / 2);
    c.scale(zoom, zoom);
    c.translate(0.16 * fontSize * pulse, -0.45 * fontSize * pulse);
    c.font = '850 ' + fontSize + 'px Manrope, Arial';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.letterSpacing = -fontSize * 0.052 + 'px';
    c.fillStyle = '#eeffca';
    c.fillText('SELECTED', 0, -fontSize * 0.43);
    c.fillText('WORK', 0, fontSize * 0.47);
    c.restore();
    c.save();
    c.globalCompositeOperation = 'source-atop';
    c.globalAlpha = 0.55;
    c.drawImage(canvas, 0, 0, W, H);
    c.restore();
    ctx.resetTransform();
    ctx.save();
    ctx.globalAlpha = 1 - ease(0.56, 0.94, progress);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(c.canvas, 0, 0);
    ctx.restore();
  }
  function render(f: Frame) {
    if (!W || !H || disposed) return;
    if (!attempted && !f.still) enable();
    if (gpu) {
      try {
        const useGPU = gpu.render(f);
        surface.style.visibility = useGPU ? 'visible' : 'hidden';
        canvas.style.visibility = useGPU && f.intro >= 1 ? 'hidden' : 'visible';
        if (useGPU) {
          screen.dataset.renderer = 'three';
          if (f.intro < 1) {
            if (second.canvas.width !== W || second.canvas.height !== H) {
              second.canvas.width = W;
              second.canvas.height = H;
            }
            ctx.resetTransform();
            ctx.clearRect(0, 0, W, H);
            surface.style.opacity = String(ease(0.53, 0.9, f.intro));
            title(f.intro);
          } else surface.style.opacity = '1';
          return;
        }
      } catch {
        fallback();
      }
    }
    screen.dataset.renderer = 'flat';
    if (f.mix || f.intro < 1) {
      if (second.canvas.width !== W || second.canvas.height !== H) {
        second.canvas.width = W;
        second.canvas.height = H;
      }
    }
    if (!f.still && f.t > 0.48) media[f.next]?.forEach(load);
    if (f.intro < 1 && !f.still) {
      fill(ctx, f.id, f.intro < 0.68 ? fit(1 - f.intro * 1.25) : -0.15 * (1 - ease(0.68, 1, f.intro)));
      title(f.intro);
      return;
    }
    fill(ctx, f.id, f.t, -sin(f.mix * PI) * 0.75, f);
    if (f.mix > 0 && !f.still) {
      fill(second, f.next, 0, sin(f.mix * PI) * 1.2);
      liquid(f.mix);
      ctx.setTransform(scale, 0, 0, scale, W / 2, H / 2);
      bridge(new Pen(ctx, phone, ...(colors[f.id] || colors.growstack)), f.id, f.mix, load);
    }
  }
  resize();
  return {
    resize,
    render,
    destroy() {
      disposed = true;
      surface.removeEventListener('webglcontextlost', fallback);
      gpu?.destroy();
      surface.remove();
      canvas.style.visibility = '';
      delete screen.dataset.renderer;
      images.clear();
      second.canvas.width = 0;
    },
  };
}
