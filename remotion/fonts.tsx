import { useEffect, useState } from 'react';
import { continueRender, delayRender, staticFile } from 'remotion';

// The site's own self-hosted fonts, so plates and pages share one typography.
const FACES = [
  ['Manrope', 'fonts/manrope.woff2', 'normal'],
  ['DM Sans', 'fonts/dm-sans.woff2', 'normal'],
  ['Instrument Serif', 'fonts/instrument-serif-italic.woff2', 'italic'],
] as const;

export const FONT = { heading: 'Manrope, Arial, sans-serif', sans: '"DM Sans", Arial, sans-serif', serif: '"Instrument Serif", Georgia, serif', mono: '"Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace' };

export function useFonts() {
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    Promise.all(FACES.map(([family, file, style]) => {
      const face = new FontFace(family, `url(${staticFile(file)})`, { style, weight: '200 800' });
      document.fonts.add(face);
      return face.load();
    })).then(() => continueRender(handle), () => continueRender(handle));
  }, [handle]);
}
