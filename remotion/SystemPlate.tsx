import React from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { architectures, type ArchNode } from '../lib/narration';
import { projects } from '../lib/content';
import { FONT, useFonts } from './fonts';
import { fallbackPalette, kindColor, palettes, type Palette } from './palettes';
import { along, groundCurve, project, toPath, unproject, type Camera, type Projected, type Vec3 } from './projection';
import { stories, type Glyph } from './stories';

export type PlateProps = { slug: string };

const TAU = Math.PI * 2;
const FOCAL_AT: [number, number] = [.5, .855];
const LIFT_FOCAL = 112, LIFT = 56; // px between a node's foot and its card
const HERO_W = 500, SAT_W = 292;

/**
 * A project's cover plate: a close-up of the idea that makes it distinct,
 * staged on the site's blueprint floor. One focal node carries a signature
 * glyph; at most four stages feed it or follow it. The walkthrough on the
 * project page draws the full system, so the plate never repeats it.
 * Every motion is periodic over the composition, so the video loops.
 */
export const SystemPlate: React.FC<PlateProps> = ({ slug }) => {
  useFonts();
  const frame = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const t = frame / durationInFrames;
  const story = stories[slug];
  const arch = architectures[slug];
  const palette = palettes[slug] ?? fallbackPalette;
  const index = projects.findIndex(item => item.id === slug);
  const byId = Object.fromEntries(arch.nodes.map(node => [node.id, node]));

  const rest: Camera = { yaw: -.2, pitch: 1.02, distance: 1700, focal: 1250, cx: width / 2, cy: height * .52, target: { x: 0, y: 0, z: 0 } };
  const camera: Camera = { ...rest, yaw: rest.yaw + Math.sin(t * TAU) * .045, pitch: rest.pitch + Math.cos(t * TAU) * .012 };

  // Feet on the floor, placed in screen space at rest, then seen through the
  // moving camera so the scene has real parallax.
  const placed = [{ id: story.focal, at: FOCAL_AT }, ...story.nodes].map(({ id, at }) => {
    const foot = unproject(at[0] * width, at[1] * height, rest);
    const focal = id === story.focal;
    const lift = (focal ? LIFT_FOCAL : LIFT) / project(foot, rest).scale;
    return { id, foot, lift, focal };
  });
  const focalScale = project(placed[0].foot, camera).scale;
  const spot = Object.fromEntries(placed.map(p => [p.id, p]));

  const edges = story.edges.map(([from, to], i) => {
    const points = groundCurve(spot[from].foot, spot[to].foot).map(p => project(p, camera));
    return { key: `${from}-${to}`, points, d: toPath(points), phase: (i * .29) % 1, human: byId[to]?.kind === 'human' };
  });

  const grid = floorGrid(camera);
  const focalFoot = project(placed[0].foot, camera);
  const sweep = (t * 2) % 1;

  return <AbsoluteFill style={{ background: palette.bg, overflow: 'hidden', fontFamily: FONT.sans }}>
    <AbsoluteFill style={{ background: `radial-gradient(55% 50% at 50% 74%, ${palette.glow}66, transparent 72%), radial-gradient(80% 45% at 50% 0%, ${palette.floor}, transparent 80%)` }}/>
    <svg width={width} height={height} style={{ position: 'absolute', inset: 0 }}>
      <defs>
        <filter id="glow" filterUnits="userSpaceOnUse" x="0" y="0" width={width} height={height}><feGaussianBlur stdDeviation="7"/></filter>
        <filter id="soft" filterUnits="userSpaceOnUse" x="0" y="0" width={width} height={height}><feGaussianBlur stdDeviation="16"/></filter>
        <linearGradient id="fog" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={palette.bg} stopOpacity="1"/>
          <stop offset=".34" stopColor={palette.bg} stopOpacity=".35"/>
          <stop offset=".7" stopColor={palette.bg} stopOpacity="0"/>
        </linearGradient>
        <radialGradient id="vignette" cx=".5" cy=".55" r=".78">
          <stop offset=".6" stopColor="#000" stopOpacity="0"/>
          <stop offset="1" stopColor="#000" stopOpacity=".55"/>
        </radialGradient>
        <radialGradient id="packet"><stop offset="0" stopColor={palette.hot} stopOpacity="1"/><stop offset=".3" stopColor={palette.hot} stopOpacity=".55"/><stop offset="1" stopColor={palette.glow} stopOpacity="0"/></radialGradient>
        <linearGradient id="beam" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor={palette.hot} stopOpacity=".42"/>
          <stop offset=".55" stopColor={palette.glow} stopOpacity=".16"/>
          <stop offset="1" stopColor={palette.glow} stopOpacity="0"/>
        </linearGradient>
        <linearGradient id="sweep" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={palette.accent} stopOpacity="0"/>
          <stop offset=".5" stopColor={palette.accent} stopOpacity=".13"/>
          <stop offset="1" stopColor={palette.accent} stopOpacity="0"/>
        </linearGradient>
      </defs>

      {grid.map((line, i) => <path key={i} d={line.d} stroke={palette.accent} strokeOpacity={line.major ? .2 : .075} strokeWidth={line.major ? 1.1 : .7} fill="none"/>)}
      <rect x={-width * .9 + sweep * width * 2.8} y={0} width={width * .7} height={height} fill="url(#sweep)" transform="skewX(-26)"/>
      <rect width={width} height={height} fill="url(#fog)"/>

      {/* The focal stage: a glowing pool, turning drafting rings and pulses. */}
      <ellipse cx={focalFoot.x} cy={focalFoot.y} rx={260 * focalFoot.scale} ry={95 * focalFoot.scale} fill={palette.glow} opacity={.35} filter="url(#soft)"/>
      {[170, 250, 340].map((r, i) => <path key={r} d={ring(placed[0].foot, r, camera)} fill="none" stroke={palette.accent}
        strokeOpacity={.5 - i * .12} strokeWidth={i ? 1.1 : 1.8} pathLength={100}
        strokeDasharray={i === 1 ? '1.2 1.6' : i === 2 ? '18 6' : undefined} strokeDashoffset={(i % 2 ? 1 : -1) * t * 100}/>)}
      {[0, .5].map(offset => {
        const k = (t * 2 + offset) % 1;
        return <path key={offset} d={ring(placed[0].foot, 120 + k * 380, camera)} fill="none" stroke={palette.hot} strokeWidth={1.4} strokeOpacity={(1 - k) * .55}/>;
      })}

      {/* Floor pads under every other stage. */}
      {placed.slice(1).map(p => {
        const g = project(p.foot, camera), color = kindColor[byId[p.id].kind];
        return <g key={`pad-${p.id}`}>
          <ellipse cx={g.x} cy={g.y} rx={90 * g.scale} ry={34 * g.scale} fill={color} opacity={.2} filter="url(#soft)"/>
          <path d={ring(p.foot, 70, camera)} fill="none" stroke={color} strokeOpacity={.55} strokeWidth={1.1}/>
          <ellipse cx={g.x} cy={g.y} rx={6 * g.scale} ry={2.6 * g.scale} fill={color}/>
        </g>;
      })}

      {/* Connections with a glow, an arrowhead and two data packets each. */}
      {edges.map(edge => <g key={edge.key}>
        <path d={edge.d} stroke={palette.glow} strokeWidth={10} fill="none" opacity={.5} filter="url(#glow)"/>
        <path d={edge.d} stroke={palette.accent} strokeWidth={2.2} fill="none" opacity={.9} strokeDasharray={edge.human ? '7 7' : undefined}/>
        <Arrow points={edge.points} color={palette.accent}/>
      </g>)}
      {edges.flatMap(edge => [0, .5].map(offset => {
        const p = along(edge.points, (t * 2 + edge.phase + offset) % 1);
        return <g key={`${edge.key}-${offset}`}>
          <circle cx={p.x} cy={p.y} r={19 * p.scale} fill="url(#packet)"/>
          <circle cx={p.x} cy={p.y} r={3.6 * p.scale} fill={palette.hot}/>
        </g>;
      }))}

      {/* A light column from the focal stage up to its card, with rising motes. */}
      <Beam foot={focalFoot} top={project({ ...placed[0].foot, z: placed[0].lift }, camera)}/>
      {Array.from({ length: 16 }, (_, i) => {
        const k = (t * (1 + (i % 3)) + i * .137) % 1;
        const x = focalFoot.x + Math.sin(i * 2.4) * 170 * focalFoot.scale;
        const y = focalFoot.y - k * 230;
        return <circle key={i} cx={x} cy={y} r={1.4 + (i % 3) * .7} fill={palette.hot} opacity={Math.sin(k * Math.PI) * .75}/>;
      })}

      {/* Stems from each foot up to its card. */}
      {placed.map(p => {
        const g = project(p.foot, camera), top = project({ ...p.foot, z: p.lift }, camera);
        return <line key={`s-${p.id}`} x1={g.x} y1={g.y} x2={top.x} y2={top.y} stroke={p.focal ? palette.hot : kindColor[byId[p.id].kind]} strokeOpacity={.6} strokeWidth={1.3} strokeDasharray="3 4"/>;
      })}
      <rect width={width} height={height} fill="url(#vignette)"/>
    </svg>

    {placed.slice(1).sort((a, b) => project(b.foot, camera).depth - project(a.foot, camera).depth).map((p, i) => {
      const top = project({ ...p.foot, z: p.lift }, camera);
      const s = Math.max(.84, Math.min(1.06, Math.sqrt(project(p.foot, camera).scale / focalScale)));
      return <Satellite key={p.id} node={byId[p.id]} at={top} scale={s} bob={Math.sin(t * TAU + i * 1.9) * 4}/>;
    })}
    <Hero node={byId[story.focal]} override={story.focalOverride} glyph={story.glyph} palette={palette} t={t}
      at={project({ ...placed[0].foot, z: placed[0].lift }, camera)} bob={Math.sin(t * TAU + .6) * 5}/>

    <div style={{ position: 'absolute', left: 52, top: 66, display: 'flex', alignItems: 'center', gap: 14, color: palette.accent, fontFamily: FONT.mono, fontSize: 15, letterSpacing: 3, textTransform: 'uppercase' }}>
      <span style={{ border: `1px solid ${palette.accent}77`, padding: '6px 10px', borderRadius: 5 }}>Fig. {String(index + 1).padStart(2, '0')}</span>
      <span style={{ opacity: .8 }}>System plate</span>
    </div>
    <div style={{ position: 'absolute', right: 52, bottom: 64, color: palette.accent, opacity: .62, fontFamily: FONT.mono, fontSize: 12.5, letterSpacing: 2.4, textTransform: 'uppercase' }}>
      Illustration · from the project architecture
    </div>
  </AbsoluteFill>;
};

