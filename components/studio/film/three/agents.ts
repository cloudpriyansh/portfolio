import * as T from 'three';
import { type Chapter, ease, group, pose, rect, text, ink, ice, milk, mint, gold, lerp } from './kit';
import { panel, line, left, check, fade, muted, graphite, paper } from './surface';

// Route one real sample prompt through the five-agent topology. The selected
// branch becomes the calendar header, so reversing the scroll retraces the handoff.
export const recruitment: Chapter = (k) => {
  const { root, small: m } = k;
  const graph = group(root);
  const hubX = m ? 0 : -242,
    hubY = m ? -118 : 36,
    destX = m ? 0 : 262,
    destY = m ? 76 : 0;
  const request = panel(k, graph, m ? 520 : 448, m ? 96 : 126, paper, (c) => {
    const x = m ? -234 : -198;
    left(c, 'RECRUITER', x, m ? -21 : -32, 19, '#45627b', 740);
    left(c, 'Interview with Aarav Mehta', x, 15, m ? 32 : 30, graphite, 680, m ? 470 : 396);
  });
  pose(request, hubX, m ? -225 : -143, 1);
  const hub = panel(
    k,
    graph,
    324,
    94,
    '#14243b',
    (c) => {
      text(c, 'LANGGRAPH', 0, -20, 19, ice, 740);
      text(c, 'Supervisor', 0, 13, 34);
    },
    15,
    '#92cbe5',
  );
  pose(hub, hubX, hubY, 1);
  const intake = k.face(
    graph,
    25,
    76,
    (c) => {
      line(c, 0, -36, 0, 30, ice, 2.6);
      line(c, -7, 23, 0, 31, ice, 3);
      line(c, 0, 31, 7, 23, ice, 3);
    },
    hubX,
    -46,
    -4,
  );
  const positions = m
    ? [
        [-175, -6],
        [175, -6],
        [0, 76],
        [-175, 164],
        [175, 164],
      ]
    : [
        [262, -184],
        [262, -92],
        [262, 0],
        [262, 92],
        [262, 184],
      ];
  const names = ['Jobs', 'Workflows', 'Scheduling', 'Assessments', 'Guidance'];
  const routes = names.map((name, i) => {
    const [x, y] = positions[i],
      chosen = i === 2;
    const node = panel(
      k,
      graph,
      m ? 218 : 333,
      m ? 68 : 74,
      chosen ? '#c2edff' : '#17273c',
      (c) => {
        if (!m) {
          c.save();
          c.translate(-128, 0);
          c.strokeStyle = chosen ? '#295573' : '#acd4ed';
          c.lineWidth = 2.7;
          c.lineJoin = 'round';
          c.lineCap = 'round';
          c.stroke(
            new Path2D(
              [
                'M-15 -9H15V12H-15Z M-6 -9V-14H6V-9 M-15 0H15 M0 -2V3',
                'M-14 -14H-3V-3H-14Z M3 3H14V14H3Z M-9 2V9H-2 M2 -9H9V-2',
                'M-15 -11H15V14H-15Z M-15 -4H15 M-8 -15V-9 M8 -15V-9 M-6 5L-2 8L6 1',
                'M-12 -14H12V14H-12Z M-6 0L-1 5L6 -4',
                'M-14 -12H14V7H-4L-11 14V7H-14Z M-6 -3H6',
              ][i],
            ),
          );
          c.restore();
        }
        text(c, name, m ? 0 : 20, 0, m ? 25 : 29, chosen ? ink : milk, 650, m ? 191 : 218);
      },
      13,
      chosen ? '#e2f5ff' : '#a8c9ff66',
    );
    // Terminate each line at its socket, even when the node is translucent.
    const points = m
      ? chosen
        ? [
            [0, -72, -5],
            [0, -6, -5],
            [0, 42, -5],
          ]
        : [
            [0, -72, -5],
            [0, y - 32, -5],
            [Math.sign(x) * 24, y, -5],
            [Math.sign(x) * 66, y, -5],
          ]
      : [
          [-80, hubY, -5],
          [-48, hubY, -5],
          [48, y, -5],
          [96, y, -5],
        ];
    const { line: wire, curve } = k.wire(graph, points, chosen ? 2.5 : 1.7, chosen ? '#87b9ea' : '#6080a0');
    const material = wire.material as T.Material;
    material.transparent = true;
    material.depthWrite = false;
    wire.renderOrder = -1;
    return { node, x, y, chosen, wire, curve };
  });
  const pulse = k.mesh(graph, new T.SphereGeometry(7, 14, 8), k.finish('#f5ffff', true));
  const calendar = group(root);
  const width = m ? 522 : 712;
  const proposal = panel(k, calendar, width, 323, paper, (c) => {
    left(c, 'Aarav Mehta', -width / 2 + 30, -108, 42, graphite, 700);
    left(c, 'Interview availability', -width / 2 + 30, -63, 26, '#4e6572', 530);
    line(c, -width / 2 + 30, -25, width / 2 - 30, -25, '#ced9df');
    ['MON', 'TUE', 'WED'].forEach((day, i) => {
      const x = ((i - 1) * (width - 45)) / 3;
      text(c, day, x, 19, 22, '#566872', 710);
      text(c, ['9:00 AM', '10:00 AM', '2:30 PM'][i], x, 83, m ? 27 : 32, graphite, 650);
    });
  });
  pose(proposal, 0, 0, 0);
  const focus = panel(
    k,
    calendar,
    m ? 154 : 213,
    65,
    '#154d79',
    (c) => text(c, '10:00 AM', 0, 0, m ? 27 : 32, milk, 700),
    10,
  );
  const state = panel(k, calendar, width, 74, '#12243a', (c) => {
    rect(c, m ? -204 : -267, 0, 13, 13, 7, gold);
    text(c, 'Awaiting recruiter approval', 15, 0, m ? 29 : 34, milk, 640);
  });
  return (t) => {
    const route = ease(0.08, 0.49, t),
      open = ease(0.54, 0.79, t),
      clear = ease(0.52, 0.68, t);
    pose(graph, 0, 0, -80 * (1 - route), 1, -0.19 * (1 - route), 0, 0.1 * (1 - route));
    fade(intake, m ? 0 : 1 - clear);
    fade(request, 1 - clear);
    fade(hub, 1 - clear);
    for (const { node, x, y, chosen, wire } of routes) {
      const dim = (1 - clear) * (1 - 0.39 * route);
      fade(wire, chosen ? 1 - clear : dim);
      pose(
        node,
        x * (1 - (chosen ? open : 0)),
        chosen ? lerp(y, -209, open) : y,
        chosen ? 18 * route : 0,
        1,
        0,
        0,
        chosen ? 0 : -clear * 0.33,
      );
      fade(node, chosen ? 1 : dim);
    }
    pulse.visible = route > 0 && route < 1;
    pulse.scale.setScalar(Math.sin(Math.PI * route));
    routes[2].curve.getPoint(route, pulse.position);
    pulse.position.z = -3;
    pose(
      calendar,
      destX * (1 - open),
      lerp(destY + 115, 0, open),
      -160 * (1 - open),
      0.87 + 0.13 * open,
      -0.2 * (1 - open),
      0,
      -0.95 * (1 - open),
    );
    fade(proposal, ease(0.62, 0.77, t));
    pose(focus, 0, 83, 3);
    fade(focus, ease(0.76, 0.87, t));
    pose(state, 0, 224, 0);
    fade(state, ease(0.83, 0.96, t));
  };
};

