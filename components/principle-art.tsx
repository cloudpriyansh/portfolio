import type { CSSProperties, ReactNode } from 'react';

/*
 * The three drawings over the principles (About). They are finished as rendered; scrolling draws them and moves their
 * parts (enhance/principles.ts, by the data attributes): the gears turn in mesh, the plates come apart, the compass
 * swings on its needle and leaves its arc. All coordinates are worked out here, so nothing is scaled and lines stay even.
 */
const f = (n: number) => +n.toFixed(2);
const path = (points: number[][], close = true) => `M${points.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}${close ? 'Z' : ''}`;
const Line = ({ d, ...rest }: { d: string; fill?: string; strokeWidth?: number }) => <path d={d} pathLength={1} {...rest}/>;
const frame: CSSProperties = { display: 'block', width: '100%', height: 150, overflow: 'visible', color: 'var(--accent)', marginBottom: 10 };

/** The body all three share: 1.5px lines, filled with the page so nearer parts cover farther ones. */
function Drawing({ name, children }: { name: string; children: ReactNode }) {
  return <svg data-principle={name} viewBox="0 0 240 150" preserveAspectRatio="xMinYMid" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" aria-hidden="true" focusable="false" style={frame}>{children}</svg>;
}

/** Teeth of one size (module 7) mesh: a wheel's pitch radius is 3.5px a tooth. `turn` puts tooth or gap where the wheels meet. */
const MODULE = 3.5;
function gear(teeth: number, cx: number, cy: number, turn: number) {
  const r = teeth * MODULE, step = Math.PI * 2 / teeth, points: number[][] = [];
  for (let i = 0; i < teeth; i++) for (const [share, radius] of [[-.31, r - 5.4], [-.17, r + 4.6], [.17, r + 4.6], [.31, r - 5.4]]) {
    const a = turn + (i + share) * step;
    points.push([cx + radius * Math.cos(a), cy + radius * Math.sin(a)]);
  }
  return path(points);
}
const rad = (degrees: number) => degrees * Math.PI / 180;
// Three wheels in a row: 12, 9 and 7 teeth. Each next one shows a gap where the one before has a tooth.
const A = { teeth: 12, x: 54, y: 84, turn: rad(-24) };
const B = { teeth: 9, x: A.x + 21 * MODULE * Math.cos(rad(-24)), y: A.y + 21 * MODULE * Math.sin(rad(-24)), turn: rad(-24 + 180 + 20) };
const turnAt = (from: typeof B, to: number, teeth: number) => {
  // How far `from`'s nearest tooth is off the line to the next wheel, carried over to that wheel's own pitch.
  const step = 2 * Math.PI / from.teeth, off = ((to - from.turn) / step) % 1;
  return to + Math.PI + (off + .5) * 2 * Math.PI / teeth;
};
const C = { teeth: 7, x: B.x + 16 * MODULE * Math.cos(rad(38)), y: B.y + 16 * MODULE * Math.sin(rad(38)), turn: turnAt(B, rad(38), 7) };

function Gears() {
  return <Drawing name="gears">
    <g strokeWidth={1} opacity={.42} strokeDasharray="9 3 2 3" data-late>
      <path d={path([[A.x, A.y], [B.x, B.y], [C.x, C.y]], false)}/>
    </g>
    {[A, B, C].map(({ teeth, x, y, turn }, i) => <g key={teeth} data-gear={i ? (i === 1 ? -A.teeth / teeth : A.teeth / teeth) : 1} style={{ transformOrigin: `${f(x)}px ${f(y)}px` }}>
      <Line d={gear(teeth, x, y, turn)} fill="var(--surface)"/>
      <circle cx={f(x)} cy={f(y)} r={f(teeth * 1.05)} pathLength={1}/>
      {Array.from({ length: i ? 4 : 6 }, (_, hole) => { const a = turn + hole * Math.PI * 2 / (i ? 4 : 6); return <circle key={hole} cx={f(x + teeth * 1.9 * Math.cos(a))} cy={f(y + teeth * 1.9 * Math.sin(a))} r={i ? 1.9 : 3} strokeWidth={1.1} pathLength={1}/>; })}
    </g>)}
  </Drawing>;
}