function floorGrid(camera: Camera) {
  const extent = 2400, step = 100, lines: { d: string; major: boolean }[] = [];
  for (let v = -extent; v <= extent; v += step) {
    const major = Math.round(v / step) % 4 === 0;
    const a = project({ x: v, y: -extent, z: 0 }, camera), b = project({ x: v, y: extent, z: 0 }, camera);
    const c = project({ x: -extent, y: v, z: 0 }, camera), d = project({ x: extent, y: v, z: 0 }, camera);
    lines.push({ d: `M${a.x} ${a.y}L${b.x} ${b.y}`, major }, { d: `M${c.x} ${c.y}L${d.x} ${d.y}`, major });
  }
  return lines;
}

/** A circle of world radius r on the floor, seen in perspective. */
function ring(center: Vec3, r: number, camera: Camera) {
  const points = Array.from({ length: 73 }, (_, i) => project({ x: center.x + Math.cos(i / 72 * TAU) * r, y: center.y + Math.sin(i / 72 * TAU) * r, z: 0 }, camera));
  return toPath(points) + 'Z';
}

const Arrow: React.FC<{ points: Projected[]; color: string }> = ({ points, color }) => {
  const a = along(points, .82), b = along(points, .86);
  const angle = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI, size = 9 * Math.max(.7, b.scale);
  return <path d={`M${-size} ${-size * .62}L${size * .5} 0L${-size} ${size * .62}`} transform={`translate(${b.x} ${b.y}) rotate(${angle})`} fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"/>;
};

