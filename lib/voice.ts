// Narration voice settings and content addressing, shared by the browser and
// the Node voice scripts. Pure functions only: no Node or DOM imports.
//
// A clip's id hashes the voice, model and spoken text, so a clip is reused
// until its words (or the voice) change, and only changed lines regenerate.
// Each role (home tour, project walkthroughs) lists one or more voices in
// lib/voice-config.json; consecutive steps take turns through that list.
// No JSON import here: Node scripts load this file with type stripping.

/** provider: "gemini" or "elevenlabs" (assumed when missing); only the voice scripts read it. */
export type VoiceConfig = { provider?: string; voiceId: string; voiceName: string; modelId: string; outputFormat: string };
/** Who reads a line: the home tour voice or the project walkthrough voice. */
export type Cast = 'tour' | 'walkthrough';
/** One voice, or several that take turns step by step. */
export type VoiceCast = Record<Cast, VoiceConfig | VoiceConfig[]>;

/** The voice that reads step `turn` (0-based) of the home tour or a walkthrough. */
export function voiceFor(cast: VoiceCast, role: Cast, turn: number): VoiceConfig {
  const voices = cast[role];
  if (!Array.isArray(voices)) return voices;
  return voices[((turn % voices.length) + voices.length) % voices.length];
}

/** Public folder of generated clips: /narration/<id>.mp3 and /narration/<id>.json */
export const CLIP_BASE = '/narration';

/**
 * Words the voice should say differently from how captions show them.
 * Each rule applies to a single caption word, so captions stay aligned
 * with the spoken words even when a replacement adds spaces.
 */
const PRONOUNCE: [RegExp, string][] = [
  [/^n8n(?=\W|$)/i, 'n-eight-n'],
  [/^uRecruits(?=\W|$)/, 'you-Recruits'],
  [/^Qdrant(?=\W|$)/, 'Quadrant'],
  [/^GoHighLevel(?=\W|$)/, 'Go High Level'],
  [/^FastAPI(?=\W|$)/, 'Fast A.P.I.'],
  [/^SQLite(?=\W|$)/, 'S.Q.Lite'],
  [/^PDF(s?)(?=\W|$)/, 'P.D.F.$1'],
  [/^MyChatPDF(?=\W|$)/, 'My Chat P.D.F.'],
  [/^NestJS(?=\W|$)/, 'Nest J.S.'],
  [/^Node\.js(?=\W|$)/, 'Node J.S.'],
  [/^Next\.js(?=\W|$)/, 'Next J.S.'],
  [/^LLM(?=\W|$)/, 'L.L.M.'],
  [/^CRM(?=\W|$)/, 'C.R.M.'],
  [/^SQL(?=\W|$)/, 'sequel'],
  [/^ClickHouse(?=\W|$)/, 'Click House'],
  [/^SketchAPaw(?=\W|$)/, 'Sketch-a-Paw'],
];

export type SpokenPlan = { spoken: string; ranges: [start: number, end: number][] };

/** Builds the text sent to TTS and, for each caption word, its character range in that text. */
export function spokenPlan(text: string): SpokenPlan {
  const words = captionWords(text);
  let spoken = '';
  const ranges: [number, number][] = [];
  for (const word of words) {
    let said = word;
    for (const [pattern, replacement] of PRONOUNCE) {
      if (pattern.test(said)) { said = said.replace(pattern, replacement); break; }
    }
    if (spoken) spoken += ' ';
    ranges.push([spoken.length, spoken.length + said.length]);
    spoken += said;
  }
  return { spoken, ranges };
}

export function captionWords(text: string) {
  return text.split(/\s+/).filter(Boolean);
}

// cyrb53: small, deterministic, identical in Node and the browser.
function cyrb53(input: string, seed = 0) {
  let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

export function clipId(text: string, voice: VoiceConfig) {
  return cyrb53(`${voice.voiceId}|${voice.modelId}|${voice.outputFormat}|${spokenPlan(text).spoken}`);
}

/** Word timing file: d = duration (s); w = [start, end] seconds per caption word. */
export type ClipTiming = { d: number; w: [number, number][] };
