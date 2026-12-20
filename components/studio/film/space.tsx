import { useLayoutEffect, useRef, useState } from 'react';
import type { WorkItem } from '@/lib/scenes';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { ProjectLink } from '../../project-link';
import { motionReduced } from '../../tour/motion';
import { saveData } from '../hooks';
import './space.css';

const wrap = (x: number, n: number) => x - n * Math.floor(x / n + 0.5);
export default function Space({
  items,
  remember,
  initial,
}: {
  items: WorkItem[];
  remember: (s: string) => void;
  initial: string;
}) {
  const region = useRef<HTMLDivElement>(null);
  const go = useRef<(i: number) => void>(() => {});
  const [selected, focus] = useState(0);
  useLayoutEffect(() => {
    const world = region.current!,
      tiles = Array.from(world.querySelectorAll<HTMLElement>('article'));
    const length = tiles.length,
      rows = length >= 9 ? 3 : length >= 5 ? 2 : 1;
    const cols = Math.ceil(length / rows);
    let frame = 0,
      x = 0,
      y = 0,
      targetX = 0,
      targetY = 0,
      held = false,
      lastX = 0,
      lastY = 0,
      dist = 0,
      vx = 0,
      vy = 0,
      when = 0;
    const cell = (i: number) => [i % cols, Math.floor(i / cols)];
    function position() {
      frame = 0;
      const delta = motionReduced() || saveData() ? 1 : held ? 0.6 : 0.133;
      x += (targetX - x) * delta;
      y += (targetY - y) * delta;

      const w = tiles[0].offsetWidth + 38,
        h = tiles[0].offsetHeight + 36;
      let centre = 0,
        nearest = Infinity;
      tiles.forEach((tile, i) => {
        const [a, b] = cell(i),
          u = wrap(a - x, cols),
          v = wrap(b - y, rows);
        const d = Math.hypot(u, v);
        if (d < nearest) {
          nearest = d;
          centre = i;
        }
        const z = Math.min(1, d),
          depth = -z * 222;
        tile.style.transform =
          'translate(-50%, -50%) translate3d(' +
          u * w +
          'px,' +
          v * h +
          'px,' +
          depth +
          'px) rotateY(' +
          -u * 16 +
          'deg) rotateX(' +
          v * 9 +
          'deg)';
        tile.style.zIndex = String(Math.max(1, 100 - Math.round(d * 22)));
        tile.style.opacity = String(1 - z * 0.54);
      });
      focus(centre);
      if (Math.abs(targetX - x) + Math.abs(targetY - y) > 0.001) queue();
    }
    function queue() {
      if (!frame) frame = requestAnimationFrame(position);
    }
    go.current = (i) => {
      const [a, b] = cell((i + length) % length);
      targetX += wrap(a - targetX, cols);
      targetY += wrap(b - targetY, rows);
      queue();
    };
    const initialId = items.findIndex((item) => item.id === initial);
    [x, y] = cell(Math.max(initialId, 0));
    targetX = x;
    targetY = y;
    position();
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      held = true;
      dist = vx = vy = 0;
      when = e.timeStamp;
      lastX = e.clientX;
      lastY = e.clientY;
      targetX = x;
      targetY = y;
    };
    const move = (e: PointerEvent) => {
      if (!held) return;
      const dx = e.clientX - lastX,
        dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      dist += Math.abs(dx) + Math.abs(dy);
      if (dist < 6) return;
      if (!world.hasPointerCapture(e.pointerId)) world.setPointerCapture(e.pointerId);
      const dt = Math.max(8, e.timeStamp - when);
      const tx = -dx / (tiles[0].offsetWidth + 38),
        ty = rows > 1 ? -dy / (tiles[0].offsetHeight + 36) : 0;
      vx = 0.45 * vx + (0.55 * tx) / dt;
      vy = 0.45 * vy + (0.55 * ty) / dt;
      when = e.timeStamp;
      targetX += tx;
      targetY += ty;
      queue();
    };
    function up(e: PointerEvent) {
      if (!held) return;
      held = false;
      if (dist >= 6 && e.timeStamp - when < 80 && !motionReduced() && !saveData()) {
        const glide = (speed: number) => Math.max(-0.9, Math.min(0.9, speed * 119));
        targetX += glide(vx);
        targetY += glide(vy);
      }
      let d = Infinity,
        index = 0;
      tiles.forEach((_, i) => {
        const [a, b] = cell(i);
        const r = Math.hypot(wrap(a - targetX, cols), wrap(b - targetY, rows));
        if (r < d) {
          d = r;
          index = i;
        }
      });
      go.current(index);
    }
    const suppress = (e: MouseEvent) => {
      if (e.detail && dist >= 6) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    const observe = new ResizeObserver(queue);
    observe.observe(world);
    world.addEventListener('pointerdown', down);
    world.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    world.addEventListener('click', suppress, true);
    return () => {
      cancelAnimationFrame(frame);
      observe.disconnect();
      world.removeEventListener('pointerdown', down);
      world.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      world.removeEventListener('click', suppress, true);
    };
  }, [items, initial]);
  return (
    <div
      className="spatial"
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          const n = (selected + (e.key === 'ArrowLeft' ? -1 : 1) + items.length) % items.length;
          region.current?.querySelectorAll('a')[n]?.focus({ preventScroll: true });
        }
      }}
    >
      <div ref={region} className="space-world" onDragStart={(e) => e.preventDefault()}>
        {items.map((p, i) => (
          <article key={p.id} data-project-step="" id={p.id} onFocus={() => go.current(i)}>
            <ProjectLink
              slug={p.id}
              prefetch={false}
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey) remember(p.id);
              }}
            >
              <figure>
                <img src={p.poster} alt="" width="480" height="300" draggable={false} />
              </figure>
              {p.name} ↗
            </ProjectLink>
          </article>
        ))}
      </div>
      <nav aria-label="Spatial gallery">
        <button aria-label="Previous in space" onClick={() => go.current(selected - 1)}>
          <ArrowLeft />
        </button>
        <span aria-live="polite">{items[selected]?.name}</span>
        <button aria-label="Next in space" onClick={() => go.current(selected + 1)}>
          <ArrowRight />
        </button>
      </nav>
    </div>
  );
}
