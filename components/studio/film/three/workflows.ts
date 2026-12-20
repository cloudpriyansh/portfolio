import * as T from 'three';
import { type Chapter, ease, group, pose, rect, text, ice, milk, mint, gold, lerp } from './kit';
import { panel, left, line, fade, check, paper, graphite, muted } from './surface';

export const inbox: Chapter = (k) => {
  const { root, small: m } = k;
  const width = m ? 530 : 445,
    x = -width / 2 + 26;
  const columns = ['GUIDE', 'Guide me to the trails'].map((value, i) => {
    const stack = group(root);
    const post = panel(k, stack, width, m ? 106 : 119, paper, (c) => {
      left(c, i ? 'GUEST QUESTION' : 'KEYWORD ONLY', x, -25, 21, '#315762', 700);
      left(c, value, x, 15, m ? 32 : 34, graphite, 670);
    });
    pose(post, 0, m ? -73 : -107, 0);
    const response = panel(k, stack, width, m ? 124 : 172, '#102a36', (c) => {
      left(c, i ? 'Agent replied' : 'Handled by ManyChat', x, m ? -33 : -48, 29, i ? mint : ice, 670);
      if (i) {
        left(c, '“The lake trail starts behind', x, m ? 5 : 5, 26, milk);
        left(c, 'the main lodge.”', x, m ? 34 : 38, 26, milk);
      } else left(c, 'No second reply sent', x, 12, 26, muted);
    });
    const log = k.face(stack, width, 40, (c) => {
      check(c, x + 10, 0, mint);
      left(c, i ? 'Logged   /   Sent' : 'Logged   /   Skipped', x + 38, 0, 23, muted, 630);
    });
    return { stack, log, response };
  });
  return (t) =>
    columns.forEach(({ stack, response, log }, i) => {
      const side = i ? 1 : -1;
      const enter = ease(0.04, 0.34, t),
        decision = ease(0.13 + i * 0.265, 0.38 + i * 0.265, t),
        record = ease(0.71 + 0.06 * i, 0.86 + 0.06 * i, t);
      pose(
        stack,
        m ? 0 : side * 238,
        m ? side * 141 + 4 : 0,
        -74 * (1 - enter),
        m ? 0.925 : 1,
        -side * 0.16 * (1 - enter),
        0,
        0.13 * (1 - enter),
      );
      pose(
        response,
        0,
        (m ? 48 : 58) + 12 * (1 - decision),
        -30 * (1 - decision),
        1,
        0,
        0,
        -0.53 * (1 - decision),
      );
      fade(response, decision);
      pose(log, 0, m ? 141 : 190, 0);
      fade(log, record);
    });
};

export const checkpoint: Chapter = (k) => {
  const { root, small: m } = k;
  const flow = group(root),
    w = m ? 519 : 748,
    x = -w / 2 + 30;
  panel(k, flow, w, 433, '#0c262c', (c) => {
    left(c, 'WORKFLOW   /   JOB 082', x, -174, 21, ice, 690);
    left(c, 'Customer refund', x, -121, m ? 40 : 46, milk, 710);
    line(c, x, -75, -x, -75, '#325050');
    line(c, x + 14, -14, x + 14, 152, '#496568', 4);
    for (let i = 0; i < 3; i++) rect(c, x + 14, -14 + 83 * i, 12, 12, 6, '#91acb0');
  });
  const steps = ['Refund requested', 'Human review', 'Refund resumed'].map((s, i) => {
    const label = k.face(flow, w - 108, 64, (c) => left(c, s, -(w - 108) / 2 + 9, 0, m ? 29 : 33, milk, 620));
    const complete = k.face(flow, 41, 41, (c) => {
      rect(c, 0, 0, 36, 36, 18, mint);
      check(c, 0, 0, graphite);
    });
    const pointer =
      i === 1
        ? k.face(flow, 42, 42, (c) => {
            rect(c, 0, 0, 39, 39, 20, '#594331');
            rect(c, -4, 0, 4, 15, 1, gold);
            rect(c, 4, 0, 4, 15, 1, gold);
          })
        : null;
    pose(label, 29, -14 + 83 * i, 4);
    pose(complete, x + 14, -14 + 83 * i, 7);
    if (pointer) pose(pointer, x + 14, -14 + 83 * i, 8);
    return { label, complete, pointer };
  });
  const track = k.face(flow, 6, 166, (c) => rect(c, 0, 0, 5, 166, 2, mint));
  const status = ['Waiting', 'Approved'].map((s) =>
    k.face(flow, m ? 157 : 202, 52, (c) => {
      rect(c, 0, 0, m ? 156 : 197, 50, 9, s === 'Waiting' ? '#503821' : '#1b4642');
      text(c, s, 0, 0, m ? 24 : 26, s === 'Waiting' ? gold : mint, 670);
    }),
  );
  return (t) => {
    const pause = ease(0.1, 0.37, t),
      clear = ease(0.56, 0.68, t),
      resume = ease(0.69, 0.92, t);
    const span = (pause + resume) * 0.5;
    const review = pause * (1 - resume);
    pose(
      flow,
      0,
      -15 * review,
      -175 * (1 - pause) + 69 * review,
      1,
      -0.35 * (1 - pause) + 0.125 * review,
      0,
      0.24 * (1 - pause) - 0.065 * review,
    );
    pose(track, x + 14, -14 + 83 * span, 3);
    track.scale.y = span;
    steps.forEach(({ label, complete, pointer }, i) => {
      const seen = i === 0 ? 1 : i === 1 ? pause : resume;
      fade(label, 0.17 + 0.83 * seen);
      fade(complete, i === 1 ? clear : seen);
      if (pointer) fade(pointer, pause * (1 - clear));
    });
    status.forEach((s, i) => {
      pose(s, m ? 154 : 245, 69, 9, 1, 0, 0, (i ? 1 - clear : -clear) * 1.45);
      fade(s, i ? ease(0.45, 1, clear) : pause * (1 - ease(0, 0.55, clear)));
    });
  };
};

