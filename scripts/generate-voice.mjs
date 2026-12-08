/**
 * Pre-generates narration clips with ElevenLabs for every narrated line that has
 * no clip yet. Clips are content-addressed (voice + model + spoken text), so
 * only new or changed lines are generated.
 *
 *   npm run voice              # generate missing clips
 *   npm run voice -- --dry     # list what would be generated and the character cost
 *   npm run voice -- --prune   # delete clips no longer used
 *   npm run voice -- --limit 3 # generate at most three clips
 *
 * Voices: lib/voice-config.json holds a "tour" voice (home tour) and a
 * "walkthrough" voice (project walkthroughs); set them at /voice-samples/ in dev.
 * Lines are generated in site order (home tour first) so a short quota still
 * covers what most visitors hear; anything missing falls back to browser speech.
 * Keys: ELEVENLABS_API_KEY (and optional ELEVENLABS_API_KEY_2) in .env.local.
 * Output: public/narration/<id>.mp3, <id>.json (word timings), lib/narration-manifest.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import { allNarration } from '../lib/narration.ts';
import { clipId, spokenPlan } from '../lib/voice.ts';
import { createSynth, loadKeys, models, quotas, wordTimings } from './lib/elevenlabs.mjs';

const args = process.argv.slice(2);
const flag = name => args.includes(name);
const limit = Number(args[args.indexOf('--limit') + 1]) || 0;
const OUT = path.join(process.cwd(), 'public', 'narration');
const MANIFEST = path.join(process.cwd(), 'lib', 'narration-manifest.json');
const cast = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'lib', 'voice-config.json'), 'utf8'));

const seen = new Set();
const plan = allNarration().map(({ text, cast: role }) => ({ text, role, voice: cast[role], id: clipId(text, cast[role]), ...spokenPlan(text) }))
  .filter(item => !seen.has(item.id) && seen.add(item.id));
fs.mkdirSync(OUT, { recursive: true });

if (flag('--prune')) {
  const keep = new Set(plan.map(item => item.id));
  const stale = fs.readdirSync(OUT).filter(file => /\.(mp3|json)$/.test(file) && !keep.has(file.replace(/\.(mp3|json)$/, '')));
  stale.forEach(file => fs.unlinkSync(path.join(OUT, file)));
  console.log(`voice: pruned ${stale.length} unused file(s)`);
}

const pending = plan.filter(item => !fs.existsSync(path.join(OUT, `${item.id}.mp3`)) || !fs.existsSync(path.join(OUT, `${item.id}.json`)));
const todo = limit ? pending.slice(0, limit) : pending;
const keys = loadKeys();
const rates = keys.length ? await models(keys[0].key).catch(() => []) : [];
const multiplier = modelId => rates.find(entry => entry.model_id === modelId)?.model_rates?.character_cost_multiplier ?? 1;
const cost = Math.ceil(todo.reduce((sum, item) => sum + item.spoken.length * multiplier(item.voice.modelId), 0));
for (const [role, voice] of Object.entries(cast)) console.log(`voice: ${role} → ${voice.voiceName} (${voice.voiceId}) · ${voice.modelId} · ${voice.outputFormat}`);
console.log(`voice: ${plan.length} lines, ${todo.length} to generate, about ${cost} characters`);

if (flag('--dry')) {
  todo.forEach(item => console.log(` - ${item.id}  [${item.voice.voiceName}] ${item.text.slice(0, 72)}…`));
} else if (todo.length) {
  if (!keys.length) { console.error('ELEVENLABS_API_KEY missing. Add it to .env.local.'); process.exit(1); }
  const remaining = (await quotas(keys)).reduce((sum, quota) => sum + quota.remaining, 0);
  console.log(`voice: ${remaining} characters left across ${keys.length} key(s)`);
  if (remaining < cost) console.log('voice: not enough characters for every line; generating until the quota runs out.');
  const synthesize = createSynth(keys);
  const queue = [...todo];
  let done = 0, failed = 0;
  await Promise.all(Array.from({ length: 2 }, async () => {
    while (queue.length) {
      const item = queue.shift();
      try {
        const { mp3, alignment } = await synthesize(item.spoken, item.voice.voiceId, item.voice.modelId, item.voice.outputFormat);
        const timing = wordTimings(alignment, item.spoken, item.ranges);
        fs.writeFileSync(path.join(OUT, `${item.id}.mp3`), mp3);
        fs.writeFileSync(path.join(OUT, `${item.id}.json`), JSON.stringify(timing));
        done++;
        console.log(`✓ ${done}/${todo.length} ${timing.d.toFixed(1)}s  [${item.voice.voiceName}] ${item.text.slice(0, 56)}…`);
      } catch (error) {
        failed++;
        console.log(`✗ ${item.text.slice(0, 64)}… ${error.message}`);
        if (/No ElevenLabs key/.test(error.message)) queue.length = 0;
      }
    }
  }));
  console.log(`voice: ${done} generated, ${failed} failed`);
}

// The manifest lists only clips that exist for the current voices, so the site
// falls back to browser speech for anything missing instead of requesting a 404.
const clips = {};
for (const item of plan) {
  const timingFile = path.join(OUT, `${item.id}.json`);
  if (fs.existsSync(timingFile) && fs.existsSync(path.join(OUT, `${item.id}.mp3`))) clips[item.id] = JSON.parse(fs.readFileSync(timingFile, 'utf8')).d;
}
fs.writeFileSync(MANIFEST, `${JSON.stringify({ voices: cast, clips }, null, 2)}\n`);
console.log(`voice: manifest lists ${Object.keys(clips).length}/${plan.length} clips`);