export const leads: Chapter = (k) => {
  const { root, small: m } = k;
  const w = m ? 538 : 876,
    x = -w / 2 + 27;
  const search = panel(k, root, w, 115, '#102d28', (c) => {
    left(c, 'LEAD SEARCH', x, -27, 20, mint, 730);
    left(c, 'US software firms, 51–200 staff', x, 15, m ? 31 : 39, milk, 640, w - 54);
  });
  const query = panel(k, root, w, 115, '#102d28', (c) => {
    left(c, 'CLICKHOUSE   /   SOFTWARE', x, -27, 20, mint, 730);
    left(c, "country = 'US'  AND  staff BETWEEN 51 AND 200", x, 16, m ? 24 : 32, milk, 560, w - 54);
  });
  const records = [
    ['Clearwater', 'CA', 'Software', '112'],
    ['Maple & Co.', 'US', 'Retail', '84'],
    ['Cobaltline', 'US', 'Software', '126'],
    ['Onward', 'US', 'Software', '315'],
  ];
  const rows = records.map(([name, country, field, count], i) =>
    panel(
      k,
      root,
      w,
      71,
      i === 2 ? '#def6e8' : '#143d32',
      (c) => {
        const col = i === 2 ? graphite : milk;
        left(c, name, x, 0, m ? 26 : 31, col, 700, w * 0.31);
        text(c, country, -0.107 * w, 0, m ? 23 : 25, col, 530);
        text(c, field, 0.101 * w, 0, m ? 23 : 25, col, 530);
        text(c, count + ' staff', w / 2 - 22, 0, m ? 23 : 24, col, 520, 0.22 * w, 'right');
      },
      10,
    ),
  );
  const rejects = rows.map((row, i) => {
    if (i === 2) return null;
    const [cx, box] = i === 0 ? [-0.107 * w, 68] : i === 1 ? [0.101 * w, 99] : [w / 2 - 76, 119];
    return k.face(
      row,
      box,
      48,
      (c) => {
        rect(c, 0, 0, box, 48, 8, '#fdab705c');
        c.strokeStyle = '#f8b580';
        c.lineWidth = 3;
        c.stroke();
      },
      cx,
      0,
      2,
    );
  });
  const person = panel(k, root, w, 177, '#102e27', (c) => {
    rect(c, x + 42, -12, 84, 84, 42, mint);
    text(c, 'MM', x + 42, -12, 31, graphite, 680);
    left(c, 'Maya Moreau', x + 112, -38, m ? 34 : 39, milk, 710);
    left(c, 'Marketing  /  Cobaltline', x + 112, 4, 25, muted, 520);
    left(c, '+1 512 555 0142', x + 112, 44, 27, mint, 650);
  });
  return (t) => {
    const reveal = ease(0.11, 0.29, t),
      commit = ease(0.56, 0.81, t),
      lead = ease(0.7, 0.93, t);
    const y = -179 - 12 * commit;
    pose(search, 0, y, 0, 1, 0, 0, reveal * 1.55);
    fade(search, 1 - ease(0.37, 0.58, reveal));
    pose(query, 0, y, 0, 1, 0, 0, (reveal - 1) * 1.55);
    fade(query, ease(0.41, 0.63, reveal));
    rows.forEach((row, i) => {
      const exclude = i === 2 ? 0 : ease(0.12 + i * 0.081, 0.35 + i * 0.073, t);
      pose(
        row,
        -exclude * (m ? 15 : 54),
        lerp(-60 + 83 * i, -63, commit),
        -90 * exclude,
        1,
        -exclude * 0.14,
        0,
        -0.12 * (1 - reveal),
      );
      const rejected = rejects[i];
      if (rejected) fade(rejected, Math.sin(Math.PI * exclude) * (1 - ease(0.46, 0.56, t)));
      fade(row, i === 2 ? 1 : (1 - 0.72 * exclude) * (1 - ease(0.48, 0.64, t)));
    });
    pose(person, 0, 90 + 46 * (1 - lead), -75 * (1 - lead), 1, 0, 0, -0.7 * (1 - lead));
    fade(person, lead);
  };
};