export const listings: Chapter = (k) => {
  const { root, small: m } = k;
  const records = ['ORGANIZER', 'VENUE'].map((title, i) => {
    const layer = group(root);
    const page = panel(
      k,
      layer,
      460,
      206,
      paper,
      (c) => {
        left(c, title, -204, -65, 21, '#833761', 690);
        left(c, i ? 'City Hall · Summer Expo' : 'Summer Expo 2026', -204, -12, 33, graphite, 690, 410);
        line(c, -204, 20, 204, 20, '#d8d2ce');
        left(c, 'June 14', -204, 60, 28, graphite, 640);
        left(c, 'City Hall', 19, 60, 28, graphite, 640);
      },
      11,
    );
    const mark = k.face(layer, 414, 48, (c) => {
      rect(c, -113, 0, 185, 48, 6, '#d873a7');
      rect(c, 111, 0, 185, 48, 6, '#d873a7');
    });
    return { page, mark, layer };
  });
  const single = panel(k, root, m ? 504 : 654, 299, paper, (c) => {
    const x = m ? -222 : -287;
    left(c, '1 EVENT    /    2 SOURCES', x, -103, 21, '#85335e', 710);
    left(c, 'Summer Expo 2026', x, -43, m ? 41 : 49, graphite, 730);
    left(c, 'June 14    ·    City Hall', x, 17, 31, graphite, 530);
    line(c, x, 57, -x, 57, '#d8d2ce');
    for (let i = 0; i < 2; i++) {
      const xx = x + i * (m ? 231 : 277);
      check(c, xx + 10, 101, '#773351');
      left(c, i ? 'Venue' : 'Organizer', xx + 38, 101, 26, '#773351', 650);
    }
  });
  const match = k.face(root, 465, 53, (c) => text(c, 'Date and venue match', 0, 0, 28, '#ffd3e9', 630));
  return (t) => {
    const align = ease(0.06, 0.36, t),
      trace = ease(0.32, 0.48, t),
      join = ease(0.56, 0.83, t);
    records.forEach(({ page, layer, mark }, i) => {
      const side = i ? 1 : -1;
      const y = m ? 119 : 56 * (1 - align);
      pose(
        layer,
        side * (m ? 17 * (1 - align) : 242) * (1 - join),
        side * y * (1 - join) - 25 * trace * (1 - join),
        -90 * (1 - align) - 67 * join,
        1 - 0.09 * join,
        side * 0.27 * (1 - align),
        side * 0.05 * (1 - align),
        0,
      );
      fade(page, 1 - ease(0.19, 0.8, join));
      pose(mark, 0, 60, 4);
      mark.scale.x = trace;
      fade(mark, 0.36 * trace * (1 - ease(0.12, 0.46, join)));
    });
    pose(match, 0, m ? 244 : 157);
    fade(match, trace * (1 - ease(0.04, 0.46, join)));
    pose(single, 0, 16 * (1 - join), -64 * (1 - join), 0.91 + 0.09 * join, 0, 0, -0.42 * (1 - join));
    fade(single, ease(0.4, 1, join));
  };
};

