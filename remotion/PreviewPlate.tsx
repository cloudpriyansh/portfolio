import React from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { projects } from '../lib/content';
import { FONT, useFonts } from './fonts';
import { Header } from './Header';
import { fallbackPalette, palettes } from './palettes';
import { previews } from './previews';

const TAU = Math.PI * 2;

/**
 * A cover plate made from the project's own live preview: the captured app
 * window, cropped to the moment that matters and tilted slightly in space on
 * the project's colour field, with one large callout. Every motion is periodic
 * over the composition, so the video loops and frame 0 doubles as the still.
 */
export const PreviewPlate: React.FC<{ slug: string }> = ({ slug }) => {
  useFonts();
  const frame = useCurrentFrame();
  const { width: W, height: H, durationInFrames } = useVideoConfig();
  const t = frame / durationInFrames;
  const palette = palettes[slug] ?? fallbackPalette;
  const preview = previews[slug];
  const name = projects.find(project => project.id === slug)?.name ?? slug;
  const u = H / 800; // layout unit: 1 at the 1280×800 cover

  const winLeft = W * .18, winTop = H * .3, winW = W * .8, winH = H * .82;
  const yaw = -9 + Math.sin(t * TAU) * 1.4, pitch = 4 + Math.cos(t * TAU) * .7;
  const float = Math.sin(t * TAU + .8) * 6 * u;
  const sheen = (t * 1.5) % 1;
  const pulse = .5 + .5 * Math.sin(t * TAU * 2);
  // The captured frame is 3:2. Either crop to a named region or zoom on a focus point.
  const drift = Math.sin(t * TAU) * .012;
  let imgW: number, imgX: number, imgY: number;
  if (preview.crop) {
    imgW = winW / preview.crop[2];
    imgX = -(preview.crop[0] + drift * .5) * imgW;
    imgY = -preview.crop[1] * (imgW / 1.5);
  } else {
    const zoom = preview.zoom ?? 1.3, focus = preview.focus ?? [.5, .4];
    imgW = winW * zoom;
    imgX = Math.min(0, Math.max(winW - imgW, winW / 2 - imgW * (focus[0] + drift)));
    imgY = Math.min(0, Math.max(winH - imgW / 1.5, winH * .42 - imgW / 1.5 * focus[1]));
  }
  const imgH = imgW / 1.5;
  const inset = preview.inset;
  const insetW = W * .31, insetH = inset ? insetW * (inset[3] / inset[2]) / 1.5 : 0;
  const insetImgW = inset ? insetW / inset[2] : 0;

  return <AbsoluteFill style={{ background: palette.bg, overflow: 'hidden', fontFamily: FONT.sans }}>
    <AbsoluteFill style={{ background: `radial-gradient(60% 55% at 62% 66%, ${palette.glow}70, transparent 70%), radial-gradient(45% 40% at 8% 12%, ${palette.glow}38, transparent 75%), linear-gradient(180deg, ${palette.floor}, ${palette.bg})` }}/>
    <AbsoluteFill style={{ backgroundImage: `radial-gradient(${palette.accent}22 1px, transparent 1.2px)`, backgroundSize: `${28 * u}px ${28 * u}px`, maskImage: 'radial-gradient(70% 70% at 60% 55%, #000, transparent 85%)', WebkitMaskImage: 'radial-gradient(70% 70% at 60% 55%, #000, transparent 85%)' }}/>

    <div style={{ position: 'absolute', left: winLeft, top: winTop + float, width: winW, height: winH, perspective: 2600 * u }}>
      <div style={{ position: 'absolute', inset: 0, transform: `rotateY(${yaw}deg) rotateX(${pitch}deg)`, transformOrigin: '25% 40%', borderRadius: 18 * u, overflow: 'hidden', background: '#0b1016',
        boxShadow: `0 ${50 * u}px ${110 * u}px rgba(0,0,0,.55), 0 0 ${90 * u}px ${palette.glow}66, 0 0 0 1px rgba(255,255,255,.16)` }}>
        <Img src={staticFile(preview.image)} style={{ position: 'absolute', left: imgX, top: imgY, width: imgW, height: imgH, display: 'block' }}/>
        {(preview.rings ?? []).map(([rx, ry], i) => {
          const phase = (t * 2 + i * .5) % 1;
          return <div key={i} style={{ position: 'absolute', left: imgX + rx * imgW, top: imgY + ry * imgH, width: 0, height: 0 }}>
            <div style={{ position: 'absolute', left: -46 * u, top: -46 * u, width: 92 * u, height: 92 * u, borderRadius: 22 * u, border: `${3 * u}px solid ${palette.hot}`, boxShadow: `0 0 ${24 * u}px ${palette.hot}` }}/>
            <div style={{ position: 'absolute', left: -46 * u, top: -46 * u, width: 92 * u, height: 92 * u, borderRadius: 22 * u, border: `${2 * u}px solid ${palette.hot}`, opacity: 1 - phase, transform: `scale(${1 + phase * .6})` }}/>
          </div>;
        })}
        <div style={{ position: 'absolute', top: 0, bottom: 0, width: '28%', left: `${-40 + sheen * 170}%`, background: 'linear-gradient(90deg, transparent, rgba(255,255,255,.1), transparent)', transform: 'skewX(-18deg)' }}/>
      </div>
    </div>

    {inset && <div style={{ position: 'absolute', left: preview.insetSide === 'right' ? W * .655 : W * .03, top: (preview.insetSide === 'right' ? H * .34 : H * .47) - float * .6, width: insetW, perspective: 2000 * u }}>
      {preview.insetLabel && <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 * u, marginBottom: 10 * u, padding: `${7 * u}px ${13 * u}px`, borderRadius: 99, background: palette.hot, color: palette.bg,
        fontFamily: FONT.mono, fontSize: 13 * u, fontWeight: 700, letterSpacing: 1.6 * u, textTransform: 'uppercase' }}><span style={{ width: 7 * u, height: 7 * u, borderRadius: 99, background: palette.bg }}/>{preview.insetLabel}</div>}
      <div style={{ position: 'relative', width: insetW, height: insetH, borderRadius: 16 * u, overflow: 'hidden', transform: `rotateY(${preview.insetSide === 'right' ? -6 : 6 - yaw * .2}deg)`,
        boxShadow: `0 ${40 * u}px ${90 * u}px rgba(0,0,0,.6), 0 0 0 ${2 * u}px ${palette.hot}aa, 0 0 ${50 * u}px ${palette.glow}88` }}>
        <Img src={staticFile(preview.image)} style={{ position: 'absolute', left: -inset[0] * insetImgW, top: -inset[1] * insetImgW / 1.5, width: insetImgW, height: insetImgW / 1.5, display: 'block' }}/>
      </div>
    </div>}
    <Header name={name} lines={preview.callout} palette={palette} width={W * .5} u={u} pulse={pulse} left={W * .045} top={H * .07}/>
    <div style={{ position: 'absolute', right: W * .045, top: H * .085, display: 'flex', alignItems: 'center', gap: 9 * u, padding: `${9 * u}px ${15 * u}px`, borderRadius: 99,
      border: `1px solid ${palette.accent}55`, background: 'rgba(0,0,0,.3)', fontFamily: FONT.mono, fontSize: 13 * u, letterSpacing: 2 * u, textTransform: 'uppercase', color: `${palette.accent}dd` }}>
      <span style={{ width: 7 * u, height: 7 * u, borderRadius: 99, background: '#ff5f57', opacity: .6 + pulse * .4 }}/>{preview.badge ?? 'Live preview · sample data'}
    </div>
  </AbsoluteFill>;
};
