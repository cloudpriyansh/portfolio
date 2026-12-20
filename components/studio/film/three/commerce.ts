import * as T from 'three';
import { campaign, drawCampaign } from '../campaign';
import { type Chapter, ease, group, pose, rect, text, ink, milk, gold, lerp } from './kit';
import { truckOptions } from '../../../demos/apps/wrap-quote-agent/prices';
import { line, panel, fade, left, graphite, paper } from './surface';

export const shopify: Chapter = (k) => {
  const { root, small: m } = k;
  const store = group(root),
    network = group(root),
    product = group(root);
  const hub = k.card(store, 360, 91, milk, (c) => text(c, 'Shopify  ×  n8n', 31, 0, 34, ink, 730));
  k.photo(hub, 'zyberon/shopify-bag', 56, 54, -134, 0, 4);
  const steps = [
    ['Support', 'M-16 7V-2A16 16 0 0 1 16 -2V8H9V-3H16 M-16 -3H-9V8H-16 M16 7Q15 16 0 16'],
    ['Pages', 'M-15 -17H15V17H-15Z M-15 -6H15 M-6 -6V17'],
    ['Meta ads', 'M-16 -6L12 -16V13L-16 6Z M-12 7L-8 17 M17 -6V3'],
    ['Scheduler', 'M-16 -12H16V16H-16Z M-16 -3H16 M-8 -17V-9 M8 -17V-9 M-6 5L-2 10L6 3'],
    ['Profit', 'M-16 16V4 M-5 16V-5 M6 16V-1 M17 16V-16 M-16 -5L-6 -14L4 -10L15 -19'],
    ['Validator', 'M0 -17L16 -11V2Q14 12 0 18Q-14 12 -16 2V-11Z M-7 0L-1 6L8 -5'],
    ['Ad maker', 'M-16 -15H16V15H-16Z M-16 6L-7 -3L0 5L6 -1L16 10 M5 -8H8'],
    ['Smart reply', 'M-16 -14H16V8H-2L-13 17V8H-16Z M-8 -3H-7 M-1 -3H0 M6 -3H7'],
    ['Strategy', 'M-15 15L-6 -6L15 -15L6 6Z M-6 -6L6 6'],
  ];
  const tileWidth = m ? 177 : 237,
    tileHeight = m ? 118 : 97;
  const cards = steps.map(([name, path], i) =>
    k.face(network, tileWidth, tileHeight, (c) => {
      rect(c, 0, 0, tileWidth, tileHeight, 12, i === 2 ? '#ffc68d' : '#615956');
      if (i !== 2) rect(c, 0, 0, tileWidth - 2, tileHeight - 2, 11, '#201f20');
      c.save();
      c.translate(m ? 0 : -78, m ? -21 : 0);
      c.strokeStyle = i === 2 ? ink : '#dfd5c9';
      c.lineWidth = 3.4;
      c.lineJoin = 'round';
      c.lineCap = 'round';
      c.stroke(new Path2D(path));
      c.restore();
      text(c, name, m ? 0 : 25, m ? 26 : 0, 27, i === 2 ? ink : milk, 670, m ? 155 : 157);
    }),
  );
  // The same print stays in frame from the workflow picker to the final review.
  const posterW = m ? 291 : 318,
    posterH = (posterW * 4) / 3;
  const print = k.poster(product, campaign.creative, posterW, posterH, (c, img) =>
    drawCampaign(c, posterW, posterH, img),
  );
  print.position.z = 2;
  k.solid(product, posterW + 2, posterH + 2, 4, 2, '#cabdae');
  const review = group(root);
  const width = m ? 493 : 540;
  // A single matte folio, with the store record opposite the ad. On phones the
  // record docks beneath the preview, leaving the image at its natural aspect.
  const surface = k.face(review, m ? width : 897, m ? 162 : 462, (c) => {
    rect(c, 0, 0, m ? width : 897, m ? 162 : 462, 13, '#726a5f');
    rect(c, 0, 0, m ? width - 2 : 895, m ? 160 : 460, 12, '#161a1b');
    if (!m) {
      rect(c, -95, 0, 1, 393, 0, '#3f4243');
      text(c, 'NORTHPEAK   /   SHOPIFY', -51, -161, 19, '#c9c9c1', 600, 400, 'left');
      text(c, campaign.product, -54, -104, 43, '#fffcef', 660, 454, 'left');
      text(c, 'Meta campaign', -52, -46, 28, '#e6e4dc', 470, 303, 'left');
      rect(c, 174, 9, 452, 1, 0, '#404442');
    } else {
      text(c, campaign.product, 0, -44, 29, milk, 630, 439);
    }
  });
  const delivery = k.face(review, width, m ? 105 : 185, (c) => {
    if (m) {
      text(c, 'Meta campaign', -218, -19, 25, '#d8d9d1', 500, 181, 'left');
      text(c, 'Paused for review', 214, -19, 25, '#ffcb93', 670, 217, 'right');
      text(c, 'The store owner decides when to launch.', 0, 22, 23, '#f5f0e7', 490, 439);
    } else {
      rect(c, -207, -36, 40, 40, 20, '#57361f');
      for (const x of [-211, -203]) rect(c, x, -36, 4, 15, 1, '#ffc687');
      text(c, 'Paused for review', -170, -36, 33, '#ffd39f', 640, 367, 'left');
      text(c, 'The store owner reviews the ad', -225, 26, 27, '#dbdedb', 450, 452, 'left');
      text(c, 'before it goes live.', -225, 62, 27, '#dbdedb', 450, 452, 'left');
    }
  });
  return (t) => {
    const select = ease(0.15, 0.32, t),
      turn = ease(0.3, 0.41, t),
      reveal = ease(0.335, 0.49, t);
    const dock = ease(0.55, 0.745, t),
      show = ease(0.67, 0.78, t),
      status = ease(0.735, 0.87, t);
    // Let the selected tile reach the centre before handing over to the print.
    pose(store, 0, (m ? -226 : -194) - 98 * turn, 12, 1, 0, 0, turn * 1.55);
    store.visible = turn < 1;
    pose(network, 0, 41 * (1 - select), -25 + 25 * select, 1, -0.07 * (1 - select), 0, 0.05 * (1 - select));
    cards.forEach((tile, i) => {
      const x = (i % 3) - 1,
        y = Math.floor(i / 3) - 1,
        chosen = i === 2;
      const travel = chosen ? 1 - select : 1 + 0.06 * select;
      const clear = chosen ? ease(0.33, 0.392, t) : ease(0.14, 0.29, t);
      pose(
        tile,
        x * (m ? 198 : 266) * travel,
        y * (m ? 137 : 118) * travel,
        chosen ? 18 * select : -155 * select,
        chosen ? 1 + 0.17 * select : 1,
        chosen ? turn * 1.38 : 0,
      );
      (tile.material as T.MeshBasicMaterial).opacity = 1 - clear;
      tile.visible = clear < 1;
    });
    pose(
      product,
      m ? 0 : -269 * dock,
      m ? -91 * dock : 0,
      7 + 44 * (1 - dock),
      0.56 + 0.44 * reveal,
      -1.54 * (1 - reveal),
    );
    product.visible = reveal > 0;
    // Open the review surface behind the image. Keep all text clear of the moving edge.
    pose(review, m ? 0 : 51 * (1 - show), m ? 202 + 26 * (1 - show) : 0, -38 * (1 - show));
    review.visible = show > 0;
    (surface.material as T.MeshBasicMaterial).opacity = show;
    pose(delivery, m ? 0 : 174, (m ? 23 : 106) + 13 * (1 - status), 3);
    (delivery.material as T.MeshBasicMaterial).opacity = status;
  };
};

