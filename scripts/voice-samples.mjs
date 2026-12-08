/**
 * Renders one real narration line in several ElevenLabs voices and models so a
 * voice can be chosen by ear. Files go to the git-ignored tmp/voice-samples/
 * and are only served by the dev-only page at http://localhost:3000/voice-samples/
 *
 *   npm run voice:samples            # render missing samples
 *   npm run voice:samples -- --force # render every sample again
 *
 * Only the narration text and the model id are sent; no style instructions.
 */
import fs from 'node:fs';
import path from 'node:path';
import { architectures } from '../lib/narration.ts';
import { spokenPlan } from '../lib/voice.ts';
import { createSynth, loadKeys, models, quotas, wordTimings } from './lib/elevenlabs.mjs';

const OUT = path.join(process.cwd(), 'tmp', 'voice-samples');
const TEXT = architectures.growstack.steps[0].text;
const SAMPLES = [
  { voiceId: 'JBFqnCBsd6RMkjVDRZzb', voiceName: 'George', description: 'Male · British · warm storyteller', modelId: 'eleven_v4' },
  { voiceId: 'nPczCjzI2devNBz1zQrb', voiceName: 'Brian', description: 'Male · American · deep, resonant', modelId: 'eleven_v4' },
  { voiceId: 'cjVigY5qzO86Huf0OWal', voiceName: 'Eric', description: 'Male · American · smooth, trustworthy', modelId: 'eleven_v4' },
  { voiceId: 'Xb7hH8MSUJpSbSDYk0k2', voiceName: 'Alice', description: 'Female · British · clear educator', modelId: 'eleven_v4' },
  { voiceId: 'onwK4e9ZLuTAKqWW03F9', voiceName: 'Daniel', description: 'Male · British · steady broadcaster', modelId: 'eleven_v4_turbo' },
  { voiceId: 'XrExE9yKIg1WjnnlVkGX', voiceName: 'Matilda', description: 'Female · American · knowledgeable', modelId: 'eleven_v4_turbo' },
  { voiceId: 'iP95p4xoKVk53GoZ742B', voiceName: 'Chris', description: 'Male · American · down-to-earth', modelId: 'eleven_v3' },
  { voiceId: 'EXAVITQu4vr4xnSDxMaL', voiceName: 'Sarah', description: 'Female · American · reassuring, confident', modelId: 'eleven_multilingual_v2' },
];

const keys = loadKeys();
if (!keys.length) { console.error('ELEVENLABS_API_KEY missing. Add it to .env.local.'); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });
const force = process.argv.includes('--force');
const catalog = await models(keys[0].key);
const top = catalog.filter(model => model.can_do_text_to_speech).map(model => `${model.model_id} (×${model.model_rates?.character_cost_multiplier ?? 1})`);
console.log(`models: ${top.join(', ')}`);

const { spoken, ranges } = spokenPlan(TEXT);
const synthesize = createSynth(keys);
const results = [];
for (const sample of SAMPLES) {
  const file = `${sample.voiceName.toLowerCase()}-${sample.modelId}.mp3`;
  const model = catalog.find(entry => entry.model_id === sample.modelId);
  const entry = { ...sample, file, modelName: model?.name ?? sample.modelId, multiplier: model?.model_rates?.character_cost_multiplier ?? 1 };
  if (!force && fs.existsSync(path.join(OUT, file))) { results.push({ ...entry, ok: true }); console.log(`= ${sample.voiceName} · ${sample.modelId} (kept)`); continue; }
  try {
    const { mp3, alignment } = await synthesize(spoken, sample.voiceId, sample.modelId, 'mp3_44100_64');
    fs.writeFileSync(path.join(OUT, file), mp3);
    results.push({ ...entry, ok: true, duration: wordTimings(alignment, spoken, ranges).d });
    console.log(`✓ ${sample.voiceName} · ${sample.modelId}`);
  } catch (error) {
    results.push({ ...entry, ok: false, error: error.message });
    console.log(`✗ ${sample.voiceName} · ${sample.modelId}: ${error.message}`);
  }
}
const characters = (await quotas(keys)).map(quota => `${quota.name}: ${quota.remaining}`).join(', ');
fs.writeFileSync(path.join(OUT, 'samples.json'), JSON.stringify({ text: TEXT, characters, siteCharacters: null, samples: results }, null, 2));
console.log(`samples: ${results.filter(result => result.ok).length}/${SAMPLES.length} → tmp/voice-samples/ · characters left ${characters}`);
console.log('Open http://localhost:3000/voice-samples/ while `npm run dev` is running.');
