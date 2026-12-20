import { clamp, mix, smooth } from './course';
import './paper.css';

// Six shared vertices fold from stationery to a glider. Project the valley down
// into the paper as the wings bank, so it stays visible even in an edge-on turn.
const template = `<svg class="paper-wake" width="1" height="1"><path/><path/></svg>
<div class="paper-craft">
<svg viewBox="-120 -120 240 240" width="120" height="120" fill="none" xmlns="http://www.w3.org/2000/svg">
 <defs>
  <linearGradient id="flight-top" x1="0" y1="0" x2=".3" y2="1">
   <stop stop-color="#fffffc"/><stop offset=".8" stop-color="#fff9e5"/><stop offset="1" stop-color="#dfdbc9"/>
  </linearGradient>
  <linearGradient id="flight-inner" x1="0" y1="0" x2="1" y2=".35">
   <stop stop-color="#47777c"/><stop offset="1" stop-color="#aedadd"/>
  </linearGradient>
  <linearGradient id="flight-wing" x1=".2" y1=".95" x2=".4" y2="0">
   <stop stop-color="#fffef1"/><stop offset=".85" stop-color="#eee8d5"/><stop offset="1" stop-color="#cccdc0"/>
  </linearGradient>
  <linearGradient id="flight-seal" x1="0" y1="0" x2="1" y2=".65">
   <stop stop-color="#f99155"/><stop offset="1" stop-color="#d24f21"/>
  </linearGradient>
 </defs>
 <g stroke="#25463b" stroke-opacity=".42" stroke-linejoin="round" stroke-width="1.4">
   <path fill="url(#flight-top)"/><path fill="url(#flight-inner)"/>
   <path fill="#acd8dc"/><path fill="url(#flight-wing)"/>
 </g>
 <g class="fold-marks">
   <path fill="#30695f"/><path fill="#ec743d"/><path stroke="white" stroke-width="1.25"/>
 </g>
 <g class="letter-face" stroke="#415e56" stroke-width="1.6" stroke-linejoin="round">
   <rect x="-90" y="-58" width="180" height="116" rx="6" fill="#d6e6df"/>
   <path fill="url(#flight-wing)" d="M-90 -55L0 1L90 -55V52Q90 58 84 58H-84Q-90 58 -90 52Z"/>
   <path fill="url(#flight-top)" d="M-88 55L-8 -8Q0 -14 8 -8L88 55Q86 58 83 58H-83Q-87 58 -88 55"/>
   <path class="letter-flap" fill="url(#flight-top)" d="M-89 -55L-8 7Q0 13 8 7L89 -55Q87 -58 83 -58H-83Q-87 -58 -89 -55Z"/>
   <g class="letter-seal"><circle r="15" cy="8" stroke="none" fill="url(#flight-seal)"/><path d="M-7 8l5 5 9-10" stroke-width="3" stroke="#fff" class="sent-tick"/></g>
 </g>
</svg>
</div>`;
export function makePaper() {
  const root = document.createElement('div');
  root.className = 'paper-flight';
  root.setAttribute('aria-hidden', 'true');
  root.innerHTML = template;
  const body = root.querySelector<HTMLElement>('.paper-craft')!;
  const panels = Array.from(root.querySelectorAll('svg g:first-of-type > path')).slice(0, 4);
  const marks = root.querySelectorAll('.fold-marks path');
  const mail = root.querySelector<SVGGElement>('.letter-face')!;
  const flap = root.querySelector<SVGPathElement>('.letter-flap')!;
  const seal = root.querySelector<SVGGElement>('.letter-seal')!;
  const wake = root.querySelectorAll('.paper-wake path');
  const trail: { x: number; y: number; time: number }[] = [];
  let last = '';
  function shape(fold: number, bank: number, letter: number) {
    const key = [fold.toFixed(3), bank.toFixed(2), letter.toFixed(3)].join('/');
    if (last === key) return;
    last = key;
    const c = Math.cos(bank),
      s = Math.sin(bank);
    const point = (x: number, y: number, z: number, u: number, v: number) => {
      const d = (z * c + y * s) * fold;
      const depth = 640 / (640 - d);
      return [mix(u, (x + d * 0.22) * depth, fold), mix(v, (y * c - z * s) * depth, fold)];
    };
    const tip = point(112, 0, 0, 90, -58),
      top = point(-92, -82, 10, -90, -58),
      left = point(-53, -10, 0, -90, -20),
      bottom = point(-92, 82, 10, 90, 58),
      right = point(-53, 10, 0, -90, 58),
      valley = point(-67, 0, -32, -90, 12);
    function path(el: Element, ...vertices: number[][]) {
      el.setAttribute('d', 'M' + vertices.map((pt) => pt.map((v) => v.toFixed(2)).join(' ')).join('L') + 'Z');
    }
    path(panels[0], top, left, tip);
    path(panels[1], left, valley, tip);
    path(panels[2], valley, right, tip);
    path(panels[3], bottom, right, tip);
    // A pair of ink stripes follows the wing crease through the whole fold.
    function edge(a: number[], k: number) {
      return [mix(a[0], tip[0], k), mix(a[1], tip[1], k)];
    }
    for (let i = 0; i < 2; i++) {
      const k = i ? 0.157 : 0.1,
        end = k + (i ? 0.019 : 0.043);
      path(marks[i], edge(top, k), edge(top, end), edge(left, end), edge(left, k));
    }
    path(marks[2], left, tip, right);
    mail.style.opacity = String(smooth((letter - 0.1) / 0.5));
    const angle = smooth((letter - 0.25) / 0.65);
    flap.setAttribute('transform', 'translate(0 -58) scale(1 ' + (2 * angle - 1) + ') translate(0 58)');
    seal.setAttribute('opacity', String(smooth((letter - 0.78) / 0.22)));
  }
  function streak(x: number, y: number, time: number, strength: number) {
    while (trail.length && (trail[0].time < time - 159 || trail.length > 12)) trail.shift();
    const last = trail[trail.length - 1];
    if (last && Math.hypot(x - last.x, y - last.y) > 130) trail.length = 0;
    if (strength > 0.04) trail.push({ x, y, time });
    let d = '';
    for (let i = trail.length - 1; i >= 0; i--) {
      const dx = trail[i].x - x,
        dy = trail[i].y - y;
      if (Math.hypot(dx, dy) > 196) break;
      d += (d ? 'L' : 'M') + dx.toFixed(1) + ' ' + dy.toFixed(1);
    }
    for (const path of wake) path.setAttribute('d', d);
    (wake[0].parentNode as SVGElement).style.opacity = String(clamp(strength));
  }
  function place(
    x: number,
    y: number,
    size: number,
    angle: number,
    bank: number,
    fold: number,
    letter: number,
    time: number,
    speed: number,
  ) {
    shape(fold, bank, letter);
    streak(x, y, time, speed);
    root.style.transform = 'translate3d(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px,0)';
    const scale = size / 100;
    body.style.transform =
      'perspective(620px) rotateZ(' + angle + 'rad) rotateY(' + -0.14 * fold + 'rad) scale(' + scale + ')';
    body.style.filter =
      'drop-shadow(0 ' +
      (2 + fold * size * 0.085).toFixed(1) +
      'px ' +
      (2 + fold * size * 0.061).toFixed(1) +
      'px rgba(7,35,41,.24))';
  }
  return {
    root,
    place,
    clear() {
      trail.length = 0;
    },
  };
}
