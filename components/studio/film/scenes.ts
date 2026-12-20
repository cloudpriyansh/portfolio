import { campaign, drawCampaign } from './campaign';
import { pagePose } from '../flight/course';
import { Pen, ease, cos, sin, PI, cloud, layers, stack, search } from './paint';
import { truckOptions } from '../../demos/apps/wrap-quote-agent/prices';

export const media: Record<string, string[]> = {
  'wrap-quote-agent': ['/demos/wrap-quote-agent/ford-f150.webp'],
  zyberon: [campaign.photo, campaign.creative],
  sketchapaw: [
    '/demos/sketchapaw/puppy-photo.webp',
    '/demos/sketchapaw/puppy-pop-art.webp',
    '/demos/sketchapaw/room-living-room-wall.webp',
  ],
};
export type ImageStore = (src: string) => HTMLImageElement | undefined;
function photo(p: Pen, src: string, load: ImageStore, w: number, h: number, label: string) {
  const img = load(src);
  if (img?.naturalWidth) {
    const ratio = Math.min(img.naturalWidth / w, img.naturalHeight / h),
      ww = w * ratio,
      hh = h * ratio;
    p.c.drawImage(
      img,
      (img.naturalWidth - ww) / 2,
      (img.naturalHeight - hh) / 2,
      ww,
      hh,
      -w / 2,
      -h / 2,
      w,
      h,
    );
  } else p.type(label, 0, 0, 24, '#14302d');
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const pad = (n: number) => String(n).padStart(2, '0');
const paper = '#fff9e8',
  black = '#18312b';

function grow(p: Pen, t: number) {
  cloud(p, t);
  const open = ease(0.258, 0.334, t),
    fold = ease(0.515, 0.594, t);
  p.layer(0, 0, 1 - 0.42 * (open - fold), 0.27 * (open - fold), 1 - open + fold, () =>
    search(p, t < 0.35 ? t * 1.26 : 0.37 + (t - 0.49) * 1.3),
  );
  p.layer(0, 0, 1, 0, open - fold, () => layers(p, ease(0.2, 0.67, t), stack));
  const k = ease(0.875, 0.98, t);
  if (!p.inCut) p.layer(0, 216, 1, 0, k, () => p.tag('+1 512 555 0142', 0, 0, 233, true));
}
function waveform(p: Pen, t: number, flatten = 0) {
  const { c, mobile: m } = p,
    n = m ? 57 : 87;
  const planeX = p.plane ? p.plane[0] / ((m ? 0.92 : 1) - 0.44 * ease(0.27, 0.61, t)) : Infinity;
  for (let i = 0; i < n; i++) {
    const x = i - (n - 1) / 2;
    const height =
      (11 + 124 * Math.abs(sin(x * 0.38 + t * 9) * cos(0.138 * x - t * 6))) * (1 - (x / n) ** 2 * 3);
    const wake = Math.max(0, 1 - Math.abs(x * 9 - planeX) / 86);
    const h = mix(height, 2, flatten) * (1 - 0.24 * wake);
    const k = Math.abs(x / n);
    c.save();
    c.globalAlpha *= 1 - k * 1.15;
    p.rect(
      x * 9,
      -h,
      5,
      h * 2,
      3,
      p.grad(0, -h, 0, 2 * h, '#fdffd1', wake > 0.48 ? '#ffffdd' : p.light, '#779aff'),
    );
    c.restore();
  }
}
function call(p: Pen, t: number) {
  const { mobile: m } = p,
    check = ease(0.27, 0.61, t),
    book = ease(0.58, 0.87, t);
  p.glow(0, 0, 290, '#385eff42');
  p.layer(0, -125 * check, (m ? 0.92 : 1) - 0.44 * check, 0, 1, () => waveform(p, t));
  if (!p.inCut) p.layer(0, -192, 1, 0, 1 - check, () => p.tag('+1 512 555 0142', 0, 0, 233, true));
  p.layer(0, 183 - check * 202, 1, 0, 1 - ease(0.64, 0.81, t), () =>
    p.type('“Can you call me tomorrow?”', 0, 0, m ? 33 : 40, paper, 570),
  );
  ['09:30', '10:00', '11:30'].forEach((s, i) => {
    const rise = ease(0.3 + i * 0.06, 0.58 + i * 0.06, t);
    p.layer(
      (i - 1) * 181 * (1 - book * 0.56),
      218 - 126 * rise,
      1 + 0.28 * book,
      0,
      rise * (i === 1 ? 1 - book : 1 - ease(0.53, 0.72, t)),
      () => p.tag(s, 0, 0, 157, i === 1),
    );
  });
  p.layer(0, 113 - book * 40, 0.4 + 0.6 * book, 0.08 * (1 - book), book, () => {
    p.glass(522, 211);
    p.type('APPOINTMENT  /  CONFIRMED', 0, -54, 20, p.light, 720);
    p.type('10:00 AM', 0, 3, 62, paper, 760);
    p.type('Saved to the lead record', 0, 62, 23, '#c7dbea');
  });
}
function page(p: Pen, t: number) {
  const k = ease(0.23, 0.64, t),
    zoom = ease(0.56, 0.88, t);
  p.rect(-164, -211, 328, 422, 7, paper);
  p.type('SERVICE AGREEMENT', -136, -177, 15, black, 730, 'left');
  p.line(-135, -147, 139, -147, '#444c47');
  p.type('4. Termination', -136, -102, 35, black, 500, 'left', 'Georgia,serif');
  for (let j = 0; j < 12; j++)
    if (j !== 3 && j !== 4 && j !== 5) p.rect(-136, -63 + j * 18, 244 + cos(j * 2) * 25, 5, 1, '#c7c2ac');
  p.rect(-138, -13, 267 * k, 53, 2, '#dfed7b');
  p.type('90 days’ written notice', -130, 15, 22, black, 800, 'left');
  p.type('04', 123, 181, 16, black);
  p.layer(164, -110 + zoom * 116, 1, 0, k, () => {
    p.rect(-3, -27, 71, 55, 4, '#ffa459');
    p.type('p. 4', 32, 0, 20, black, 800);
  });
}
function doc(p: Pen, t: number) {
  const { mobile: m } = p,
    k = ease(0.14, 0.59, t),
    z = ease(0.51, 0.94, t);
  for (let i = 3; i > 0; i--) {
    p.layer(
      (i - 2) * (m ? 78 : 136) + 150 * (1 - k),
      -28 + i * 4,
      0.8 + 0.055 * i,
      (i - 2) * 0.234 + 0.15 * (1 - k),
      0.86 * (1 - z),
      () => {
        p.rect(-164, -211, 328, 422, 8, ['', '#b7b298', '#e2d6be', '#e8dbc2'][i], '#ae956e');
        for (let j = 0; j < 17; j++) p.rect(-136, -171 + j * 20, 221 + cos(j * 2) * 25, 4, 1, '#9b927e');
      },
    );
  }
  const pose = pagePose(t, m);
  p.layer(pose.x, pose.y, pose.scale, pose.angle, pose.opacity, () => page(p, t));
  p.layer(0, 45 * k, 1 - 0.13 * k, -0.02, 1 - ease(0.23, 0.48, t), () => {
    p.glass(555, 104);
    p.type('How much notice is required?', 0, 0, 32);
  });
  p.layer(m ? 45 : 196, m ? 152 : 24, 1, 0, z, () => {
    p.glass(m ? 425 : 440, 145);
    p.type('CITED ANSWER   /   PAGE 4', 0, -33, 18, p.light);
    p.type('90 days’ written notice', 0, 19, 33);
  });
}
function ad(p: Pen, t: number, load: ImageStore) {
  const { mobile: m, c } = p,
    k = ease(0.13, 0.68, t),
    stop = ease(0.59, 0.9, t),
    dist = m ? 142 : 212;
  p.layer(-dist * k, -8, 1 - k * (m ? 0.33 : 0.13), -0.13 * k, 1, () => {
    p.rect(-185, -208, 370, 416, 14, '#ffe7c4');
    photo(p, media.zyberon[0], load, 302, 316, 'Run tee');
    p.type('Shopify    /    Run tee', 0, 171, 23, black, 750);
  });
  if (k > 0) {
    p.layer(dist * k, 14, 0.9 - (m ? 0.27 : 0.035) * k, 0.2 - 0.135 * k, 1, () => {
      c.scale(Math.max(0.001, sin((k * PI) / 2)), 1);
      p.rect(-187, -224, 374, 448, 8, '#fff3de');
      drawCampaign(c, 315, 420, load(campaign.creative));
    });
  }
  p.layer(0, 206, 1, 0, stop, () => p.tag('Campaign paused for review', 0, 0, 356, true));
}
function pet(p: Pen, t: number, load: ImageStore) {
  const { c } = p,
    k = ease(0.12, 0.56, t),
    room = ease(0.64, 0.94, t),
    w = 311,
    h = 410;
  p.layer(0, 0, 1, 0, room, () => {
    p.rect(-409, -260, 818, 520, 8, '#c6b398');
    photo(p, media.sketchapaw[2], load, 818, 520, 'Living room');
  });
  p.layer(0, -65 * room, 1 - 0.57 * room, 0.18 * (1 - k) - 0.028 * k * (1 - room), 1, () => {
    p.rect(-162, -211, 324, 422, 0, paper);
    if (k < 1) photo(p, media.sketchapaw[0], load, w, h, 'Original photo');
    if (k > 0) {
      c.save();
      c.beginPath();
      c.moveTo(-165, -212);
      c.lineTo(-166 + 405 * k, -212);
      c.lineTo(-245 + 405 * k, 212);
      c.lineTo(-165, 212);
      c.clip();
      photo(p, media.sketchapaw[1], load, w, h, 'Pop art');
      c.restore();
    }
    border(p, ease(0.42, 0.71, t));
  });
  p.layer(0, 211, 1, 0, room, () => p.tag('Room preview', 0, 0, 210, true));
}
function border(p: Pen, arrive: number) {
  for (let i = 0; i < 4; i++) {
    const w = i % 2 ? 443 : 371,
      s = i % 2 ? 173 : 221;
    p.layer(0, 0, 1, i * PI * 0.5, arrive, () =>
      p.rect(
        -w / 2,
        -s - 12 - (1 - arrive) * 160,
        w,
        24,
        1,
        p.grad(0, -s - 12 - (1 - arrive) * 160, 0, 24, '#351d11', '#dfa647', '#835223', '#351e11'),
      ),
    );
  }
}
function wires(p: Pen, t: number, names: string[], active: number, reverse = false) {
  const { c, mobile: m } = p,
    dy = Math.min(m ? 124 : 110, (m ? 518 : 438) / (names.length - 1)),
    dx = m ? 169 : 270;
  names.forEach((s, i) => {
    const dir = i % 2 === 0 ? 1 : -1,
      q = i === active || active === -1,
      j = i - (names.length - 1) / 2;
    const k = ease(0.085 + i * 0.025, 0.35 + i * 0.025, t);
    const vertical = m && names.length > 1;
    const Y = vertical ? (i < 2 ? -146 : i < 4 ? 129 : 228) : j * dy;
    const X = vertical ? (names.length % 2 && i === names.length - 1 ? 0 : 154 * dir) : dx * dir;
    if (!k) return;
    c.save();
    c.globalAlpha *= q ? 1 : 0.51;
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(X * 0.85, 0, X * 0.18, Y, X, Y);
    const length = 500;
    c.setLineDash([length]);
    c.lineDashOffset = length * (1 - k);
    c.lineWidth = q ? 3 : 1.5;
    c.strokeStyle = q ? p.light : '#b4cdd4';
    c.stroke();
    c.restore();
    const z = reverse ? 1 - k : k;
    p.glow(z * X, Y * z, 39, p.light + '75');
    p.layer(X, Y, k, -0.1 * (1 - k), k * (q ? 1 : 0.72), () => p.tag(s, 0, 0, m ? 220 : 234, q));
  });
}
function inbox(p: Pen, t: number, human: boolean) {
  const k = ease(0.15, 0.42, t),
    z = ease(0.54, 0.82, t);
  p.layer(0, 0, 1 - 0.12 * z, 0.035 * z, k * (1 - z), () => {
    wires(
      p,
      t,
      human
        ? ['Offer help', 'Ask for details', 'Escalate']
        : ['Reply', 'ManyChat', 'Spam', 'Lead', 'Ignore', 'Review'],
      human ? -1 : 0,
    );
  });
  p.layer(0, -115 * z, 1 - (p.mobile ? 0.2 : 0.47) * k + (p.mobile ? 0 : 0.23) * z, 0, 1, () => {
    p.glass(517, 122);
    p.type(human ? 'GUEST MESSAGE' : 'PUBLIC COMMENT', 0, -27, 18, p.light);
    p.type(human ? 'Can I check in late?' : 'Guide me to the trails', 0, 15, 37);
  });
  p.layer(0, 190 - z * 98, 0.88 + z * 0.12, 0, z, () => {
    p.glass(558, 192);
    p.type(human ? 'SLACK     /     DRAFT 02' : 'CRM     /     DECISION LOG', 0, -57, 19, p.light);
    p.type(human ? 'What time will you arrive?' : 'No exact keyword match', 0, -7, 33);
    p.tag(human ? 'Waiting for approval' : 'Reply queued and logged', 0, 53, 344, true);
  });
}
function hire(p: Pen, t: number) {
  const start = ease(0.11, 0.41, t),
    z = ease(0.58, 0.86, t);
  p.layer(0, 0, 1, 0, 1 - z, () =>
    wires(p, t, ['Jobs', 'Workflows', 'Assessments', 'Scheduling', 'Guidance'], 3),
  );
  p.layer(0, 0, 1 - (p.mobile ? 0.25 : 0.44) * start, -0.14 * start, 1 - z, () => {
    p.glass(485, 104);
    p.type(start < 0.56 ? 'Set up an interview' : 'Supervisor', 0, 0, 36);
  });
  p.layer(0, 153 * (1 - z), 0.61 + 0.39 * z, 0.28 * (1 - z), z, () => {
    p.glass(540, 366);
    p.type('SCHEDULING AGENT', 0, -124, 19, p.light);
    p.type('Interview with Aarav Mehta', 0, -58, 32);
    p.line(-231, -12, 231, -12, '#ffffff45');
    p.type('Tuesday     /     10 AM', 0, 37, 30);
    p.tag('Awaiting recruiter approval', 0, 113, 392, true);
  });
}
function refund(p: Pen, t: number) {
  const k = ease(0.08, 0.36, t),
    z = ease(0.58, 0.92, t);
  p.layer(0, 0, 1, 0, 1, () =>
    layers(p, t, [
      ['Job 082', z > 0.85 ? 'Refund resumed' : z > 0.3 ? 'With a reviewer' : 'Refund request'],
      ['State saved', 'Context + job ID'],
      ['Access check', 'Approval required'],
      ['Agent tools', 'Refund permissions'],
    ]),
  );
  p.layer(0, 170 + 15 * k, 1, 0, z, () =>
    p.tag(z > 0.85 ? 'Approved   /   Same job ID' : 'Job 082   /   Awaiting approval', 0, 0, 380, true),
  );
}
function tickets(p: Pen, t: number) {
  const k = ease(0.22, 0.69, t),
    z = ease(0.57, 0.96, t);
  for (let i = 0; i < 2; i++) {
    const dir = i ? 1 : -1;
    p.layer(
      dir * (p.mobile ? 147 : 221) * (1 - k),
      -34 * z,
      0.77 + 0.23 * k,
      dir * 0.15 * (1 - k),
      i ? 1 : 1 - z,
      () => {
        p.rect(-164, -209, 328, 418, 18, paper);
        p.rect(-164, -209, 328, 95, 18, '#a63c6b');
        p.type(z > 0.6 ? 'BOTH SOURCES' : i ? 'VENUE' : 'ORGANIZER', 0, -160, 25);
        p.type('14', 0, -14, 125, black, 750);
        p.type('JUNE    /    EXPO', 0, 72, 25, black);
        for (let n = 0; n < 15; n++) p.rect(-128 + n * 18, 132, 9, 2, 0, '#8b8576');
        p.type('Event listing', 0, 167, 21, black);
      },
    );
  }
  p.layer(0, 209, 1, 0, z, () => p.tag('One event ready for review', 0, 0, 344, true));
}
function quote(p: Pen, t: number, load: ImageStore) {
  const price = truckOptions[0].cost,
    k = ease(0.2, 0.61, t),
    z = ease(0.58, 0.89, t);
  const m = p.mobile;
  p.layer(
    m ? 0 : -221 * k,
    mix(-24, m ? -154 : -30, k),
    1 - k * (m ? 0.34 : 0.04),
    -0.06 * (1 - k),
    1,
    () => {
      p.rect(-261, -174, 522, 348, 7, paper);
      photo(p, media['wrap-quote-agent'][0], load, 522, 348, 'Ford F-150');
      p.type('Ford F-150   /   SUV + Truck', 0, 213, 29);
    },
  );
  p.layer(m ? 0 : 286, m ? 151 : 0, 1, 0, k, () => {
    const height = m ? 229 : 319;
    p.rect(-203, -height / 2, 406, height, 11, paper);
    p.type('Full window tint', 0, m ? -65 : -92, 35, black, 700);
    p.type('Catalog price', 0, m ? -16 : -21, 26, black);
    p.layer(0, m ? 51 : 68, 1, 0, z, () => p.type('$' + price, 0, 0, 73, black, 740));
  });
}
function trade(p: Pen, t: number) {
  const { mobile: m } = p,
    stop = ease(0.5, 0.79, t),
    step = m ? 14 : 23;
  for (let i = 0; i < 38; i++) {
    const j = ease((i - 11) / 56, i / 56, t),
      h = 13 + Math.abs(cos(i * 2.3)) * 47,
      y = 36 * sin(i * 0.53) + i * 6.6 - 91;
    const bar = i % 5 === 1 || i % 5 === 2 ? '#ff9177' : p.light;
    const x = (i - 18.5) * step;
    p.line(x, y - h * j, x, y + h * j, bar, 1.4);
    p.rect(x - step * 0.32, y - h * 0.5 * j, step * 0.64, h * j, 2, bar);
  }
  p.layer(0, -177, 1, 0, 1, () => p.tag('PAPER MODE   /   LIVE LOCKED', 0, 0, 380));
  p.layer(0, 150, 1, 0, 1 - ease(0.47, 0.65, t), () =>
    p.tag(t < 0.31 ? 'Incoming prices' : 'Checking coverage', 0, 0, 276, true),
  );
  p.layer(0, 60 * (1 - stop), 1, 0, stop, () => {
    p.glass(511, 164);
    p.type('81.2% coverage · 95% required', 0, -33, 24, '#ffbda6');
    p.type('Simulated order blocked', 0, 21, 35);
  });
}
export function drawScene(p: Pen, t: number, id: string, load: ImageStore) {
  switch (id) {
    case 'growstack':
      return grow(p, t);
    case 'voice-agent':
      return call(p, t);
    case 'mychatpdf':
      return doc(p, t);
    case 'zyberon':
      return ad(p, t, load);
    case 'sketchapaw':
      return pet(p, t, load);
    case 'hotel-social-n8n':
      return inbox(p, t, true);
    case 'social-autonomous-n8n':
      return inbox(p, t, false);
    case 'urecruits':
      return hire(p, t);
    case 'workforce-engine':
      return refund(p, t);
    case 'epulse-discovery':
      return tickets(p, t);
    case 'wrap-quote-agent':
      return quote(p, t, load);
    case 'trading-engine':
      return trade(p, t);
    default:
      return p.type(id, 0, 0, 40);
  }
}
// Match cuts join independent products. The motion follows the shared object, never a live record.
export function bridge(p: Pen, id: string, t: number, load: ImageStore) {
  const { c } = p,
    k = ease(0, 1, t),
    amp = sin(PI * t),
    fade = ease(0.47, 0.94, t);
  if (id === 'growstack') {
    p.layer(0, mix(216, -192, k), 1 + 0.76 * amp, -0.14 * amp, 1, () => {
      p.tag('+1 512 555 0142', 0, 0, 233, true);
    });
  } else if (id === 'voice-agent') {
    p.layer(0, -124 * (1 - k), 0.56 + 0.39 * amp, 0, amp, () => {
      waveform(p, 0.92, k);
      for (let j = -3; j <= 3; j++) p.line(-222, j * 24 * k, 222, j * 24 * k, p.light, 1.3 + k);
    });
  } else if (id === 'mychatpdf') {
    p.layer(-177 * (1 - k), 0, 1 + 0.18 * amp, 0.14 * amp, amp, () => {
      c.transform(1, 0, -0.16 * amp, 1, 0, 0);
      page(p, 1);
      c.scale(Math.max(0.0001, k), 1);
      p.rect(-176, -209, 352, 418, 7, paper);
      photo(p, media.zyberon[0], load, 305, 331, 'Run tee');
    });
  } else if (id === 'zyberon') {
    p.layer((p.mobile ? 145 : 210) * (1 - k), 0, 1 + 0.17 * amp, 0.09, amp, () => {
      c.scale(0.04 + 0.96 * Math.abs(cos(PI * k)), 1);
      photo(p, k < 0.5 ? media.zyberon[1] : media.sketchapaw[0], load, 310, 410, 'Artwork');
      border(p, 1);
    });
  } else if (id === 'sketchapaw') {
    p.layer(0, 0, 0.43 + 0.57 * k, 0.2 * amp, amp, () => {
      border(p, 1 - fade);
      wires(p, k, ['Draft 1', 'Draft 2', 'Draft 3'], -1);
    });
  } else if (id === 'hotel-social-n8n') {
    // The site-wide sheet carries this reply between the two workflows.
    return;
  } else if (id === 'social-autonomous-n8n' || id === 'urecruits') {
    const fromInbox = id === 'social-autonomous-n8n';
    p.layer(0, (fromInbox ? 132 : 74) * (1 - k), 1 + amp * 0.65, -0.22 * amp, amp, () => {
      p.glass(145, 142, 32);
      if (fromInbox) {
        for (let i = 0; i < 3; i++) p.line(-39, -25 + 25 * i, 34 - i * 6, -25 + 25 * i, p.light, 7);
      } else {
        p.line(-35, 0, -10, 26, p.light, 12);
        p.line(-14, 26, 38, -30, p.light, 12);
      }
    });
  } else if (id === 'workforce-engine') {
    for (let i = 0; i < 4; i++) {
      const x = i % 2 === 0 ? -1 : 1;
      p.layer(x * 168 * k, (i - 1.5) * 46 * (1 - k), 0.92, x * 0.18 * k, amp * (1 - i * 0.18), () => {
        p.rect(-210 + k * 60, -67 - k * 121, 420 - k * 120, 134 + k * 242, 17, i % 2 === 0 ? p.light : paper);
      });
    }
  } else if (id === 'epulse-discovery' || id === 'wrap-quote-agent') {
    const chart = id === 'wrap-quote-agent';
    for (let i = 0; i < 36; i++) {
      const u = i - 18,
        spacing = p.mobile ? 12 : 21;
      const h = chart ? mix(44, 44 + 68 * cos(i) ** 2, k) : mix(82, 5 + 32 * sin(i) ** 2, k);
      const x = u * (chart ? mix(7, spacing, k) : mix(9, spacing, k));
      p.layer(x, mix(chart ? 123 : 78, chart ? sin(i * 0.57) * 54 : 0, k), 1, 0.32 * amp, amp, () => {
        p.rect(-3, -h * 0.5, 6, h, 2, chart && i % 3 === 0 ? '#ff9871' : p.light);
      });
    }
  }
}
