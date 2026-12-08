// Gemini text-to-speech for the local voice scripts only. The site, the
// browser bundle and the contact Worker never call Gemini; the key stays in
// the git-ignored .env.local (or the shell) and is read here, on this machine.
//
// Gemini returns 16-bit mono PCM without word timestamps, so this module
// trims and levels the audio, finds the pauses in it, and places each caption
// word between those pauses in proportion to its spoken length. MP3 encoding
// uses ffmpeg (on PATH, or set FFMPEG to its full path).
import { spawnSync } from 'node:child_process';
import { loadEnv } from './env.mjs';

const API = 'https://generativelanguage.googleapis.com/v1beta';
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const FRAME_SECONDS = .01;

export class QuotaError extends Error {}

export function geminiKey() {
  loadEnv();
  return process.env.GEMINI_API_KEY || null;
}

/** Sends only the narration text and the voice name. Returns PCM samples and their rate. */
async function requestOnce(key, text, voiceName, modelId) {
  for (let attempt = 1; attempt <= 6; attempt++) {
    const response = await fetch(`${API}/models/${modelId}:generateContent`, {
      method: 'POST',
      headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text }] }],
        generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } } },
      }),
    });
    const body = await response.json().catch(() => ({}));
    const audio = body.candidates?.[0]?.content?.parts?.find(part => part.inlineData)?.inlineData;
    if (response.ok && audio?.data) return decode(Buffer.from(audio.data, 'base64'), audio.mimeType ?? '');
    const message = body.error?.message?.slice(0, 240) || `no audio (${body.candidates?.[0]?.finishReason ?? 'empty response'})`;
    if (response.status === 401 || response.status === 403) throw new QuotaError(`${response.status} ${message}`);
    if (response.status === 429 && /PerDay|per day|daily/i.test(JSON.stringify(body))) throw new QuotaError(`daily quota reached: ${message}`);
    if (response.status === 400 || attempt === 6) throw new Error(`${response.status} ${message}`);
    const delay = body.error?.details?.find(detail => detail.retryDelay)?.retryDelay;
    await sleep(delay ? parseFloat(delay) * 1000 + 500 : 1500 * 2 ** attempt);
  }
  throw new Error('request failed');
}

/** WAV (RIFF) or raw audio/L16 bytes → Int16 samples, mono. */
function decode(bytes, mimeType) {
  if (bytes.subarray(0, 4).toString() === 'RIFF') {
    let rate = 24000, channels = 1, bits = 16, offset = 12;
    while (offset + 8 <= bytes.length) {
      const id = bytes.subarray(offset, offset + 4).toString();
      const size = bytes.readUInt32LE(offset + 4);
      if (id === 'fmt ') { channels = bytes.readUInt16LE(offset + 10); rate = bytes.readUInt32LE(offset + 12); bits = bytes.readUInt16LE(offset + 22); }
      if (id === 'data') {
        if (bits !== 16) throw new Error(`unsupported WAV: ${bits}-bit`);
        const end = Math.min(bytes.length, offset + 8 + size);
        return { samples: mono(pcm16(bytes.subarray(offset + 8, end)), channels), rate };
      }
      offset += 8 + size + (size % 2);
    }
    throw new Error('WAV without a data chunk');
  }
  const rate = Number(/rate=(\d+)/.exec(mimeType)?.[1] ?? 24000);
  return { samples: pcm16(bytes), rate };
}

function pcm16(bytes) {
  const samples = new Int16Array(Math.floor(bytes.length / 2));
  for (let i = 0; i < samples.length; i++) samples[i] = bytes.readInt16LE(i * 2);
  return samples;
}

function mono(samples, channels) {
  if (channels === 1) return samples;
  const out = new Int16Array(Math.floor(samples.length / channels));
  for (let i = 0; i < out.length; i++) {
    let sum = 0;
    for (let c = 0; c < channels; c++) sum += samples[i * channels + c];
    out[i] = Math.round(sum / channels);
  }
  return out;
}

/** 10 ms frames marked voiced or silent, relative to the loudest frame. */
function voicedFrames(samples, rate) {
  const size = Math.round(rate * FRAME_SECONDS);
  const levels = [];
  for (let start = 0; start + size <= samples.length; start += size) {
    let sum = 0;
    for (let i = start; i < start + size; i++) sum += samples[i] * samples[i];
    levels.push(Math.sqrt(sum / size));
  }
  const loudest = Math.max(1, ...levels);
  return levels.map(level => level > loudest * .016 && level > 60);
}

/**
 * Trims leading and trailing silence, levels loudness so every clip sits at
 * the same volume, and lists the pauses (in seconds) inside the speech.
 */
function shape(samples, rate) {
  const voiced = voicedFrames(samples, rate);
  const first = voiced.indexOf(true), last = voiced.lastIndexOf(true);
  if (first < 0) throw new Error('silent audio');
  const frame = Math.round(rate * FRAME_SECONDS);
  const from = Math.max(0, (first - 6) * frame), to = Math.min(samples.length, (last + 19) * frame);
  const clip = samples.slice(from, to);

  let sum = 0, count = 0, peak = 1;
  for (let f = first; f <= last; f++) {
    if (!voiced[f]) continue;
    for (let i = f * frame; i < (f + 1) * frame; i++) { sum += samples[i] * samples[i]; count++; peak = Math.max(peak, Math.abs(samples[i])); }
  }
  const rms = Math.sqrt(sum / Math.max(1, count));
  const gain = Math.min(3670 / rms, (.93 * 32767) / peak);
  for (let i = 0; i < clip.length; i++) clip[i] = Math.max(-32768, Math.min(32767, Math.round(clip[i] * gain)));

  const shift = from / rate;
  const pauses = [];
  for (let f = first, run = -1; f <= last + 1; f++) {
    if (f <= last && !voiced[f]) { if (run < 0) run = f; continue; }
    if (run >= 0 && f - run >= 12) pauses.push([run * FRAME_SECONDS - shift, f * FRAME_SECONDS - shift]);
    run = -1;
  }
  return { clip, duration: clip.length / rate, speech: [first * FRAME_SECONDS - shift, (last + 1) * FRAME_SECONDS - shift], pauses };
}

