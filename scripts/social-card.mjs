import sharp from 'sharp';

const width = 1200;
const height = 630;
const artwork = await sharp('public/hero/developer-2172.webp')
  .extract({ left: 0, top: 0, width: 543, height: 724 })
  .resize(672)
  .extract({ left: 0, top: 0, width: 635, height: 588 })
  .png()
  .toBuffer();

const background = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
  <defs>
    <radialGradient id="light"><stop stop-color="#ddebab"/><stop offset="1" stop-color="#8fae85"/></radialGradient>
    <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" fill="none" stroke="#1e4a37" stroke-opacity=".12"/></pattern>
  </defs>
  <rect width="1200" height="630" fill="#102820"/>
  <path d="M820 0H1200V630H557Z" fill="url(#light)"/>
  <path d="M820 0H1200V630H557Z" fill="url(#grid)"/>
  <g fill="none" stroke="#f2ffd2" stroke-opacity=".6">
    <circle cx="1012" cy="245" r="195"/><circle cx="1012" cy="245" r="216" stroke-dasharray="2 7"/>
  </g>
  <rect x="70" y="70" width="44" height="44" rx="11" fill="#cfe794"/>
  <path d="m83 85-6 7 6 7m18-14 6 7-6 7m-6-17-6 20" fill="none" stroke="#102820" stroke-width="2.5" stroke-linecap="round"/>
  <text x="130" y="99" fill="#cfe794" font-family="Arial" font-size="21" font-weight="bold" letter-spacing="2">PRIYANSHBUILDS.COM</text>
  <g font-family="Georgia, serif" font-size="110" fill="#fcf8e9">
    <text x="64" y="259">Priyansh</text>
    <text x="64" y="369">Dobariya</text>
  </g>
  <path d="M70 417H505" stroke="#cfe794" stroke-opacity=".5"/>
  <text x="70" y="471" fill="#d9efa8" font-family="Arial" font-size="29" font-weight="bold">Full-Stack &amp; Applied AI Engineer</text>
  <text x="70" y="515" fill="#f5f4e5" font-family="Arial" font-size="22">Web products, AI agents, and automation.</text>
</svg>`;

await sharp(Buffer.from(background))
  .composite([{ input: artwork, left: 565, top: 42 }])
  .jpeg({ quality: 90, mozjpeg: true })
  .toFile('public/social/portfolio-editorial.jpg');
