import fs from 'node:fs';
import { CONFIG_FILE, readChoice, readSamples, type Role } from '../samples';

// Dev-only: records a sample's voice and model as the home tour or walkthrough voice.
export async function POST(request: Request) {
  if (process.env.NODE_ENV !== 'development') return new Response('Not found', { status: 404 });
  const host = request.headers.get('host') ?? '';
  const origin = request.headers.get('origin');
  if (origin && new URL(origin).host !== host) return new Response('Forbidden', { status: 403 });
  const body = await request.json().catch(() => ({})) as { file?: string; role?: Role };
  const sample = readSamples()?.samples.find(entry => entry.file === body.file && entry.ok);
  if (!sample || (body.role !== 'tour' && body.role !== 'walkthrough')) return Response.json({ error: 'Unknown sample or role' }, { status: 400 });
  const current = readChoice();
  const provider = sample.provider ?? 'elevenlabs';
  const sameProvider = (current[body.role].provider ?? 'elevenlabs') === provider;
  const outputFormat = sameProvider ? current[body.role].outputFormat : provider === 'gemini' ? 'mp3_24000_64' : 'mp3_44100_64';
  const config = { ...current, [body.role]: { provider, voiceId: sample.voiceId, voiceName: sample.voiceName, modelId: sample.modelId, outputFormat } };
  fs.writeFileSync(CONFIG_FILE, `${JSON.stringify(config, null, 2)}\n`);
  return Response.json(config);
}
