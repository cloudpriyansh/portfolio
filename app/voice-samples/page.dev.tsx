import type { Metadata } from 'next';
import { allNarration } from '@/lib/narration';
import { spokenPlan } from '@/lib/voice';
import { readChoice, readSamples } from './samples';
import { VoicePicker } from './voice-picker';

export const metadata: Metadata = { title: 'Pick a narration voice (dev only) | Priyansh Dobariya', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default function VoiceSamplesPage() {
  const set = readSamples();
  const choice = readChoice();
  const lines = allNarration();
  const characters = (role: 'tour' | 'walkthrough') => lines.filter(line => line.cast === role).reduce((sum, { text }) => sum + spokenPlan(text).spoken.length, 0);
  const siteCharacters = { tour: characters('tour'), walkthrough: characters('walkthrough') };
  return <main id="main" style={{ maxWidth: 860, margin: '0 auto', padding: '56px 20px 80px', fontFamily: 'var(--sans)' }}>
    <p style={{ fontSize: 12, letterSpacing: 2, color: 'var(--muted)' }}>DEV ONLY · NOT PART OF THE PRODUCTION BUILD</p>
    <h1 style={{ font: '600 44px/1.1 var(--heading)', letterSpacing: -2, margin: '12px 0 16px' }}>Pick a narration voice</h1>
    {!set ? <p>No samples yet. Run <code>npm run voice:samples</code>, then reload.</p> : <>
      <p style={{ color: 'var(--muted)', lineHeight: 1.7 }}>Every sample reads the same real narration line, with no style instructions. The home tour voice reads {siteCharacters.tour.toLocaleString()} spoken characters and the walkthrough voice reads {siteCharacters.walkthrough.toLocaleString()}.{set.characters ? ` Characters left: ${set.characters}.` : ''}</p>
      <blockquote style={{ borderLeft: '3px solid var(--accent)', margin: '24px 0 32px', padding: '12px 18px', background: 'var(--card)', borderRadius: 8, lineHeight: 1.7 }}>{set.text}</blockquote>
      <VoicePicker samples={set.samples} siteCharacters={siteCharacters} chosen={{ tour: choice.tour.map(voice => `${voice.voiceId}|${voice.modelId}`), walkthrough: choice.walkthrough.map(voice => `${voice.voiceId}|${voice.modelId}`) }}/>
      <p style={{ color: 'var(--muted)', marginTop: 32, lineHeight: 1.7 }}>A button adds a voice to that role or removes it; a role with several voices has them take turns, one per step. After choosing, run <code>npm run voice -- --dry</code> to see what will be generated, then <code>npm run voice -- --prune</code> to generate every clip and remove the old ones.</p>
    </>}
  </main>;
}
