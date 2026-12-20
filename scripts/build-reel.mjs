// Curated 24-second edition. Reorder the manifest to cut a different reel.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const cuts = JSON.parse(readFileSync('lib/reel.json'));
const args = cuts.flatMap(([id, at]) => [
  '-ss',
  String(at),
  '-t',
  '2',
  '-i',
  'public/projects/plates/' + id + '.mp4',
]);
const filters = cuts
  .map((_, i) => '[' + i + ':v]fps=24,scale=864:540,setsar=1,setpts=PTS-STARTPTS[v' + i + ']')
  .join(';');
const concat = cuts.map((_, i) => '[v' + i + ']').join('') + 'concat=n=' + cuts.length + ':v=1:a=0[v]';
execFileSync('ffmpeg', [
  '-loglevel',
  'error',
  '-y',
  ...args,
  '-filter_complex',
  filters + ';' + concat,
  '-map',
  '[v]',
  '-an',
  '-vcodec',
  'libx264',
  '-threads',
  '4',
  '-pix_fmt',
  'yuv420p',
  '-crf',
  '22',
  '-movflags',
  '+faststart',
  'public/projects/highlights.mp4',
]);