const Beam: React.FC<{ foot: Projected; top: Projected }> = ({ foot, top }) => {
  const bottomW = 70 * foot.scale, topW = HERO_W * .42;
  return <path d={`M${foot.x - bottomW} ${foot.y}L${foot.x + bottomW} ${foot.y}L${top.x + topW} ${top.y}L${top.x - topW} ${top.y}Z`} fill="url(#beam)"/>;
};

const tag = (color: string, size: number): React.CSSProperties => ({ display: 'flex', alignItems: 'center', gap: 9, fontFamily: FONT.mono, fontSize: size, letterSpacing: 2.4, textTransform: 'uppercase', color });

const Satellite: React.FC<{ node: ArchNode; at: Projected; scale: number; bob: number }> = ({ node, at, scale, bob }) => {
  const color = kindColor[node.kind];
  return <div style={{
    position: 'absolute', left: at.x, top: at.y + bob, width: SAT_W,
    transform: `translate(-50%, -100%) scale(${scale})`, transformOrigin: '50% 100%',
    padding: '17px 20px 19px', borderRadius: 14, color: '#f3f6f1',
    background: 'linear-gradient(165deg, rgba(255,255,255,.14), rgba(255,255,255,.035) 62%), rgba(8,12,18,.42)',
    border: '1px solid rgba(255,255,255,.2)',
    boxShadow: '0 22px 44px rgba(0,0,0,.42), inset 0 1px 0 rgba(255,255,255,.24)',
    backdropFilter: 'blur(8px)',
  }}>
    <div style={{ position: 'absolute', left: 20, right: 20, top: 0, height: 3, background: color, borderRadius: 3 }}/>
    <div style={tag(color, 13)}><span style={{ width: 8, height: 8, borderRadius: 2, background: color }}/>{node.kind}</div>
    <div style={{ fontFamily: FONT.heading, fontWeight: 680, fontSize: 30, lineHeight: 1.12, letterSpacing: -.6, marginTop: 10 }}>{node.label}</div>
    {node.note && <div style={{ fontSize: 17, lineHeight: 1.3, marginTop: 7, color: 'rgba(243,246,241,.68)' }}>{node.note}</div>}
  </div>;
};

