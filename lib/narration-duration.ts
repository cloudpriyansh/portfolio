// Server-side estimate of how long a narrated sequence runs, from the generated
// clip durations (or a reading pace for lines without a clip yet).
import manifest from './narration-manifest.json';
import { captionWords, clipId, type Cast, type VoiceCast } from './voice';

const WORDS_PER_SECOND = 2.7;
const GAP_SECONDS = .65;

export function narrationSeconds(lines: { text: string }[], cast: Cast) {
  const voices = manifest.voices as VoiceCast;
  const clips = manifest.clips as Record<string, number>;
  return lines.reduce((sum, { text }) => sum + (clips[clipId(text, voices[cast])] ?? captionWords(text).length / WORDS_PER_SECOND) + GAP_SECONDS, 0);
}

export function narrationMinutes(lines: { text: string }[], cast: Cast) {
  return Math.max(1, Math.round(narrationSeconds(lines, cast) / 60));
}
