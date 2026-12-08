// One deep color field per project, so the 13 plates read as one series with
// distinct identities. `glow` lights the floor, `accent` draws the system.
export type Palette = { bg: string; floor: string; glow: string; accent: string; hot: string };

export const palettes: Record<string, Palette> = {
  growstack: { bg: '#071a15', floor: '#0d2a21', glow: '#2f8f6a', accent: '#bdf0c8', hot: '#e9ffd9' },
  urecruits: { bg: '#120f24', floor: '#1d1838', glow: '#7b5cc4', accent: '#d6c8ff', hot: '#f3edff' },
  zyberon: { bg: '#050f26', floor: '#0a1a3a', glow: '#2a6cf5', accent: '#8fd8ff', hot: '#e3f6ff' },
  'voice-agent': { bg: '#060b22', floor: '#0c1535', glow: '#4a55ff', accent: '#8ef0ff', hot: '#e6fdff' },
  mychatpdf: { bg: '#1c150d', floor: '#2a2016', glow: '#d39a3f', accent: '#ffd89a', hot: '#fff3dc' },
  'workforce-engine': { bg: '#061d20', floor: '#0b2d31', glow: '#1fb3a6', accent: '#9ff3e8', hot: '#e3fffb' },
  'top-cars-n8n': { bg: '#0f1316', floor: '#1a2025', glow: '#ff7a3d', accent: '#ffc29e', hot: '#fff0e6' },
  'hotel-social-n8n': { bg: '#121a10', floor: '#1e2a1a', glow: '#c9a14e', accent: '#f0dba4', hot: '#fff8e6' },
  'epulse-discovery': { bg: '#1c0a1c', floor: '#2a1229', glow: '#d64f91', accent: '#ffb3d6', hot: '#ffe9f3' },
  'trading-engine': { bg: '#05120f', floor: '#0a1f1a', glow: '#2fbf8a', accent: '#a9f5d2', hot: '#eafff5' },
  sketchapaw: { bg: '#1f120d', floor: '#2d1b14', glow: '#e57f52', accent: '#ffc8ad', hot: '#fff0e8' },
  'wrap-quote-agent': { bg: '#0d0f1c', floor: '#161a2e', glow: '#8b6cff', accent: '#cdbfff', hot: '#f2eeff' },
  'social-autonomous-n8n': { bg: '#071925', floor: '#0d2636', glow: '#2fb6e0', accent: '#a6e8ff', hot: '#e8faff' },
};

export const fallbackPalette: Palette = { bg: '#0f2233', floor: '#16303f', glow: '#5c8f6e', accent: '#bdd6a4', hot: '#f1f7e8' };

// Node kinds keep one meaning across every plate and the site's diagrams.
export const kindColor: Record<string, string> = {
  input: '#c9d4ff', service: '#8fc3e8', ai: '#bdf0a0', data: '#f0cf86',
  guard: '#ff9f7a', human: '#f2a6c8', external: '#c3b3ff', output: '#8ff0cf',
};