export const trading: Chapter = (k) => {
  const { root, small: m } = k;
  const stage = group(root);
  const count = m ? 26 : 46,
    w = m ? 525 : 888,
    inner = w - 60;
  // Static candle transforms. Scrolling grows the visible instance count and
  // moves a single camera plane instead of re-uploading a matrix per candle.
  const chart = k.batch(stage, new T.BoxGeometry(1, 1, 1), count * 2, '#fff', true);
  (chart.mesh.material as T.Material).transparent = true;
  const grid = k.face(stage, w, 192, (c) => {
    left(c, 'MARKET FEED', -inner / 2, -72, 22, ice, 720);
    text(c, 'SIMULATION', inner / 2, -72, 20, muted, 710, 200, 'right');
    for (let j = 0; j < 4; j++) line(c, -inner / 2, -41 + j * 43, inner / 2, -41 + j * 43, '#a9d7d542', 1.3);
  });
  pose(grid, 0, 0, -4);
  for (let i = 0; i < count; i++) {
    const fraction = i / count,
      x = inner * (fraction - 0.5) + inner / (count * 2);
    const y = 49 - fraction * 68 + Math.sin(i * 0.72) * 11 + Math.sin(i * 0.34) * 10;
    const dy = Math.sin(i * 1.83) * 15 + 4,
      tint = dy > 0 ? '#9ce4cb' : '#ed977e';
    chart.set(i * 2, x, y, 1, (inner / count) * 0.58, 8 + Math.abs(dy), 3, 0, tint);
    chart.set(i * 2 + 1, x, y, 1, 2, 22 + Math.abs(dy), 3, 0, tint);
  }
  const gauge = panel(k, root, w, 160, '#0a2229', (c) => {
    left(c, m ? 'Feed' : 'Feed coverage', -inner / 2, -32, m ? 26 : 31, milk, 610);
    text(c, '95% required', inner / 2, -32, m ? 24 : 27, gold, 620, 213, 'right');
    rect(c, 0, 27, inner, 19, 3, '#3d535d');
    rect(c, 0.45 * inner, 27, 4, 53, 2, gold);
  });
  const fill = k.face(root, inner, 18, (c) => rect(c, 0, 0, inner, 18, 2, mint));
  const gap = k.face(root, inner * 0.138, 18, (c) => {
    const size = inner * 0.138;
    rect(c, 0, 0, size, 18, 1, '#98513f');
    for (let i = -size / 2; i < size / 2; i += 10) line(c, i, 9, i + 8, -9, '#ffd8c0', 2.3);
  });
  const value = k.face(root, 162, 53, (c) => text(c, '81.2%', 0, 0, m ? 29 : 35, mint, 690));
  const block = panel(k, root, w, 78, '#392425', (c) =>
    text(c, 'Simulated order blocked', 0, 0, m ? 34 : 38, '#ffd5c7', 680, w - 46),
  );
  return (t) => {
    const draw = ease(0, 0.34, t),
      test = ease(0.22, 0.43, t),
      measure = ease(0.34, 0.66, t),
      decision = ease(0.76, 0.92, t);
    pose(stage, 0, lerp(-43, -137, test), -80 * (1 - test), 1, -0.25 * (1 - test), 0, 0.19 * (1 - test));
    chart.mesh.count = (9 + Math.round(draw * (count - 9))) * 2;
    fade(chart.mesh, 1 - 0.55 * test);
    pose(gauge, 0, 54 + 28 * (1 - test), 0, 1, 0, 0, -0.31 * (1 - test));
    fade(gauge, test);
    const coverage = 0.812 * measure;
    pose(fill, (coverage - 1) * inner * 0.5, 81, 3);
    fill.scale.x = coverage;
    fade(fill, test);
    pose(gap, inner * 0.381, 81, 3);
    fade(gap, ease(0.65, 0.76, t));
    pose(value, m ? -55 : 0, 22, 3);
    fade(value, ease(0.58, 0.7, t));
    pose(block, 0, 195 + 23 * (1 - decision), 0);
    fade(block, decision);
  };
};