export const voice: Chapter = (k) => {
  const { root, small: m } = k;
  const width = m ? 514 : 812;
  const call = panel(k, root, width, 116, '#101d39', (c) => {
    left(c, 'CALLER    /    +1 512 555 0142', -width / 2 + 23, -26, 21, ice, 660);
    left(c, '“Can you call me tomorrow?”', -width / 2 + 23, 16, m ? 32 : 40, milk, 630, width - 46);
  });
  // One draw for the waveform. Its envelope follows the two spoken phrases.
  const wave = k.batch(root, new T.BoxGeometry(1, 1, 1), 87, '#ffffff', true);
  wave.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const response = panel(k, root, width, 93, '#172b50', (c) => {
    left(c, 'CALLER', -width / 2 + 22, 0, 21, ice, 710);
    left(c, '“Ten works.”', -width / 2 + 164, 0, m ? 33 : 36, milk, 610);
  });
  const times = ['9:30 AM', '10:00 AM', '11:30 AM'].map((s, i) =>
    panel(
      k,
      root,
      (width - 28) / 3,
      74,
      i === 1 ? '#d1f1ff' : '#152744',
      (c) => {
        text(c, s, 0, 0, m ? 28 : 32, i === 1 ? ink : milk, 650);
      },
      10,
    ),
  );
  const day = k.face(root, 460, 42, (c) => text(c, 'TOMORROW', 0, 0, 23, ice, 700));
  const outcome = panel(k, root, width, 70, '#112040', (c) => {
    check(c, m ? -211 : -255, 0, mint);
    text(c, 'Booked  ·  Lead record updated', 17, 0, m ? 27 : 31, mint, 620, width - 80);
  });
  return (t) => {
    const listen = ease(0.12, 0.4, t),
      choose = ease(0.54, 0.8, t),
      done = ease(0.76, 0.94, t);
    pose(call, 0, -173 + 14 * choose);
    pose(wave.mesh, 0, lerp(25, -68, listen), 0, 1, -0.25 * (1 - listen), 0, 0.13 * (1 - listen));
    for (let i = 0; i < 87; i++) {
      const n = i / 86,
        peak = Math.sin(n * Math.PI);
      const amplitude = Math.abs(Math.cos(i * 0.193 + t * 9) * Math.sin(i * 0.91 - t * 14));
      const height = 5 + peak * (24 + 140 * amplitude) * (1 - 0.84 * listen) * (1 - 0.76 * done);
      wave.set(
        i,
        (n - 0.5) * (width - 24),
        0,
        18 * peak * (1 - listen),
        m ? 3.3 : 5,
        height,
        3,
        0,
        i < 44 ? ice : '#c7c9ff',
      );
    }
    pose(response, 0, 6, 0, 1, 0, 0, 0.26 * (1 - listen));
    fade(response, ease(0.34, 0.49, t));
    pose(day, 0, 86);
    fade(day, listen);
    times.forEach((row, i) => {
      const progress = ease(0.19 + 0.045 * i, 0.36 + 0.045 * i, t);
      pose(
        row,
        ((i - 1) * (width + 14)) / 3,
        156 - 15 * choose + 18 * (1 - progress),
        i === 1 ? 20 * choose : -66 * choose,
        1 + (i === 1 ? 0.24 : 0) * choose,
        0,
        0,
        -0.55 * (1 - progress),
      );
      fade(row, progress * (i === 1 ? 1 : 1 - choose));
    });
    pose(outcome, 0, 241 - 10 * done, 0);
    fade(outcome, done);
  };
};