export const portrait: Chapter = (k) => {
  const { root } = k;
  const wall = k.photo(root, 'sketchapaw/room-living-room-wall', 402, 603, 0, 0, -122);
  const frame = group(root);
  const shadow = k.face(
    frame,
    438,
    536,
    (c) => {
      c.shadowColor = '#1b1003b3';
      c.shadowBlur = 34;
      c.shadowOffsetY = 16;
      c.shadowOffsetX = 8;
      rect(c, 0, 0, 337, 435, 3, '#251708');
    },
    0,
    0,
    -20,
  );
  // A single extruded moulding with a real aperture and a softly lit bevel.
  const shape = new T.Shape();
  shape.moveTo(-173, -222);
  shape.lineTo(173, -222);
  shape.lineTo(173, 222);
  shape.lineTo(-173, 222);
  shape.closePath();
  const aperture = new T.Path();
  aperture.moveTo(-157, -206);
  aperture.lineTo(-157, 206);
  aperture.lineTo(157, 206);
  aperture.lineTo(157, -206);
  aperture.closePath();
  shape.holes.push(aperture);
  const oak = new T.MeshStandardMaterial({
    color: '#9d7754',
    roughness: 0.72,
    metalness: 0,
    transparent: true,
  });
  const trim = k.mesh(
    frame,
    new T.ExtrudeGeometry(shape, { depth: 19, bevelSegments: 2, bevelThickness: 1.4, bevelSize: 1.6 }),
    oak,
    0,
    0,
    -10,
  );
  const mount = k.face(
    frame,
    318,
    416,
    (c) => {
      rect(c, 0, 0, 318, 416, 0, '#f8f4eb');
      c.strokeStyle = '#30251538';
      c.lineWidth = 9;
      c.strokeRect(-159, -208, 318, 416);
    },
    0,
    0,
    -2,
  );
  const photo = k.photo(frame, 'sketchapaw/puppy-photo', 291, 388);
  const placeholder = k.face(
    frame,
    291,
    388,
    (c) => {
      rect(c, 0, 0, 291, 388, 0, paper);
      text(c, 'Pet portrait', 0, -22, 34, graphite, 740);
      text(c, 'Pop art  /  Oak', 0, 23, 26, graphite);
    },
    0,
    0,
    1,
  );
  const art = k.photo(frame, 'sketchapaw/puppy-pop-art', 291, 388, 0, 0, 4);
  const map = (art.material as T.MeshBasicMaterial).map!;
  // A single texture sample per fragment. The reveal edge follows the print
  // in UV space even as the camera pulls away from the subject.
  const print = k.own(
    new T.ShaderMaterial({
      uniforms: { bitmap: { value: map }, exposure: { value: 0 } },
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 printUV;
      void main(){ printUV=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform sampler2D bitmap;
      uniform float exposure;
      varying vec2 printUV;
      void main(){
        vec4 pigment=texture2D(bitmap,printUV);
        float d=printUV.x+.12*(1.-printUV.y);
        float alpha=1.-smoothstep(exposure-.012,exposure,d);
        gl_FragColor=vec4(pigment.rgb,alpha*pigment.a);
        #include <colorspace_fragment>
      }`,
    }),
  );
  art.material = print;
  const name = k.face(root, 456, 53, (c) => text(c, 'POP ART    /    OAK FRAME', 0, 0, 22, milk, 690));
  return (t) => {
    const reveal = ease(0.13, 0.51, t),
      frameIn = ease(0.43, 0.69, t),
      pull = ease(0.62, 0.98, t);
    const behind = ease(0.63, 0.86, t);
    const hasRoom = !!(wall.material as T.MeshBasicMaterial).map?.image;
    const room = hasRoom ? pull : 0;
    pose(wall, 0, 0, -122, 1.65 - 0.7 * room);
    fade(wall, behind);
    pose(
      frame,
      0,
      -45 * room,
      12 - 104 * room,
      1.04 - 0.66 * room,
      0.21 * (1 - frameIn),
      -0.035 * (1 - frameIn),
      0.07 * (1 - frameIn),
    );
    pose(name, 0, 246, 0);
    fade(name, ease(0.26, 0.48, t) * (1 - behind));
    pose(trim, 0, 0, lerp(-96, -10, frameIn), 1.08 - 0.08 * frameIn);
    fade(trim, frameIn);
    fade(mount, frameIn);
    fade(shadow, frameIn * 0.79);
    print.uniforms.exposure.value = 1.14 * reveal;
    const source = (photo.material as T.MeshBasicMaterial).map!;
    placeholder.visible = !source.image && (!map.image || reveal < 1);
    art.visible = !!map.image && reveal > 0;
    photo.visible = !!source.image && (reveal < 1 || !map.image);
  };
};

export const hotel: Chapter = (k) => {
  const { root, small: m } = k;
  const w = m ? 519 : 764,
    x = -w / 2 + 26;
  const request = panel(k, root, w, 103, paper, (c) => {
    left(c, 'GUEST MESSAGE', x, -23, 20, '#694c7b', 720);
    left(c, '“Can I check in late?”', x, 15, m ? 33 : 38, graphite, 650);
  });
  const drafts = [
    'I’ll check with the front desk.',
    'What time will you arrive?',
    'Could you share your booking ID?',
  ].map((s, i) =>
    panel(
      k,
      root,
      w,
      76,
      i === 1 ? '#dcd0fa' : '#211d31',
      (c) => {
        left(c, '0' + (i + 1), x, 0, 21, i === 1 ? '#52426d' : '#baa8db', 660);
        left(c, s, x + 55, 0, m ? 26 : 30, i === 1 ? ink : milk, 610, w - 104);
      },
      12,
    ),
  );
  const review = panel(k, root, w, 235, '#211d31', (c) => {
    left(c, 'Slack', x, -77, 31, milk, 740);
    left(c, '# front-desk', x + 101, -77, 26, '#d8c8f8', 530);
    line(c, x, -42, -x, -42, '#484055');
    left(c, 'Waiting for staff approval', x, 82, m ? 27 : 31, gold, 600);
  });
  const reason = k.face(root, w, 44, (c) =>
    left(c, '02   /   Ask for arrival time', x, 0, 27, '#e3d8ff', 660),
  );
  return (t) => {
    const choose = ease(0.48, 0.72, t),
      arrive = ease(0.67, 0.91, t);
    pose(request, 0, -159 + 23 * choose, 0, 1, -0.075 * (1 - choose));
    pose(review, 0, 119 + 29 * (1 - arrive), -26 * (1 - arrive), 1, 0, 0, 0.31 * (1 - arrive));
    fade(review, arrive);
    pose(reason, 0, -42, 0);
    fade(reason, ease(0.61, 0.79, t));
    drafts.forEach((d, i) => {
      const show = ease(0.04 + i * 0.079, 0.25 + i * 0.08, t),
        selected = i === 1;
      const start = -35 + 89 * i;
      pose(
        d,
        0,
        lerp(start + 45 * (1 - show), selected ? 124 : start + 24 * (i - 1), choose),
        selected ? 14 * choose : 0,
        1 - (selected ? 0.1 * choose : 0),
        0,
        0,
        -0.67 * (1 - show),
      );
      fade(d, show * (selected ? 1 : 1 - ease(0.48, 0.63, t)));
    });
  };
};

export const quote: Chapter = (k) => {
  const { root, small: m } = k;
  const photo = group(root);
  let loaded = false;
  k.poster(photo, '/demos/wrap-quote-agent/ford-f150.webp', 522, 348, (c, image) => {
    loaded = !!image;
    if (image) c.drawImage(image, -261, -174, 522, 348);
    else {
      rect(c, 0, 0, 522, 348, 0, '#efe9de');
      text(c, 'Ford F-150', 0, -19, 47, ink, 710);
      text(c, 'Crew cab  /  Black', 0, 34, 30, graphite);
    }
  });
  const mask = k.face(
    photo,
    522,
    348,
    (c) => {
      c.scale(522 / 1536, 348 / 1024);
      c.translate(-768, -512);
      const glass = new Path2D(
        'M503 389 Q564 327 624 319 L725 314 L718 434 L653 437 Q574 464 565 459 L557 404 L542 392 L503 397Z M797 311 L976 312 Q999 315 998 418 L971 433 L800 435Z',
      );
      c.fillStyle = '#44c7d18a';
      c.strokeStyle = '#b9ffff';
      c.lineWidth = 6;
      c.fill(glass);
      c.stroke(glass);
    },
    0,
    0,
    2,
  );
  const model = panel(
    k,
    photo,
    522,
    67,
    '#211f1e',
    (c) => text(c, '2022 Ford F-150   /   SUV + Truck', 0, 0, 27, milk, 630, 475),
    8,
  );
  pose(model, 0, 216, 0);
  const w = m ? 484 : 406;
  const bill = panel(
    k,
    root,
    w,
    m ? 231 : 420,
    paper,
    (c) => {
      const x = -w / 2 + 25;
      left(c, 'NORTHLINE WRAPS', x, m ? -79 : -169, 21, '#7f4f27', 720);
      left(c, 'Full window tint', x, m ? -31 : -109, m ? 32 : 39, graphite, 700);
      line(c, x, m ? 1 : -58, -x, m ? 1 : -58, '#dfd9cd');
      if (!m) left(c, 'SUV + Truck', x, -17, 27, graphite, 650);
      left(c, 'Catalog price', x, m ? 53 : 38, 26, '#515e63');
    },
    10,
  );
  const price = k.face(root, 186, 101, (c) =>
    text(c, '$' + truckOptions[0].cost, 0, 0, m ? 54 : 79, graphite, 740),
  );
  return (t) => {
    const detect = ease(0.11, 0.32, t),
      tint = ease(0.26, 0.53, t),
      dock = ease(0.46, 0.73, t),
      lookup = ease(0.59, 0.8, t);
    pose(
      photo,
      m ? 0 : -221 * dock,
      lerp(-20, m ? -167 : -36, dock),
      -20,
      lerp(m ? 0.98 : 1.05, m ? 0.67 : 1, dock),
      -0.23 * (1 - detect),
      0,
      0.1 * (1 - detect),
    );
    fade(mask, loaded ? tint : 0);
    fade(model, detect);
    const y = m ? 135 : 0;
    pose(bill, m ? 0 : 279 + 52 * (1 - lookup), y + 41 * (1 - lookup), 0, 1, 0.35 * (1 - lookup));
    fade(bill, lookup);
    pose(price, m ? 129 : 193, y + (m ? 52 : 130), 3);
    fade(price, ease(0.76, 0.93, t));
  };
};
