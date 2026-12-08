// ElevenLabs text-to-speech for the local voice scripts only. The site, the
// browser bundle and the contact Worker never call ElevenLabs; keys stay in
// the git-ignored .env.local and are read here, on this machine.
import fs from 'node:fs';
import path from 'node:path';

const API = 'https://api.elevenlabs.io';
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

export function loadKeys() {
  for (const file of ['.env.local', '.env']) {
    const full = path.join(process.cwd(), file);
    if (!fs.existsSync(full)) continue;
    for (const line of fs.readFileSync(full, 'utf8').split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (match && !process.env[match[1]]) process.env[match[1]] = match[2].replace(/^["']|["']$/g, '');
    }
  }
  return ['ELEVENLABS_API_KEY', 'ELEVENLABS_API_KEY_2', 'ELEVENLABS_API_KEY_3']
    .map(name => ({ name, key: process.env[name] })).filter(entry => entry.key);
}

/** Remaining characters per key (free and paid tiers report the same fields). */
export async function quotas(keys) {
  return Promise.all(keys.map(async ({ name, key }) => {
    const response = await fetch(`${API}/v1/user/subscription`, { headers: { 'xi-api-key': key } });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) return { name, remaining: 0, error: body?.detail?.message || response.status };
    return { name, tier: body.tier, remaining: Math.max(0, body.character_limit - body.character_count), limit: body.character_limit };
  }));
}

export async function models(key) {
  const response = await fetch(`${API}/v1/models`, { headers: { 'xi-api-key': key } });
  if (!response.ok) throw new Error(`models: ${response.status}`);
  return response.json();
}

class QuotaError extends Error {}

/**
 * Sends only the narration text (and the model id). Returns MP3 bytes and the
 * character alignment of exactly the text that was sent.
 */
async function requestOnce(key, text, voiceId, modelId, outputFormat) {
  for (let attempt = 1; attempt <= 5; attempt++) {
    const response = await fetch(`${API}/v1/text-to-speech/${voiceId}/with-timestamps?output_format=${outputFormat}`, {
      method: 'POST',
      headers: { 'xi-api-key': key, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ text, model_id: modelId }),
    });
    const body = await response.json().catch(() => ({}));
    if (response.ok) return body;
    const status = body?.detail?.status || body?.detail?.code || '';
    const message = body?.detail?.message || JSON.stringify(body).slice(0, 200);
    if (/quota|credits|limit_exceeded/i.test(status + message) && response.status !== 429) throw new QuotaError(message);
    if (/missing_permissions|invalid_api_key|unauthorized/i.test(status) || response.status === 401) throw new QuotaError(`${status || response.status}: ${message}`);
    if ((response.status === 429 || response.status >= 500) && attempt < 5) { await sleep(1500 * 2 ** attempt); continue; }
    throw new Error(`${response.status} ${status} ${message}`);
  }
  throw new Error('request failed');
}

export function createSynth(keys) {
  let current = 0;
  return async function synthesize(text, voiceId, modelId, outputFormat) {
    while (current < keys.length) {
      // Parallel workers share `current`: advance only past the key this call tried.
      const used = current;
      try {
        const body = await requestOnce(keys[used].key, text, voiceId, modelId, outputFormat);
        return { mp3: Buffer.from(body.audio_base64, 'base64'), alignment: body.alignment ?? body.normalized_alignment, key: keys[used].name };
      } catch (error) {
        if (!(error instanceof QuotaError)) throw error;
        if (current === used) {
          console.log(`  ${keys[used].name} cannot synthesize (${error.message}). Trying the next key.`);
          current = used + 1;
        }
      }
    }
    throw new Error('No ElevenLabs key can synthesize: out of characters or missing the text_to_speech permission.');
  };
}

/** Per-caption-word [start, end] seconds from character alignment and the word ranges. */
export function wordTimings(alignment, spoken, ranges) {
  const starts = alignment?.character_start_times_seconds ?? [];
  const ends = alignment?.character_end_times_seconds ?? [];
  const chars = alignment?.characters ?? [];
  const duration = ends.length ? ends[ends.length - 1] : 0;
  const round = value => Math.round(value * 1000) / 1000;
  if (chars.length === spoken.length) {
    return { d: round(duration), w: ranges.map(([start, end]) => [round(starts[start] ?? 0), round(ends[Math.max(start, end - 1)] ?? duration)]) };
  }
  // Alignment length differs (the service normalized the text): scale by position.
  const scale = chars.length / Math.max(1, spoken.length);
  return { d: round(duration), w: ranges.map(([start, end]) => {
    const a = Math.min(chars.length - 1, Math.floor(start * scale));
    const b = Math.min(chars.length - 1, Math.max(a, Math.floor((end - 1) * scale)));
    return [round(starts[a] ?? 0), round(ends[b] ?? duration)];
  }) };
}