/** How long a word takes to say, in rough character units (spelled letters take longer). */
function weight(said) {
  const spelled = (said.match(/\b[A-Za-z]\./g) ?? []).length;
  const letters = (said.match(/[\p{L}\p{N}]/gu) ?? []).length;
  return letters + spelled * 1.6 + 1;
}

/** Cost of splitting after a caption word: free after a sentence, cheap after a comma. */
function splitPenalty(word) {
  if (/[.!?…]["')\]’”]*$/.test(word)) return 0;
  if (/[,;:—–]["')\]’”]*$/.test(word)) return .6;
  return 5;
}

/**
 * Per-caption-word [start, end] seconds. Speech runs between pauses are matched
 * to groups of words (preferring splits at punctuation), then each word gets a
 * share of its run in proportion to its weight.
 */
export function placeWords(shaped, words, spoken, ranges) {
  const round = value => Math.round(value * 1000) / 1000;
  const weights = ranges.map(([a, b]) => weight(spoken.slice(a, b)));
  let pauses = shaped.pauses;
  if (pauses.length > words.length - 1) pauses = [...pauses].sort((a, b) => (b[1] - b[0]) - (a[1] - a[0])).slice(0, words.length - 1).sort((a, b) => a[0] - b[0]);
  const runs = [];
  let start = shaped.speech[0];
  for (const [a, b] of pauses) { runs.push([start, a]); start = b; }
  runs.push([start, shaped.speech[1]]);

  const total = weights.reduce((sum, value) => sum + value, 0);
  const speaking = runs.reduce((sum, [a, b]) => sum + (b - a), 0);
  const pace = total / Math.max(.001, speaking);
  const prefix = [0];
  weights.forEach(value => prefix.push(prefix.at(-1) + value));
  const N = words.length, S = runs.length;
  const cost = Array.from({ length: S + 1 }, () => new Array(N + 1).fill(Infinity));
  const from = Array.from({ length: S + 1 }, () => new Array(N + 1).fill(-1));
  cost[0][0] = 0;
  for (let s = 1; s <= S; s++) {
    const expected = (runs[s - 1][1] - runs[s - 1][0]) * pace;
    for (let j = s; j <= N - (S - s); j++) {
      const penalty = j < N ? splitPenalty(words[j - 1]) : 0;
      for (let i = s - 1; i < j; i++) {
        if (cost[s - 1][i] === Infinity) continue;
        const actual = prefix[j] - prefix[i];
        const value = cost[s - 1][i] + (actual - expected) ** 2 / (expected + 4) + penalty;
        if (value < cost[s][j]) { cost[s][j] = value; from[s][j] = i; }
      }
    }
  }
  const bounds = [N];
  for (let s = S, j = N; s > 0; s--) { j = from[s][j]; bounds.unshift(j); }

  const timings = [];
  for (let s = 0; s < S; s++) {
    const [a, b] = runs[s], i0 = bounds[s], i1 = bounds[s + 1];
    const span = prefix[i1] - prefix[i0];
    for (let i = i0; i < i1; i++) {
      const begin = a + ((prefix[i] - prefix[i0]) / span) * (b - a);
      const end = a + ((prefix[i + 1] - prefix[i0]) / span) * (b - a);
      timings.push([round(begin), round(end)]);
    }
  }
  return { d: round(shaped.duration), w: timings };
}

function encodeMp3(clip, rate, outputFormat) {
  const [, outRate, kbps] = /^mp3_(\d+)_(\d+)$/.exec(outputFormat) ?? [null, String(rate), '64'];
  const input = Buffer.alloc(clip.length * 2);
  clip.forEach((value, i) => input.writeInt16LE(value, i * 2));
  const result = spawnSync(process.env.FFMPEG || 'ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-f', 's16le', '-ar', String(rate), '-ac', '1', '-i', 'pipe:0',
    '-ar', outRate, '-codec:a', 'libmp3lame', '-b:a', `${kbps}k`, '-f', 'mp3', 'pipe:1',
  ], { input, maxBuffer: 64 * 1024 * 1024 });
  if (result.error) throw new Error(`ffmpeg not found (${result.error.code}); install it or set FFMPEG to its full path`);
  if (result.status !== 0) throw new Error(`ffmpeg: ${result.stderr.toString().trim().slice(0, 200)}`);
  return result.stdout;
}

/**
 * One finished clip: MP3 bytes and caption timings. Re-asks when the audio is
 * implausibly fast or slow for the text, which catches clipped or rambling takes.
 */
export async function geminiClip(key, { spoken, ranges, words }, voice) {
  let lastPace = 0;
  for (let take = 1; take <= 3; take++) {
    const { samples, rate } = await requestOnce(key, spoken, voice.voiceId, voice.modelId);
    const shaped = shape(samples, rate);
    lastPace = spoken.length / Math.max(.001, shaped.speech[1] - shaped.speech[0]);
    if (lastPace < 8 || lastPace > 24) continue;
    return { mp3: encodeMp3(shaped.clip, rate, voice.outputFormat), timing: placeWords(shaped, words, spoken, ranges) };
  }
  throw new Error(`three takes at an implausible pace (${lastPace.toFixed(1)} characters a second)`);
}
