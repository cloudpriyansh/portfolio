/**
 * Share cards (1200×630 JPEG) for projects without artwork. The right panel is
 * a blueprint drawing of the project's architecture from lib/narration.ts, so
 * the card shows the implementation, not an invented screenshot.
 *
 *   node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/architecture-social-cards.mjs
 */
import sharp from 'sharp';
import { architectures } from '../lib/narration.ts';

const cards = [
  { slug: 'wrap-quote-agent', file: 'wrap-quote-agent-architecture', name: 'Vehicle Wrap Quote Agent', headline: ['Exact prices.', 'Grounded replies.'], size: 52, sub: 'Retrieval and catalog pricing with n8n.', chips: ['Message & photo', 'Retrieve & price', 'Grounded reply'] },
  { slug: 'social-autonomous-n8n', file: 'social-autonomous-n8n-architecture', name: 'Autonomous Social Inbox Agent', headline: ['Decide, act,', 'and log every', 'message.'], size: 60, sub: 'Autonomous social replies with n8n.', chips: ['Social event', 'Decide action', 'CRM & audit log'] },
];

const esc = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function wrap(label, max) {
  const lines = [];
  for (const word of label.split(' ')) {
    const last = lines[lines.length - 1];
    if (last && (last + ' ' + word).length <= max) lines[lines.length - 1] = `${last} ${word}`; else lines.push(word);
  }
  return lines.slice(0, 3);
}

function diagram({ nodes, edges }, x0, y0, width, height) {
  const columns = Math.max(...nodes.map(node => node.c)) + 1, rows = Math.max(...nodes.map(node => node.r)) + 1;
  const cellW = width / columns, cellH = height / rows;
  const boxW = cellW - 14, boxH = Math.min(cellH - 12, 54);
  const box = node => ({ x: x0 + node.c * cellW + 7, y: y0 + node.r * cellH + (cellH - boxH) / 2 });
  const byId = Object.fromEntries(nodes.map(node => [node.id, node]));
  const paths = edges.map(([from, to]) => {
    const a = box(byId[from]), b = box(byId[to]);
    if (byId[from].c === byId[to].c) {
      const x = a.x + boxW / 2, down = b.y > a.y, y1 = down ? a.y + boxH : a.y, y2 = down ? b.y : b.y + boxH;
      return `<path d="M${x} ${y1}L${x} ${y2}"/>`;
    }
    const x1 = a.x + boxW, y1 = a.y + boxH / 2, x2 = b.x, y2 = b.y + boxH / 2, k = (x2 - x1) / 2;
    return `<path d="M${x1} ${y1}C${x1 + k} ${y1} ${x2 - k} ${y2} ${x2} ${y2}"/>`;
  }).join('');
  const chars = Math.max(8, Math.floor((boxW - 16) / 6.9));
  const boxes = nodes.map(node => {
    const { x, y } = box(node);
    const lines = wrap(node.label, chars);
    const accent = node.kind === 'ai' ? '#bdd6a4' : node.kind === 'guard' ? '#ee9a72' : node.kind === 'human' ? '#e39ab8' : node.kind === 'data' ? '#d8b878' : '#8fb7d6';
    const text = lines.map((line, i) => `<text x="${x + 8}" y="${y + boxH / 2 + 4 + (i - (lines.length - 1) / 2) * 12.5}" fill="#edf0e7" font-family="Arial" font-size="11" font-weight="700">${esc(line)}</text>`).join('');
    return `<rect x="${x}" y="${y}" width="${boxW}" height="${boxH}" rx="7" fill="#1b3240" stroke="${accent}" stroke-opacity=".7"/><rect x="${x}" y="${y}" width="3" height="${boxH}" rx="1.5" fill="${accent}"/>${text}`;
  }).join('');
  return `<g fill="none" stroke="#bdd6a4" stroke-opacity=".55" stroke-width="1.6">${paths}</g>${boxes}`;
}

for (const card of cards) {
  const architecture = architectures[card.slug];
  const lineHeight = card.size * 1.18;
  const top = card.headline.length > 2 ? 200 : 235;
  const headline = card.headline.map((line, i) => `<text x="48" y="${top + i * lineHeight}" fill="#1d1f1c" font-family="Georgia,serif" font-size="${card.size}" font-weight="700">${esc(line)}</text>`).join('');
  const subY = top + (card.headline.length - 1) * lineHeight + 70;
  const chips = card.chips.map((chip, i) => {
    const x = 616 + i * 174;
    return `<rect x="${x}" y="470" width="160" height="60" rx="10" fill="#233b4d" stroke="#3d5568"/><text x="${x + 80}" y="506" text-anchor="middle" fill="#f3f6eb" font-family="Arial" font-size="17" font-weight="700">${esc(chip)}</text>`;
  }).join('');
  const dots = [696, 870, 1044].map(x => `<circle cx="${x}" cy="449" r="6" fill="#bdd6a4"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
    <defs>
      <pattern id="minor" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M16 0H0V16" fill="none" stroke="#bdd6a4" stroke-opacity=".07"/></pattern>
      <pattern id="major" width="64" height="64" patternUnits="userSpaceOnUse"><path d="M64 0H0V64" fill="none" stroke="#bdd6a4" stroke-opacity=".14"/></pattern>
    </defs>
    <rect width="1200" height="630" fill="#f7f4ec"/>
    <text x="52" y="113" fill="#3d5a2f" font-family="Georgia,serif" font-size="30" font-weight="700">${esc(card.name)}</text>
    ${headline}
    <text x="52" y="${subY}" fill="#2b2b28" font-family="Arial" font-size="21">${esc(card.sub)}</text>
    <text x="52" y="548" fill="#2b2b28" font-family="Arial" font-size="20">priyanshbuilds.com</text>
    <rect x="590" y="60" width="560" height="505" rx="26" fill="#0f2233" stroke="#9bb58a" stroke-width="4"/>
    <rect x="616" y="88" width="508" height="306" rx="14" fill="#142833"/>
    <rect x="616" y="88" width="508" height="306" rx="14" fill="url(#minor)"/>
    <rect x="616" y="88" width="508" height="306" rx="14" fill="url(#major)"/>
    <rect x="626" y="98" width="488" height="286" rx="10" fill="none" stroke="#bdd6a4" stroke-opacity=".35" stroke-dasharray="5 5"/>
    ${diagram(architecture, 626, 112, 488, 258)}
    <text x="1112" y="378" text-anchor="end" fill="#a3b0b4" font-family="Arial" font-size="10" letter-spacing="1.5">SYSTEM SHEET</text>
    <path d="M696 449H1044" stroke="#bdd6a4" stroke-width="3"/>${dots}
    ${chips}
  </svg>`;
  const out = `public/social/projects/${card.file}.jpg`;
  const info = await sharp(Buffer.from(svg)).jpeg({ quality: 88, mozjpeg: true }).toFile(out);
  console.log(`${out}  ${info.width}×${info.height}  ${(info.size / 1024).toFixed(1)} KiB`);
}