/** A point on a plate: u to the right and down, v to the left and down, both -1..1, on the plate centred at (76, y). */
const HALF = 62, X = 76;
const iso = (y: number) => ([u, v]: number[]) => [X + (u - v) * HALF / 2, y + (u + v) * HALF / 5];
function Plate({ y, name, children }: { y: number; name: string; children: (at: ReturnType<typeof iso>) => ReactNode }) {
  const at = iso(y), down = ([px, py]: number[]) => [px, py + 5];
  const [top, right, front, left] = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(at);
  return <g data-plate={name}>
    <Line d={path([top, right, down(right), down(front), down(left), left])} fill="var(--surface)"/>
    <Line d={path([left, front, right], false)}/><Line d={path([front, down(front)], false)}/>
    <g strokeWidth={1.2}>{children(at)}</g>
  </g>;
}
function Layers() {
  const drum = (y: number, at: ReturnType<typeof iso>) => { const [x, base] = at([0, 0]); return `M${x - 13} ${base + y}a13 5.4 0 0 0 26 0`; };
  return <Drawing name="layers">
    <g strokeWidth={1} opacity={.45} strokeDasharray="3 4" data-late><path d={`M${X - HALF} 30V114M${X + HALF} 30V114`}/></g>
    <Plate y={114} name="low">{at => { const [x, y] = at([0, 0]); return <>
      <Line d={`M${x - 13} ${y - 13}a13 5.4 0 0 1 26 0a13 5.4 0 0 1 -26 0V${y + 5}a13 5.4 0 0 0 26 0V${y - 13}`} fill="var(--surface)"/>
      <Line d={drum(-7, at)}/><Line d={drum(-1, at)}/></>; }}</Plate>
    <Plate y={72} name="mid">{at => <>
      <Line d={path([[-.16, .28], [-.2, .8], [.32, .76]].map(at), false)}/><Line d={path([[.28, -.16], [.8, -.2], [.76, .32]].map(at), false)}/><Line d={path([[.14, -.06], [.46, .66]].map(at), false)}/></>}</Plate>
    <Plate y={30} name="top">{at => <>
      <Line d={path([[-.78, -.78], [.78, -.78], [.78, .78], [-.78, .78]].map(at))}/><Line d={path([[-.78, -.46], [.78, -.46]].map(at), false)}/>
      <Line d={path([[-.56, -.2], [.06, -.2], [.06, .5], [-.56, .5]].map(at))}/><Line d={path([[-.56, -.2], [.06, .5]].map(at), false)}/><Line d={path([[.06, -.2], [-.56, .5]].map(at), false)}/>
      <Line d={path([[.28, -.16], [.6, -.16]].map(at), false)}/><Line d={path([[.28, .12], [.6, .12]].map(at), false)}/><Line d={path([[.28, .4], [.5, .4]].map(at), false)}/></>}</Plate>
  </Drawing>;
}

// The compass stands on its needle at N and has drawn from 100 degrees up to its pencil P.
const N = [56, 88], P = [100, 88], TOP = [78, 20], R = P[0] - N[0], SWEEP = 100;
function leg([x, y]: number[], side: number) {
  const length = Math.hypot(x - TOP[0], y - TOP[1]), d = [(x - TOP[0]) / length, (y - TOP[1]) / length], n = [d[1] * side, -d[0] * side];
  const at = (along: number, out: number) => [TOP[0] + d[0] * along + n[0] * out, TOP[1] + d[1] * along + n[1] * out];
  return { body: path([at(8, -2.6), at(length - 13, -2.2), at(length - 13, 2.2), at(8, 2.6)]), tip: path([at(length - 13, 0), at(length, 0)], false) };
}
function Compass() {
  const start = [N[0] + R * Math.cos(rad(SWEEP)), N[1] + R * Math.sin(rad(SWEEP))];
  const legs = [leg(N, 1), leg(P, -1)];
  const edge = (t: number) => [150 + 74 * t, 22 + 106 * t]; // the set square's long side
  return <Drawing name="compass">
    <g strokeWidth={1} opacity={.42} data-late><circle cx={N[0]} cy={N[1]} r={R} strokeDasharray="4 4"/><path d={`M${N[0] - 6} ${N[1]}h12M${N[0]} ${N[1] - 6}v12`}/></g>
    <g data-square>
      <Line d={path([[150, 22], [150, 128], [224, 128]])} fill="var(--surface)"/><Line d={path([[162, 70], [162, 116], [194, 116]])}/>
      <g strokeWidth={1.1}>{Array.from({ length: 9 }, (_, i) => { const [x, y] = edge((i + 1.2) / 11), long = i % 4 ? 4 : 7; return <Line key={i} d={path([[x, y], [x - long * .82, y + long * .57]], false)}/>; })}</g>
    </g>
    <path data-arc pathLength={1} strokeWidth={2.4} d={`M${f(start[0])} ${f(start[1])}A${R} ${R} 0 0 0 ${P[0]} ${P[1]}`}/>
    <g data-compass={SWEEP} style={{ transformOrigin: `${N[0]}px ${N[1]}px` }}>
      {legs.map(({ body, tip }, i) => <g key={i}><Line d={body} fill="var(--surface)"/><Line d={tip}/></g>)}
      <Line d={path([[69, 57], [87, 57]], false)}/><Line d={path([[75.5, 53.5], [80.5, 53.5], [80.5, 60.5], [75.5, 60.5]])} fill="var(--surface)"/>
      <Line d={path([[75.8, 12], [75.8, 3], [80.2, 3], [80.2, 12]])} fill="var(--surface)"/>
      <circle cx={TOP[0]} cy={TOP[1]} r={8.5} pathLength={1} fill="var(--surface)"/><circle cx={TOP[0]} cy={TOP[1]} r={4} pathLength={1}/>
    </g>
  </Drawing>;
}

export const principleArt = [Gears, Layers, Compass];