const Hero: React.FC<{ node: ArchNode; override?: { label: string; kind: string; note?: string }; glyph: Glyph; palette: Palette; t: number; at: Projected; bob: number }> = ({ node, override, glyph, palette, t, at, bob }) => {
  const kind = override?.kind ?? node.kind, color = kindColor[node.kind];
  const label = override ? override.label : node.label, note = override ? override.note : node.note;
  return <div style={{
    position: 'absolute', left: at.x, top: at.y + bob, width: HERO_W,
    transform: 'translate(-50%, -100%)', transformOrigin: '50% 100%',
    padding: '24px 28px 26px', borderRadius: 20, color: '#f6f8f4',
    background: `linear-gradient(160deg, rgba(255,255,255,.2), rgba(255,255,255,.05) 55%), ${palette.bg}b8`,
    border: `1px solid ${palette.accent}88`,
    boxShadow: `0 34px 70px rgba(0,0,0,.5), 0 0 90px ${palette.glow}77, inset 0 1px 0 rgba(255,255,255,.3)`,
    backdropFilter: 'blur(10px)',
  }}>
    <div style={{ position: 'absolute', left: 28, right: 28, top: 0, height: 3, background: `linear-gradient(90deg, ${color}, ${palette.hot})`, borderRadius: 3 }}/>
    <div style={tag(color, 14)}><span style={{ width: 9, height: 9, borderRadius: 2, background: color, boxShadow: `0 0 12px ${color}` }}/>{kind}</div>
    {glyph.kind !== 'logo' && <>
      <div style={{ fontFamily: FONT.heading, fontWeight: 720, fontSize: 46, lineHeight: 1.04, letterSpacing: -1.4, marginTop: 12 }}>{label}</div>
      {note && <div style={{ fontSize: 20, lineHeight: 1.3, marginTop: 8, color: 'rgba(246,248,244,.7)' }}>{note}</div>}
    </>}
    <div style={{ marginTop: 20 }}><GlyphView glyph={glyph} palette={palette} t={t}/></div>
  </div>;
};

/** Smooth 0..1 bump that visits each of n items twice per loop. */
const focusOf = (t: number, i: number, n: number) => Math.pow(.5 + .5 * Math.cos(TAU * (t * 2 - i / n)), 3);

