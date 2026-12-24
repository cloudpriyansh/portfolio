// Living Blueprint hero: a WebGL drafting grid behind the hero stage. The sheet
// inks in once, drifts as the page scrolls, and flashes along the leading edge
// of the day/night sweep (the header dispatches `portfolio:theme-sweep`). The
// copy stays clear so the headline reads cleanly: beside two columns the grid
// fades in from the right, and once the stage sits under the copy (960px and
// below) it starts below the calls to action (uSplit).
// It renders on demand: a frame is drawn only when something changed (ink-in,
// scroll, resize, theme, sweep), never in an idle loop. Pausing motion keeps the
// last frame on screen. Loaded after the hero entrance; never with reduced motion.
import { DUR } from '../motion-tokens';

const VERTEX = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;

const FRAGMENT = `precision highp float;
uniform vec2 uSize;uniform float uDpr;uniform vec2 uStage;uniform float uScroll;uniform float uInk;
uniform vec3 uLine;uniform vec3 uHi;uniform float uNarrow;uniform float uSplit;uniform vec4 uSweep;
float hash(float n){return fract(sin(n*127.1)*43758.5453);}
float rule(vec2 q,float size,float width){vec2 d=abs(fract(q/size-.5)-.5)*size;return 1.-smoothstep(width*.5,width*.5+1.,min(d.x,d.y));}
void main(){
  vec2 p=vec2(gl_FragCoord.x,uSize.y*uDpr-gl_FragCoord.y)/uDpr;
  vec2 q=p+vec2(0.,uScroll*90.);
  float minor=rule(q,24.,1.);float major=rule(q,96.,1.25);
  float grain=hash(floor(q.x/96.)+floor(q.y/96.)*31.);
  float reveal=smoothstep(0.,.18,uInk*1.7-length(p-uStage)/1300.-grain*.15);
  vec2 uv=p/uSize;
  float calm=mix(smoothstep(.34,.6,uv.x),smoothstep(uSplit,uSplit+120.,p.y),uNarrow);
  float edge=smoothstep(0.,.08,uv.x)*smoothstep(0.,.08,1.-uv.x)*smoothstep(0.,.12,1.-uv.y)*smoothstep(0.,.12,uv.y);
  float base=(minor*.05+major*.11)*calm;
  float band=uSweep.w*(1.-smoothstep(0.,70.,abs(length(p-uSweep.xy)-uSweep.z)));
  float flash=(minor*.35+major*.5)*band;
  float a=(base*reveal+flash)*edge*(1.-uScroll*.85);
  vec3 col=mix(uLine,uHi,clamp(band*1.4,0.,1.));
  gl_FragColor=vec4(col*a,a);
}`;

function rgb(value: string): [number, number, number] {
  const hex = value.trim().replace('#', '');
  if (/^[0-9a-f]{6}$/i.test(hex)) return [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
  return [.19, .37, .28];
}

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
}

/** Detail of `portfolio:theme-sweep`: the sweep's centre and final radius (viewport px), its running animation, and how
    far the edge has come (0..1) at a given progress of it. */
export type ThemeSweep = { x: number; y: number; radius: number; animation: Animation; reach: (progress: number) => number };

