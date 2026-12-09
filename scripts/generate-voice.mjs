/**
 * Pre-generates narration clips for every narrated line that has no clip yet.
 * Clips are content-addressed (voice + model + spoken text), so only new or
 * changed lines are generated.
 *
 *   npm run voice              # generate missing clips
 *   npm run voice -- --dry     # list what would be generated
 *   npm run voice -- --prune   # delete clips no longer used
 *   npm run voice -- --limit 3 # generate at most three clips
 *
 * Lines: the home tour and project walkthroughs (lib/narration.ts), then the
 * narrated live previews (lib/preview-narration.ts).
 * Voices: lib/voice-config.json lists the "tour" voices (home tour) and the
 * "walkthrough" voices (project walkthroughs). With several voices in a list,
 * consecutive steps take turns. Set them at /voice-samples/ in dev.
 * Each voice names its provider: "gemini" (Gemini TTS, needs GEMINI_API_KEY and
 * ffmpeg) or "elevenlabs" (needs ELEVENLABS_API_KEY, optional _2 and _3).
 * Keys live in the git-ignored .env.local and are only read by this script.
 * Lines are generated in site order (home tour first). A line without a clip
 * shows captions only on the site, so run this after editing narration.
 * Output: public/narration/<id>.mp3, <id>.json (word timings), lib/narration-manifest.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import { allNarration } from '../lib/narration.ts';
import { previewLines } from '../lib/preview-narration.ts';
import { captionWords, clipId, spokenPlan, voiceFor } from '../lib/voice.ts';
import { createSynth, loadKeys, models, quotas, wordTimings } from './lib/elevenlabs.mjs';
import { QuotaError, geminiClip, geminiKey } from './lib/gemini.mjs';

const args = process.argv.slice(2);
const flag = name => args.includes(name);
const limit = Number(args[args.indexOf('--limit') + 1]) || 0;
const OUT = path.join(process.cwd(), 'public', 'narration');
const MANIFEST = path.join(process.cwd(), 'lib', 'narration-manifest.json');
const cast = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'lib', 'voice-config.json'), 'utf8'));
const provider = voice => voice.provider ?? 'elevenlabs';

const seen = new Set();
const plan = [...allNarration(), ...previewLines()].map(({ text, cast: role, turn }) => { const voice = voiceFor(cast, role, turn); return { text, role, voice, id: clipId(text, voice), words: captionWords(text), ...spokenPlan(text) }; })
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
const needs = new Set(todo.map(item => provider(item.voice)));
for (const [role, voices] of Object.entries(cast)) console.log(`voice: ${role} → ${[voices].flat().map(voice => `${voice.voiceName} (${provider(voice)} ${voice.modelId}, ${voice.outputFormat})`).join(', then ')}`);
console.log(`voice: ${plan.length} lines, ${todo.length} to generate, ${todo.reduce((sum, item) => sum + item.spoken.length, 0)} spoken characters`);

if (flag('--dry')) {
  todo.forEach(item => console.log(` - ${item.id}  [${item.voice.voiceName}] ${item.text.slice(0, 72)}…`));
} else if (todo.length) {
  const gemini = needs.has('gemini') ? geminiKey() : null;
  if (needs.has('gemini') && !gemini) { console.error('GEMINI_API_KEY missing. Add it to .env.local.'); process.exit(1); }
  let eleven = null;
  if (needs.has('elevenlabs')) {
    const keys = loadKeys();
    if (!keys.length) { console.error('ELEVENLABS_API_KEY missing. Add it to .env.local.'); process.exit(1); }
    const rates = await models(keys[0].key).catch(() => []);
    const multiplier = modelId => rates.find(entry => entry.model_id === modelId)?.model_rates?.character_cost_multiplier ?? 1;
    const cost = Math.ceil(todo.filter(item => provider(item.voice) === 'elevenlabs').reduce((sum, item) => sum + item.spoken.length * multiplier(item.voice.modelId), 0));
    const remaining = (await quotas(keys)).reduce((sum, quota) => sum + quota.remaining, 0);
    console.log(`voice: ElevenLabs needs about ${cost} characters; ${remaining} left across ${keys.length} key(s)`);
    eleven = createSynth(keys);
  }
  const synthesize = async item => {
    if (provider(item.voice) === 'gemini') return geminiClip(gemini, item, item.voice);
    const { mp3, alignment } = await eleven(item.spoken, item.voice.voiceId, item.voice.modelId, item.voice.outputFormat);
    return { mp3, timing: wordTimings(alignment, item.spoken, item.ranges) };
  };
  const queue = [...todo];
  let done = 0, failed = 0;
  await Promise.all(Array.from({ length: 2 }, async () => {
    while (queue.length) {
      const item = queue.shift();
      try {
        const { mp3, timing } = await synthesize(item);
        fs.writeFileSync(path.join(OUT, `${item.id}.mp3`), mp3);
        fs.writeFileSync(path.join(OUT, `${item.id}.json`), JSON.stringify(timing));
        done++;
        console.log(`✓ ${done}/${todo.length} ${timing.d.toFixed(1)}s  [${item.voice.voiceName}] ${item.text.slice(0, 56)}…`);
      } catch (error) {
        failed++;
        console.log(`✗ ${item.text.slice(0, 64)}… ${error.message}`);
        if (error instanceof QuotaError || /No ElevenLabs key/.test(error.message)) queue.length = 0;
      }
    }
  }));
  console.log(`voice: ${done} generated, ${failed} failed`);
}

// The manifest lists only clips that exist for the current voices, so the site
// shows captions for anything missing instead of requesting a 404.
const clips = {};
for (const item of plan) {
  const timingFile = path.join(OUT, `${item.id}.json`);
  if (fs.existsSync(timingFile) && fs.existsSync(path.join(OUT, `${item.id}.mp3`))) clips[item.id] = JSON.parse(fs.readFileSync(timingFile, 'utf8')).d;
}
fs.writeFileSync(MANIFEST, `${JSON.stringify({ voices: cast, clips }, null, 2)}\n`);
console.log(`voice: manifest lists ${Object.keys(clips).length}/${plan.length} clips`);