const GlyphView: React.FC<{ glyph: Glyph; palette: Palette; t: number }> = ({ glyph, palette, t }) => {
  const chip = (on: number): React.CSSProperties => ({
    padding: '9px 15px', borderRadius: 999, fontSize: 19, fontWeight: 560, whiteSpace: 'nowrap',
    border: `1px solid ${palette.accent}${on > .5 ? 'cc' : '55'}`,
    background: `rgba(255,255,255,${.05 + on * .14})`, color: on > .5 ? palette.hot : 'rgba(246,248,244,.82)',
    boxShadow: `0 0 ${on * 26}px ${palette.glow}`,
  });
  switch (glyph.kind) {
    case 'chips':
      return <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        {glyph.items.map((item, i) => <span key={item} style={chip(focusOf(t, i, glyph.items.length))}>{item}</span>)}
      </div>;
    case 'checks': {
      const phase = (t + .9) % 1, n = glyph.items.length;
      return <div style={{ display: 'grid', gap: 10 }}>
        {glyph.items.map((item, i) => {
          const done = Math.max(0, Math.min(1, (phase - (i + 1) / (n + 2)) / .05));
          return <div key={item} style={{ display: 'flex', alignItems: 'center', gap: 13, fontSize: 20, color: `rgba(246,248,244,${.55 + done * .4})` }}>
            <span style={{ width: 26, height: 26, borderRadius: 7, border: `1.5px solid ${palette.accent}`, background: `${palette.glow}${done > .5 ? 'cc' : '22'}`, display: 'grid', placeItems: 'center' }}>
              <svg width="16" height="16" viewBox="0 0 16 16"><path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke={palette.hot} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - done}/></svg>
            </span>{item}
          </div>;
        })}
      </div>;
    }
    case 'wave':
      return <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, height: 74 }}>
          {Array.from({ length: 40 }, (_, i) => {
            const env = Math.sin(Math.PI * (i + .5) / 40);
            const h = .18 + .82 * env * Math.abs(Math.sin(TAU * (t * 2 + i * .071)) * Math.sin(TAU * (t + i * .023) + 1));
            return <span key={i} style={{ width: 6, height: `${h * 100}%`, borderRadius: 3, background: `linear-gradient(${palette.hot}, ${palette.glow})` }}/>;
          })}
        </div>
        <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
          {glyph.items.map((item, i) => <span key={item} style={chip(focusOf(t, i, glyph.items.length))}>{item}</span>)}
        </div>
      </div>;
    case 'doc': {
      const sheen = (t * 2) % 1;
      return <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
        <div style={{ width: 170, padding: '16px 16px 18px', borderRadius: 8, background: '#f3efe6', boxShadow: '0 14px 30px rgba(0,0,0,.35)', position: 'relative', overflow: 'hidden' }}>
          <div style={{ fontFamily: FONT.mono, fontSize: 11, letterSpacing: 2, color: '#7a6c55' }}>PDF</div>
          {[.92, .78, .86, .64, .9, .7].map((w, i) => <div key={i} style={{ height: 7, width: `${w * 100}%`, marginTop: i ? 8 : 10, borderRadius: 3,
            background: i === 2 || i === 3 ? palette.glow : '#d6cfc0', boxShadow: i === 2 || i === 3 ? `0 0 14px ${palette.glow}` : undefined }}/>)}
          <div style={{ position: 'absolute', top: 0, bottom: 0, width: 50, left: `${-30 + sheen * 160}%`, background: 'linear-gradient(90deg, transparent, rgba(255,255,255,.7), transparent)', transform: 'skewX(-18deg)' }}/>
        </div>
        <svg width="40" height="24" viewBox="0 0 40 24"><path d="M2 12h32M26 5l8 7-8 7" fill="none" stroke={palette.accent} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
        <div style={{ display: 'grid', gap: 10 }}>
          <span style={chip(1)}>Passage</span>
          <span style={chip(focusOf(t, 0, 1))}>Source ↗</span>
        </div>
      </div>;
    }
    case 'gate': {
      const on = focusOf(t, 0, 1);
      return <div>
        <div style={{ display: 'flex', gap: 12 }}>
          <span style={{ ...chip(0), background: palette.hot, color: palette.bg, border: `1px solid ${palette.hot}`, boxShadow: `0 0 ${10 + on * 26}px ${palette.glow}`, padding: '11px 22px' }}>✓ {glyph.items[0]}</span>
          <span style={{ ...chip(0), padding: '11px 22px' }}>✎ {glyph.items[1]}</span>
        </div>
        <div style={{ fontSize: 18, marginTop: 14, color: 'rgba(246,248,244,.68)' }}>{glyph.note}</div>
      </div>;
    }
    case 'logo':
      return <div style={{ padding: '8px 0 2px' }}>
        <Img src={staticFile('projects/zyberon-brand.webp')} style={{ width: 400, height: 'auto', display: 'block' }}/>
        <div style={{ fontSize: 21, marginTop: 14, color: 'rgba(246,248,244,.78)' }}>{glyph.tagline}</div>
      </div>;
    case 'samples':
      return <div style={{ display: 'flex', gap: 14 }}>
        {glyph.items.map((item, i) => {
          const on = focusOf(t, i, glyph.items.length);
          return <div key={item.src} style={{ textAlign: 'center' }}>
            <Img src={staticFile(item.src)} style={{ width: 128, height: 128, objectFit: 'cover', borderRadius: 12, display: 'block',
              border: `2px solid ${on > .5 ? palette.hot : 'rgba(255,255,255,.25)'}`, boxShadow: `0 0 ${on * 30}px ${palette.glow}`, transform: `translateY(${-on * 6}px)` }}/>
            <div style={{ fontSize: 16, marginTop: 9, color: 'rgba(246,248,244,.75)' }}>{item.label}</div>
          </div>;
        })}
      </div>;
  }
};
