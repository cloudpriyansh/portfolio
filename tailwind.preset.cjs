// Shared Tailwind theme: the site's CSS variables as tokens, so utilities follow
// the day/night themes, plus the variants and keyframes the tour UI needs.
const plugin = require('tailwindcss/plugin');

/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ['selector', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        bg: 'var(--bg)', surface: 'var(--surface)', ink: 'var(--ink)', muted: 'var(--muted)',
        line: 'var(--line)', accent: 'var(--accent)', 'accent-soft': 'var(--accent-soft)', card: 'var(--card)',
      },
      fontFamily: { heading: 'var(--heading)' },
      backgroundImage: {
        // Drafting paper: major and minor rules; colors come from --rule and --fine.
        blueprint: 'linear-gradient(var(--rule) 1px,transparent 1px),linear-gradient(90deg,var(--rule) 1px,transparent 1px),linear-gradient(var(--fine) 1px,transparent 1px),linear-gradient(90deg,var(--fine) 1px,transparent 1px)',
        'title-block': 'repeating-linear-gradient(0deg,transparent 0 7px,color-mix(in srgb,var(--line) 45%,transparent) 7px 8px)',
      },
      keyframes: {
        'tour-in': { from: { opacity: '0', transform: 'translateY(24px)' } },
        'edge-flow': { to: { strokeDashoffset: '-28' } },
        // Demo stage: the app window rises out of a tilt as it scrolls in.
        'stage-rise': { from: { transform: 'perspective(1800px) rotateX(16deg) scale(.9)' } },
        'click-ring': { from: { transform: 'translate(-50%,-50%) scale(.3)', opacity: '.9' }, to: { transform: 'translate(-50%,-50%) scale(1.6)', opacity: '0' } },
        'demo-in': { from: { opacity: '0', transform: 'translateY(8px)' } },
        'demo-pop': { from: { opacity: '0', transform: 'scale(.96) translateY(6px)' } },
        shimmer: { to: { backgroundPosition: '-200% 0' } },
        blink: { '50%': { opacity: '0' } },
      },
      animation: {
        'tour-in': 'tour-in .5s cubic-bezier(.2,.8,.2,1) both',
        'edge-flow': 'edge-flow 1.8s linear infinite',
        'click-ring': 'click-ring .55s cubic-bezier(.2,.7,.3,1) both',
        'demo-in': 'demo-in .45s cubic-bezier(.2,.8,.2,1) both',
        'demo-pop': 'demo-pop .4s cubic-bezier(.2,.8,.2,1) both',
        shimmer: 'shimmer 1.6s linear infinite',
        blink: 'blink 1s step-end infinite',
      },
    },
  },
  plugins: [
    // `paused:` applies while the header's "Pause animations" toggle is on.
    plugin(({ addVariant }) => { addVariant('paused', ':is([data-motion="paused"] &)'); addVariant('low', '@media (max-height:500px) and (min-width:480px)'); addVariant('flat', '@media (min-width:1000px) and (min-height:501px) and (max-height:700px)'); }),
  ],
};
