/**
 * Renders one real narration line in several Gemini TTS voices so a voice can
 * be chosen by ear. Files go to the git-ignored tmp/voice-samples/ and are only
 * served by the dev-only page at http://localhost:3000/voice-samples/
 *
 *   npm run voice:samples            # render missing samples
 *   npm run voice:samples -- --force # render every sample again
 *
 * Only the narration text and the voice name are sent; no style instructions.
 * Needs GEMINI_API_KEY in .env.local and ffmpeg (on PATH, or FFMPEG=<path>).
 */
import fs from 'node:fs';
import path from 'node:path';
import { architectures } from '../lib/narration.ts';
import { captionWords, spokenPlan } from '../lib/voice.ts';
import { geminiClip, geminiKey } from './lib/gemini.mjs';

const OUT = path.join(process.cwd(), 'tmp', 'voice-samples');
const TEXT = architectures.growstack.steps[0].text;
const MODEL = { id: 'gemini-3.8-flash-tts', name: 'Gemini 3.8 Flash TTS' };
// Google describes each prebuilt voice with one word; that word is shown as is.
const SAMPLES = [
  ['Algieba', 'Smooth'], ['Achird', 'Friendly'], ['Charon', 'Informative'], ['Iapetus', 'Clear'],
  ['Sadaltager', 'Knowledgeable'], ['Kore', 'Firm'], ['Sulafat', 'Warm'], ['Despina', 'Smooth'],
].map(([voiceId, description]) => ({ provider: 'gemini', voiceId, voiceName: voiceId, description, modelId: MODEL.id, modelName: MODEL.name }));

const key = geminiKey();
if (!key) { console.error('GEMINI_API_KEY missing. Add it to .env.local.'); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });
const force = process.argv.includes('--force');
const line = { ...spokenPlan(TEXT), words: captionWords(TEXT) };

const results = [];
for (const sample of SAMPLES) {
  const file = `${sample.voiceId.toLowerCase()}-${sample.modelId}.mp3`;
  const entry = { ...sample, file };
  if (!force && fs.existsSync(path.join(OUT, file))) { results.push({ ...entry, ok: true }); console.log(`= ${sample.voiceName} (kept)`); continue; }
  try {
    const { mp3, timing } = await geminiClip(key, line, { ...sample, outputFormat: 'mp3_24000_64' });
    fs.writeFileSync(path.join(OUT, file), mp3);
    results.push({ ...entry, ok: true, duration: timing.d });
    console.log(`✓ ${sample.voiceName} ${timing.d.toFixed(1)}s`);
  } catch (error) {
    results.push({ ...entry, ok: false, error: error.message });
    console.log(`✗ ${sample.voiceName}: ${error.message}`);
  }
}
fs.writeFileSync(path.join(OUT, 'samples.json'), JSON.stringify({ text: TEXT, samples: results }, null, 2));
console.log(`samples: ${results.filter(result => result.ok).length}/${SAMPLES.length} → tmp/voice-samples/`);
console.log('Open http://localhost:3000/voice-samples/ while `npm run dev` is running.');
