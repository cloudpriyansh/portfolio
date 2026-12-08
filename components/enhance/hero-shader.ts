// Living Blueprint hero: a WebGL drafting grid behind the hero stage. A cursor
// lens magnifies and inks the grid; the sheet inks in on start and drifts as
// the page scrolls. The copy side stays clear so the headline reads cleanly.
// Loaded after the page is interactive; never runs with reduced motion.

const VERTEX = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;

const FRAGMENT = `precision highp float;
uniform vec2 uSize;uniform float uDpr;uniform float uTime;uniform vec3 uMouse;uniform vec2 uStage;
uniform float uScroll;uniform float uInk;uniform vec3 uLine;uniform vec3 uHi;uniform float uNarrow;
float hash(float n){return fract(sin(n*127.1)*43758.5453);}
float rule(vec2 q,float size,float width){vec2 d=abs(fract(q/size-.5)-.5)*size;return 1.-smoothstep(width*.5,width*.5+1.,min(d.x,d.y));}
void main(){
  vec2 p=vec2(gl_FragCoord.x,uSize.y*uDpr-gl_FragCoord.y)/uDpr;
  float drift=uScroll*90.;
  vec2 toM=p-uMouse.xy;float md=length(toM);float R=150.;
  float lens=uMouse.z*(1.-smoothstep(R*.5,R,md));
  vec2 q=mix(p,uMouse.xy+toM*.7,lens)+vec2(0.,drift);
  float minor=rule(q,24.,1.);float major=rule(q,96.,1.25);
  float grain=hash(floor(q.x/96.)+floor(q.y/96.)*31.);
  float reveal=smoothstep(0.,.18,uInk*1.7-length(p-uStage)/1300.-grain*.15);
  vec2 uv=p/uSize;
  float calm=mix(smoothstep(.34,.6,uv.x),smoothstep(.42,.66,uv.y),uNarrow);
  float edge=smoothstep(0.,.08,uv.x)*smoothstep(0.,.08,1.-uv.x)*smoothstep(0.,.12,1.-uv.y);
  float base=(minor*.05+major*.11)*calm;
  float glass=(minor*.3+major*.36)*lens*calm;
  float ring=(1.-smoothstep(.5,1.6,abs(md-R)))*uMouse.z*.4*calm;
  float a=(base+glass+ring)*reveal*edge*(1.-uScroll*.85);
  vec3 col=mix(uLine,uHi,clamp(glass*1.2+ring,0.,1.));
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

/** Mounts the shader behind `hero`. Returns a cleanup function. */
export function startHeroShader(hero: HTMLElement): () => void {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, powerPreference: 'low-power' });
  if (!gl) return () => {};
  const vs = compile(gl, gl.VERTEX_SHADER, VERTEX), fs = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram()!;
  if (!vs || !fs) return () => {};
  gl.attachShader(program, vs); gl.attachShader(program, fs); gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return () => {};
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const u = (name: string) => gl.getUniformLocation(program, name);
  const uniforms = { size: u('uSize'), dpr: u('uDpr'), time: u('uTime'), mouse: u('uMouse'), stage: u('uStage'), scroll: u('uScroll'), ink: u('uInk'), line: u('uLine'), hi: u('uHi'), narrow: u('uNarrow') };

  // Behind the hero's content, above the page background. Inline styles: the
  // home page ships no utility CSS and this element only exists once loaded.
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none;opacity:0;transition:opacity .9s ease';
  hero.style.isolation = 'isolate';
  hero.prepend(canvas);

  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const start = performance.now();
  let frame = 0, visible = true, last = 0, dpr = 1, width = 0, height = 0;
  let mouseX = 0, mouseY = 0, targetX = 0, targetY = 0, lens = 0, lensTarget = 0, scroll = 0;
  let stageX = 0, stageY = 0;

  const colors = () => {
    const style = getComputedStyle(root);
    gl.uniform3fv(uniforms.line, rgb(style.getPropertyValue('--accent')));
    gl.uniform3fv(uniforms.hi, rgb(style.getPropertyValue('--ink')));
  };
  const measure = () => {
    const rect = hero.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, fine.matches ? 1.5 : 1);
    width = rect.width; height = rect.height;
    canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const stage = hero.querySelector<HTMLElement>('.character-space') ?? hero.querySelector<HTMLElement>('.hero-stage');
    const box = stage?.getBoundingClientRect();
    stageX = box ? box.left - rect.left + box.width / 2 : width * .72;
    stageY = box ? box.top - rect.top + box.height / 2 : height * .45;
    gl.uniform1f(uniforms.narrow, width < 760 ? 1 : 0);
  };
  const stopped = () => reduce.matches || root.dataset.motion === 'paused';

  const draw = (now: number) => {
    frame = 0;
    if (!visible || document.hidden || stopped()) return;
    // Coarse pointers render at 30 fps; the grid moves slowly.
    if (!fine.matches && now - last < 32) { frame = requestAnimationFrame(draw); return; }
    last = now;
    mouseX += (targetX - mouseX) * .18; mouseY += (targetY - mouseY) * .18; lens += (lensTarget - lens) * .12;
    const t = (now - start) / 1000;
    // Everything in CSS pixels; the shader divides by the pixel ratio.
    gl.uniform2f(uniforms.size, width, height);
    gl.uniform1f(uniforms.dpr, dpr);
    gl.uniform1f(uniforms.time, t);
    gl.uniform3f(uniforms.mouse, mouseX, mouseY, lens);
    gl.uniform2f(uniforms.stage, stageX, stageY);
    gl.uniform1f(uniforms.scroll, scroll);
    gl.uniform1f(uniforms.ink, Math.min(1, t / 1.8));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    frame = requestAnimationFrame(draw);
  };
  const run = () => {
    const off = stopped();
    canvas.style.opacity = off ? '0' : '1';
    if (!off && !frame && visible && !document.hidden) frame = requestAnimationFrame(draw);
  };

  const onPointer = (event: PointerEvent) => {
    if (!fine.matches || event.pointerType === 'touch') return;
    const rect = hero.getBoundingClientRect();
    targetX = event.clientX - rect.left; targetY = event.clientY - rect.top;
    if (lensTarget === 0) { mouseX = targetX; mouseY = targetY; }
    lensTarget = 1;
  };
  const onLeave = () => { lensTarget = 0; };
  const onScroll = () => {
    const rect = hero.getBoundingClientRect();
    scroll = Math.max(0, Math.min(1, -rect.top / Math.max(1, rect.height)));
  };
  const size = new ResizeObserver(() => { measure(); run(); });
  const view = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; run(); });
  const prefs = new MutationObserver(() => { colors(); run(); });
  size.observe(hero); view.observe(hero);
  prefs.observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-motion'] });
  hero.addEventListener('pointermove', onPointer, { passive: true });
  hero.addEventListener('pointerleave', onLeave);
  addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('visibilitychange', run);
  reduce.addEventListener('change', run);
  colors(); measure(); onScroll(); run();

  return () => {
    cancelAnimationFrame(frame);
    size.disconnect(); view.disconnect(); prefs.disconnect();
    hero.removeEventListener('pointermove', onPointer);
    hero.removeEventListener('pointerleave', onLeave);
    removeEventListener('scroll', onScroll);
    document.removeEventListener('visibilitychange', run);
    reduce.removeEventListener('change', run);
    canvas.remove();
    hero.style.isolation = '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  };
}
