'use client';

import { useState } from 'react';
import type { Role, Sample } from './samples';

const ROLES: { role: Role; label: string }[] = [{ role: 'tour', label: 'Home tour' }, { role: 'walkthrough', label: 'Walkthroughs' }];

export function VoicePicker({ samples, siteCharacters, chosen }: { samples: Sample[]; siteCharacters: Record<Role, number>; chosen: Record<Role, string[]> }) {
  const [current, setCurrent] = useState(chosen);
  const [status, setStatus] = useState('');
  async function choose(sample: Sample, role: Role, label: string) {
    setStatus(`Saving ${sample.voiceName} for ${label.toLowerCase()}…`);
    const response = await fetch('/voice-samples/choose/', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ file: sample.file, role }) });
    if (!response.ok) { setStatus('Could not save the choice.'); return; }
    const config = await response.json() as Record<Role, { voiceId: string; modelId: string; voiceName: string }[]>;
    setCurrent({ tour: config.tour.map(voice => `${voice.voiceId}|${voice.modelId}`), walkthrough: config.walkthrough.map(voice => `${voice.voiceId}|${voice.modelId}`) });
    setStatus(`Saved. ${label} voices, taking turns: ${config[role].map(voice => voice.voiceName).join(', ')}. lib/voice-config.json is updated.`);
  }
  return <>
    <ol style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 12 }}>
      {samples.map((sample, index) => {
        const key = `${sample.voiceId}|${sample.modelId}`;
        const roles = ROLES.filter(({ role }) => current[role].includes(key));
        const cost = sample.multiplier ? ` · whole site ≈ ${Math.ceil((siteCharacters.tour + siteCharacters.walkthrough) * sample.multiplier).toLocaleString()} characters (×${sample.multiplier})` : '';
        return <li key={sample.file} style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '10px 16px', alignItems: 'center', border: `1px solid ${roles.length ? 'var(--accent)' : 'var(--line)'}`, borderRadius: 14, padding: '14px 18px', background: 'var(--surface)' }}>
          <span style={{ fontFamily: 'monospace', color: 'var(--accent)' }}>{String(index + 1).padStart(2, '0')}</span>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <div><strong>{sample.voiceName}</strong> · {sample.modelName}{roles.length > 0 && <> · <em>{roles.map(({ label }) => label).join(' + ')}</em></>}<br/><small style={{ color: 'var(--muted)' }}>{sample.description}{cost}</small></div>
            {sample.ok ? <audio controls preload="none" src={`/voice-samples/audio/${sample.file}`} style={{ height: 36 }}/> : <small style={{ color: '#b3261e' }}>{sample.error}</small>}
            <div style={{ display: 'flex', gap: 8 }}>{ROLES.map(({ role, label }) => <button key={role} type="button" disabled={!sample.ok} aria-pressed={current[role].includes(key)} onClick={() => choose(sample, role, label)} className="button button-primary" style={{ minHeight: 40, padding: '8px 14px', gap: 8 }}>{current[role].includes(key) ? `${label} ✓` : label}</button>)}</div>
          </div>
        </li>;
      })}
    </ol>
    <p role="status" aria-live="polite" style={{ marginTop: 16 }}>{status}</p>
  </>;
}
