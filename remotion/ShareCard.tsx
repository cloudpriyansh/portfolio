import React from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { projects } from '../lib/content';
import { FONT, useFonts } from './fonts';
import { fallbackPalette, palettes } from './palettes';

/**
 * The 1200×630 share image for a project page: its name and stack on the
 * left, and its rendered cover plate on the right. Rendered after the plates,
 * so the card always shows the current cover, which carries the headline.
 */
export const ShareCard: React.FC<{ slug: string }> = ({ slug }) => {
  useFonts();
  const palette = palettes[slug] ?? fallbackPalette;
  const project = projects.find(item => item.id === slug);
  const name = project?.name ?? slug;
  const tech = (project?.technologies ?? []).slice(0, 3);
  const category = (project?.category ?? '').replace(/\s*&\s*/g, ' & ');

  return <AbsoluteFill style={{ background: palette.bg, overflow: 'hidden', fontFamily: FONT.sans, color: '#f7f8f5' }}>
    <AbsoluteFill style={{ background: `radial-gradient(55% 70% at 85% 60%, ${palette.glow}66, transparent 72%), radial-gradient(40% 50% at 0% 0%, ${palette.glow}33, transparent 80%), linear-gradient(180deg, ${palette.floor}, ${palette.bg})` }}/>
    <div style={{ position: 'absolute', left: 64, top: 64, width: 440, display: 'flex', flexDirection: 'column', height: 630 - 128 }}>
      <div style={{ fontFamily: FONT.mono, fontSize: 15, letterSpacing: 2.6, textTransform: 'uppercase', color: palette.accent }}>{category}</div>
      <div style={{ fontFamily: FONT.heading, fontWeight: 780, fontSize: name.length > 22 ? 50 : 60, lineHeight: 1.02, letterSpacing: -1.8, marginTop: 18 }}>{name}</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 26 }}>
        {tech.map(item => <span key={item} style={{ padding: '8px 15px', borderRadius: 99, fontSize: 19, fontWeight: 600, border: `1px solid ${palette.accent}66`, background: 'rgba(255,255,255,.07)', color: palette.hot }}>{item}</span>)}
      </div>
      <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: 12, fontSize: 19, color: 'rgba(247,248,245,.78)' }}>
        <span style={{ width: 10, height: 10, borderRadius: 99, background: palette.hot, boxShadow: `0 0 14px ${palette.hot}` }}/>
        Priyansh Dobariya · Full-stack & AI
      </div>
    </div>
    <div style={{ position: 'absolute', left: 548, top: 127, width: 600, height: 375, borderRadius: 18, overflow: 'hidden',
      boxShadow: `0 40px 90px rgba(0,0,0,.55), 0 0 80px ${palette.glow}55, 0 0 0 1px rgba(255,255,255,.16)` }}>
      <Img src={staticFile(`projects/plates/${slug}-1280.webp`)} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}/>
    </div>
  </AbsoluteFill>;
};