/** Mounts the shader behind `hero`. `onInked` fires once the sheet has inked in. Returns a cleanup function. */
export function startHeroShader(hero: HTMLElement, onInked?: () => void): () => void {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, powerPreference: 'low-power' });
  if (!gl) { onInked?.(); return () => {}; }
  const vs = compile(gl, gl.VERTEX_SHADER, VERTEX), fs = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram()!;
  if (!vs || !fs) { onInked?.(); return () => {}; }
  gl.attachShader(program, vs); gl.attachShader(program, fs); gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { onInked?.(); return () => {}; }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const u = (name: string) => gl.getUniformLocation(program, name);
  const uniforms = { size: u('uSize'), dpr: u('uDpr'), stage: u('uStage'), scroll: u('uScroll'), ink: u('uInk'), line: u('uLine'), hi: u('uHi'), narrow: u('uNarrow'), split: u('uSplit'), sweep: u('uSweep') };

  // Behind the hero's content, above the page background. Inline styles: the
  // home page ships no utility CSS and this element only exists once loaded.
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none';
  hero.style.isolation = 'isolate';
  hero.prepend(canvas);

  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const stopped = () => reduce.matches || root.dataset.motion === 'paused';
  let frame = 0, visible = true, dpr = 1, width = 0, height = 0, scroll = 0, stageX = 0, stageY = 0;
  // Ink-in runs on its own clock, so a pause freezes it where it is. Paused from the start: drawn at once.
  let ink = stopped() ? 1 : 0, inkClock = 0, inked = false, shown = false;
  let sweep: (ThemeSweep & { left: number; top: number }) | null = null;

  const colors = () => {
    const style = getComputedStyle(hero);
    gl.uniform3fv(uniforms.line, rgb(style.getPropertyValue('--draft')));
    gl.uniform3fv(uniforms.hi, rgb(style.getPropertyValue('--ink')));
  };
  // The hero's page offset, kept from the last measure: the scroll handler must not read layout.
  let heroTop = 0;
  const measure = () => {
    const rect = hero.getBoundingClientRect();
    heroTop = rect.top + scrollY;
    dpr = Math.min(devicePixelRatio || 1, fine.matches ? 1.5 : 1);
    width = rect.width; height = rect.height;
    canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const stage = hero.querySelector<HTMLElement>('.portrait') ?? hero.querySelector<HTMLElement>('.hero-stage');
    const box = stage?.getBoundingClientRect();
    stageX = box ? box.left - rect.left + box.width / 2 : width * .72;
    stageY = box ? box.top - rect.top + box.height / 2 : height * .45;
    // Stacked when the stage starts below the copy (one column), whatever the viewport width. Layout offsets: no transforms.
    const copy = hero.querySelector<HTMLElement>('.hero-copy'), column = hero.querySelector<HTMLElement>('.hero-stage');
    const copyEnd = copy ? copy.offsetTop + copy.offsetHeight : height * .5;
    gl.uniform1f(uniforms.narrow, column && column.offsetTop >= copyEnd - 1 ? 1 : 0);
    gl.uniform1f(uniforms.split, copyEnd + 16);
  };

  const draw = (now: number) => {
    frame = 0;
    if (!visible || document.hidden) return;
    let again = false;
    if (ink < 1 && !stopped()) {
      if (inkClock) ink = Math.min(1, ink + (now - inkClock) / DUR.scene);
      inkClock = now;
      again = ink < 1;
    } else inkClock = 0;
    const band = [0, 0, 0, 0];
    if (sweep) {
      const timing = sweep.animation.effect?.getComputedTiming();
      const progress = typeof timing?.progress === 'number' ? timing.progress : 1;
      band[0] = sweep.x - sweep.left; band[1] = sweep.y - sweep.top;
      const reach = sweep.reach(progress);
      band[2] = sweep.radius * reach; band[3] = Math.sin(Math.PI * reach) * .9;
      if (timing?.progress == null || sweep.animation.playState === 'finished') sweep = null; else again = true;
    }
    gl.uniform2f(uniforms.size, width, height);
    gl.uniform1f(uniforms.dpr, dpr);
    gl.uniform2f(uniforms.stage, stageX, stageY);
    gl.uniform1f(uniforms.scroll, scroll);
    gl.uniform1f(uniforms.ink, ink);
    gl.uniform4f(uniforms.sweep, band[0], band[1], band[2], band[3]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!shown) { shown = true; hero.classList.add('has-shader'); }
    if (ink >= 1 && !inked) { inked = true; onInked?.(); }
    if (again) frame = requestAnimationFrame(draw);
  };
  /** Marks the sheet dirty: one frame is drawn on the next animation frame. */
  const invalidate = () => { if (!frame && visible && !document.hidden) frame = requestAnimationFrame(draw); };

  const onScroll = () => {
    if (!visible) return;
    const next = Math.max(0, Math.min(1, (scrollY - heroTop) / Math.max(1, height)));
    if (next !== scroll) { scroll = next; invalidate(); }
  };
  const onSweep = (event: Event) => {
    if (stopped()) return;
    const detail = (event as CustomEvent<ThemeSweep>).detail;
    const rect = hero.getBoundingClientRect();
    sweep = { ...detail, left: rect.left, top: rect.top };
    invalidate();
  };
  const onPrefs = () => { colors(); invalidate(); };
  const size = new ResizeObserver(() => { measure(); invalidate(); });
  const view = new IntersectionObserver(entries => { visible = entries[entries.length - 1].isIntersecting; if (visible) onScroll(); invalidate(); });
  const prefs = new MutationObserver(onPrefs);
  size.observe(hero); view.observe(hero);
  prefs.observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-motion'] });
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('portfolio:theme-sweep', onSweep);
  document.addEventListener('visibilitychange', invalidate);
  colors(); measure(); onScroll(); invalidate();

  return () => {
    cancelAnimationFrame(frame);
    size.disconnect(); view.disconnect(); prefs.disconnect();
    removeEventListener('scroll', onScroll);
    removeEventListener('portfolio:theme-sweep', onSweep);
    document.removeEventListener('visibilitychange', invalidate);
    canvas.remove();
    hero.classList.remove('has-shader');
    hero.style.isolation = '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  };
}