export const documentSearch: Chapter = (k) => {
  const { root, small: m } = k;
  const page = group(root);
  const question = panel(k, root, m ? 531 : 694, 74, '#251e1c', (c) =>
    text(c, 'How much notice is required?', 0, 0, m ? 31 : 36, milk, 610, 502),
  );
  const sheet = panel(
    k,
    page,
    470,
    345,
    paper,
    (c) => {
      left(c, 'SERVICE AGREEMENT', -202, -133, 19, '#746354', 720);
      text(c, '04', 198, -133, 21, graphite, 690, 55, 'right');
      line(c, -202, -105, 202, -105, '#c0bcb4');
      left(c, '4. Termination', -202, -60, 36, graphite, 740);
      [
        'Either party may terminate',
        'this agreement by giving',
        '90 days’ written notice',
        'to the other party.',
      ].forEach((s, i) => {
        left(c, s, -202, -6 + 39 * i, 26, graphite, i === 2 ? 750 : 480);
      });
    },
    6,
  );
  const highlight = k.face(page, 347, 39, (c) => rect(c, 0, 0, 347, 39, 3, '#ffcb27'));
  const cover = k.face(page, 470, 345, (c) => {
    rect(c, 0, 0, 470, 345, 5, '#e3ded4');
    left(c, 'SERVICE AGREEMENT', -202, -132, 20, graphite, 710);
    text(c, '03', 200, -132, 21, graphite, 690, 55, 'right');
    line(c, -202, -105, 202, -105, '#c3bfb9');
    left(c, '3. Services', -202, -54, 38, graphite, 700);
    for (let j = 0; j < 5; j++) {
      const len = j === 4 ? 201 : 387;
      rect(c, -202 + len / 2, 2 + j * 30, len, 8, 2, '#bbb6aa');
    }
  });
  // Bend a ruled strip around a moving cylindrical fold. Arc length is preserved
  // across the gutter and no new geometry or textures are allocated while scrubbing.
  const geometry = k.own(new T.PlaneGeometry(470, 345, 48, 1));
  cover.geometry = geometry;
  cover.frustumCulled = false;
  const vertices = geometry.attributes.position as T.BufferAttribute;
  vertices.setUsage(T.DynamicDrawUsage);
  const back = k.mesh(
    page,
    geometry,
    new T.MeshBasicMaterial({ color: '#eae5dd', side: T.BackSide, transparent: true, depthWrite: false }),
  );
  back.frustumCulled = false;
  back.renderOrder = cover.renderOrder = 2;
  const answer = panel(k, root, m ? 494 : 430, 143, '#241f1c', (c) => {
    left(c, 'ANSWER     /     P. 04', -186, -34, 21, gold, 710);
    left(c, '90 days’ written notice', -186, 17, 34, milk, 680, 375);
  });
  return (t) => {
    const turn = ease(0.09, 0.43, t),
      trace = ease(0.405, 0.57, t),
      settle = ease(0.65, 0.88, t);
    pose(question, 0, m ? -228 : -208, 0);
    fade(question, 1 - 0.23 * settle);
    pose(
      page,
      m ? 0 : -234 * settle,
      lerp(47, m ? -14 : 23, settle),
      -41 + 40 * settle,
      m ? 0.94 : 1,
      -0.18 * (1 - turn),
      0,
      0.16 * (1 - turn),
    );
    pose(sheet, 0, 0, -2);
    cover.visible = back.visible = turn < 1;
    if (cover.visible) {
      const fold = 470 - 600 * turn,
        radius = 38;
      for (let i = 0; i < vertices.count; i++) {
        const u = 470 * geometry.attributes.uv.getX(i);
        const d = Math.max(0, u - fold),
          a = Math.min(Math.PI, d / radius);
        vertices.setX(i, u - d + Math.sin(a) * radius - Math.max(0, d - radius * Math.PI) - 235);
        vertices.setZ(i, radius * (1 - Math.cos(a)));
      }
      vertices.needsUpdate = true;
      fade(cover, 1 - ease(0.54, 0.91, turn));
      fade(back, 1 - ease(0.51, 0.9, turn));
    }
    pose(highlight, -208 + 173 * trace, 72, 3);
    highlight.scale.x = trace;
    fade(highlight, 0.38 * trace);
    pose(answer, m ? 0 : 248 + (1 - settle) * 62, m ? 231 : 26, 6, 1, -0.33 * (1 - settle));
    fade(answer, settle);
  };
};
