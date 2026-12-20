import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import { catalog, groups, scenes } from '../lib/scenes.ts';
import { projects } from '../lib/content.ts';
import { previewNarration } from '../lib/preview-narration.ts';
import { architectures, homeTour } from '../lib/narration.ts';
import { flightInFilm, viewBox } from '../components/studio/flight/course.ts';

import {
  program,
  sequence,
  colors,
  cuts,
  span,
  readTime,
  toTime,
  clipPosition,
} from '../components/studio/film/sequence.ts';

const read = (name) => JSON.parse(readFileSync(new URL('../lib/' + name + '.json', import.meta.url)));
const plates = read('plates'),
  reel = read('reel'),
  list = catalog(projects, plates);
const ids = new Set(list.map((i) => i.id));
test('catalog identities, chapters, architecture and related projects agree', () => {
  assert.equal(ids.size, list.length);
  for (const [id, s] of Object.entries(scenes)) {
    assert.ok(ids.has(id), id);
    assert.ok(groups.includes(s.group));
    assert.ok(ids.has(s.related) && id !== s.related);
    assert.equal(new Set(s.keys).size, s.keys.length);
    assert.equal(s.keys.length, previewNarration[id].length);
    assert.equal(s.chapters.length, s.keys.length);
    for (const n of s.chapters) assert.ok(architectures[id].steps[n], id);
  }
});
test('a new project works without adding an animation or changing narration', () => {
  const turns = homeTour.map((s) => s.turn);
  const extra = { id: 'test-only', name: 'Test', title: 'Sample', technologies: [], poster: '/example.webp' };
  const updated = catalog([...projects, extra], plates);
  assert.deepEqual(updated.slice(0, -1), list);
  assert.equal(updated.at(-1).no, String(projects.length + 1));
  assert.equal(updated.at(-1).poster, extra.poster);
  assert.equal(updated.at(-1).id, extra.id);
  assert.equal(scenes[extra.id], undefined);
  assert.deepEqual(
    homeTour.map((s) => s.turn),
    turns,
  );
  for (const step of homeTour) if (step.project && step.project !== 'intro') assert.ok(ids.has(step.project));
});
test('the 24-second reel uses distinct, available project clips and posters', () => {
  assert.equal(reel.length, 12);
  assert.equal(new Set(reel.map(([slug]) => slug)).size, reel.length);
  for (const [id, at] of reel) {
    const item = list.find((p) => p.id === id);
    assert.ok(item && scenes[id] && at >= 0);
    for (const url of [item.poster, item.video]) assert.ok(existsSync('public' + url), url);
  }
  assert.ok(existsSync('public/projects/highlights.mp4'));
});

test('uRecruits leads the scroll, project catalogue and narrated walkthrough', () => {
  assert.equal(sequence[0], 'urecruits');
  assert.equal(projects[0].id, sequence[0]);
  assert.equal(homeTour.find((step) => step.project)?.project, sequence[0]);
});

test('each result stays readable before its transition, including the final chapter', () => {
  const count = sequence.length;
  for (const index of sequence.keys()) {
    const start = toTime(index, 1);
    const hold = readTime(start + 0.24, count);
    assert.deepEqual(hold, { n: index, index, progress: 1, transition: 0 });
    if (index === count - 1) assert.ok(span(count) >= start + 0.24);
  }
});

test('the motion sequence covers every named scene once and preserves future projects', () => {
  assert.deepEqual(new Set(sequence), new Set(Object.keys(scenes)));
  assert.deepEqual(
    program(list).map((item) => item.id),
    sequence,
  );
  const extra = { id: 'future' };
  assert.equal(program([extra, ...list]).at(-1), extra);
  for (const id of sequence) assert.ok(colors[id] && ids.has(id));
});
test('the scrubber, stage buttons and narrator agree when moving in both directions', () => {
  const count = sequence.length;
  for (const i of sequence.keys()) {
    for (const progress of cuts) {
      const frame = readTime(toTime(i, progress), count);
      assert.equal(frame.index, i);
      assert.equal(frame.transition, 0);
      assert.ok(Math.abs(frame.progress - progress) < 0.00001);
    }
    assert.equal(readTime(i + 0.81, count).index, i);
    assert.equal(readTime(i + 0.97, count).index, Math.min(count - 1, i + 1));
  }
  assert.equal(clipPosition(999, count), span(count));
  assert.equal(clipPosition(-1, count), 0);
  assert.deepEqual(readTime(span(count), count), { n: count - 1, progress: 1, index: count - 1, transition: 0 });
});

test('the paper plane stays in frame, and all cuts meet the next flight on desktop and mobile', () => {
  for (const [w, h] of [
    [1316, 538],
    [382, 444],
    [280, 257],
  ]) {
    const { small, scale } = viewBox(w, h);
    for (const [n, id] of sequence.entries()) {
      const next = sequence[(n + 1) % sequence.length];
      const pose = (t, mix = 0) => flightInFilm({ id, next, t, mix, intro: 1, still: false }, small);
      const samples = Array.from({ length: 141 }, (_, i) => (i <= 100 ? pose(i / 100) : pose(1, (i - 100) / 40)));
      for (const [i, [x, y, size]] of samples.entries()) {
        assert.ok(
          Math.abs(x * scale) < w / 2 && Math.abs(y * scale) < h / 2 && Number.isFinite(size) && size > 0,
          id + ' at ' + i,
        );
        if (i > 0) assert.ok(Math.hypot(x - samples[i - 1][0], y - samples[i - 1][1]) < 65, id + ' jump at ' + i);
      }
      assert.deepEqual(
        samples.at(-1),
        flightInFilm({ id: next, next: '', t: 0, mix: 0, intro: 1, still: false }, small),
      );
      for (let i = 100; i >= 0; i--) assert.deepEqual(pose(i / 100), samples[i]);
    }
  }
});
