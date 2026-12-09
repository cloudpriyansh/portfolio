import React from 'react';
import { FONT } from './fonts';
import type { Palette } from './palettes';

/** The plate's title card: project name over a two-line headline, the second line lit. */
export const Header: React.FC<{ name: string; lines: [string, string]; palette: Palette; width: number; u: number; pulse: number; left: number; top: number }> = ({ name, lines, palette, width, u, pulse, left, top }) =>
  <div style={{ position: 'absolute', left, top, width, padding: `${24 * u}px ${30 * u}px ${27 * u}px`, borderRadius: 22 * u, color: '#f7f8f5',
    background: `linear-gradient(160deg, rgba(255,255,255,.16), rgba(255,255,255,.04) 60%), ${palette.bg}d9`,
    border: `1px solid ${palette.accent}80`, backdropFilter: 'blur(14px)',
    boxShadow: `0 ${30 * u}px ${70 * u}px rgba(0,0,0,.5), 0 0 ${(40 + pulse * 30) * u}px ${palette.glow}55, inset 0 1px 0 rgba(255,255,255,.28)` }}>
    <div style={{ position: 'absolute', left: 30 * u, right: 30 * u, top: 0, height: 3 * u, borderRadius: 3, background: `linear-gradient(90deg, ${palette.glow}, ${palette.hot})` }}/>
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 * u, fontFamily: FONT.mono, fontSize: 15 * u, letterSpacing: 2.6 * u, textTransform: 'uppercase', color: palette.accent }}>
      <span style={{ width: 9 * u, height: 9 * u, borderRadius: 99, background: palette.hot, boxShadow: `0 0 ${(10 + pulse * 10) * u}px ${palette.hot}` }}/>
      {name}
    </div>
    <div style={{ fontFamily: FONT.heading, fontWeight: 760, fontSize: 48 * u, lineHeight: 1.04, letterSpacing: -1.4 * u, marginTop: 13 * u }}>
      {lines[0]}<br/><span style={{ color: palette.hot }}>{lines[1]}</span>
    </div>
  </div>;

/** Splits a project headline into two balanced lines for the title card. */
export function twoLines(text: string): [string, string] {
  const sentences = text.match(/[^.]+\./g);
  if (sentences && sentences.length === 2) return [sentences[0].trim(), sentences[1].trim()];
  const words = text.split(' ');
  let best = 1, gap = Infinity;
  for (let i = 1; i < words.length; i++) {
    const d = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length);
    if (d < gap) { gap = d; best = i; }
  }
  return [words.slice(0, best).join(' '), words.slice(best).join(' ')];
}
