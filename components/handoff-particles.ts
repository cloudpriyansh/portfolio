// Loaded on activation. Each leg dissolves the packet into a bounded fan of
// streaks and gathers them at the next node, over the server-rendered diagram.
export function playHandoff(canvas: HTMLCanvasElement, signal: AbortSignal, onStage: (index: number) => void) {
  const context = canvas.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  const stopped = () => signal.aborted || document.hidden || reduce.matches || root.dataset.motion === 'paused';
  if (!context || stopped()) return;
  const ctx = context;

  const { width, height } = canvas.getBoundingClientRect();
  if (!width || !height) return;
  const density = Math.min(devicePixelRatio, 2);
  canvas.width = Math.round(width * density);
  canvas.height = Math.round(height * density);
  ctx.scale(density, density);
  const accent = getComputedStyle(canvas).getPropertyValue('--accent').trim();
  const legDuration = 1150;
  const start = performance.now();
  let frame = 0;
  let stage = 0;

  return new Promise<void>(resolve => {
    const theme = new MutationObserver(check);
    const view = new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) finish(); });
    function finish() {
      cancelAnimationFrame(frame);
      theme.disconnect();
      view.disconnect();
      signal.removeEventListener('abort', finish);
      reduce.removeEventListener('change', check);
      document.removeEventListener('visibilitychange', check);
      canvas.width = 0;
      canvas.height = 0;
      resolve();
    }
    function check() { if (stopped()) finish(); }

    function draw(now: number) {
      const time = Math.max(0, now - start) / legDuration;
      if (time >= 2 || stopped()) { finish(); return; }
      const leg = Math.floor(time);
      const t = time - leg;
      if (leg !== stage) { stage = leg; onStage(stage); }
      const x0 = width * (1 + 2 * leg) / 6;
      const travel = width / 3;
      const open = Math.sin(Math.PI * t);
      ctx.clearRect(0, 0, width, height);
      ctx.strokeStyle = accent;
      ctx.lineCap = 'round';
      // Three elliptical gates spread toward the destination as the packet traverses it.
      for (let ring = 1; ring <= 3; ring++) {
        const depth = ring / 4;
        ctx.beginPath();
        ctx.globalAlpha = open * .25;
        ctx.lineWidth = 1;
        ctx.ellipse(x0 + travel * depth, height / 2, 1 + depth * open * 4, 3 + depth * open * 14, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      for (let i = 0; i < 25; i++) {
        const row = Math.floor(i / 5) - 2;
        const col = i % 5 - 2;
        const flight = t + open * Math.sin(i * 2.4) * .16;
        const x = x0 + travel * flight + col * 1.8;
        const y = height / 2 + row * (1.8 + open * 5) + open * Math.sin(i * 4);
        ctx.beginPath();
        ctx.globalAlpha = .6 + .35 * Math.cos(i * 2);
        ctx.lineWidth = 1.8;
        ctx.moveTo(x, y);
        ctx.lineTo(x - 1 - open * travel * .09, y);
        ctx.stroke();
      }
      frame = requestAnimationFrame(draw);
    }
    theme.observe(root, { attributes: true, attributeFilter: ['data-motion'] });
    view.observe(canvas);
    signal.addEventListener('abort', finish, { once: true });
    reduce.addEventListener('change', check);
    document.addEventListener('visibilitychange', check);
    frame = requestAnimationFrame(draw);
  });
}
