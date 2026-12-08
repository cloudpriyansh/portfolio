// Shared by the dev-only voice samples routes. Never imported by production routes.
import fs from 'node:fs';
import path from 'node:path';

export const SAMPLE_DIR = path.join(process.cwd(), 'tmp', 'voice-samples');
export const CONFIG_FILE = path.join(process.cwd(), 'lib', 'voice-config.json');

export type Sample = { provider?: string; voiceId: string; voiceName: string; description: string; modelId: string; modelName: string; multiplier?: number; file: string; ok: boolean; error?: string; duration?: number };
export type SampleSet = { text: string; characters?: string; samples: Sample[] };

export function readSamples(): SampleSet | null {
  const file = path.join(SAMPLE_DIR, 'samples.json');
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) as SampleSet : null;
}

export type Role = 'tour' | 'walkthrough';
export type VoiceChoice = { provider?: string; voiceId: string; modelId: string; voiceName: string; outputFormat: string };

/** Each role's voices as a list; several voices take turns step by step. */
export function readChoice(): Record<Role, VoiceChoice[]> {
  const config = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')) as Record<Role, VoiceChoice | VoiceChoice[]>;
  return { tour: [config.tour].flat(), walkthrough: [config.walkthrough].flat() };
}
