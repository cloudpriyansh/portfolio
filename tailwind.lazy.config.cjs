// The home page ships no Tailwind (its CSS budget is 17 KiB gzip). Features
// that load after interaction (the narrated tour, motion enhancers) share this
// smaller build, which arrives with their chunks.
const path = require('path');
/** @type {import('tailwindcss').Config} */
module.exports = {
  presets: [require('./tailwind.preset.cjs')],
  content: [path.join(__dirname, 'components/{tour,enhance}/**/*.{ts,tsx}')],
  corePlugins: { preflight: false, container: false },
};
