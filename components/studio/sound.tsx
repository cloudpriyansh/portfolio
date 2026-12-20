'use client';
import { Volume2, VolumeX } from 'lucide-react';
import { useEffect, useState } from 'react';

let audio: AudioContext | undefined;
let output: GainNode | undefined;
let enabled = false,
  last = 0;
export function silence() {
  output?.disconnect();
  output = undefined;
}

export function cue(kind: 'tap' | 'paper' | 'wood' | 'done' | 'wind') {
  if (
    !enabled ||
    document.hidden ||
    document.documentElement.dataset.tour ||
    document.querySelector('[data-speaking="true"]') ||
    performance.now() - last < 85
  )
    return;
  try {
    const ctx = (audio ??= new AudioContext());
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    last = performance.now();
    silence();
    const master = (output = ctx.createGain());
    master.connect(ctx.destination);
    const t = ctx.currentTime;
    if (kind === 'paper' || kind === 'wind') {
      const wind = kind === 'wind',
        duration = wind ? 0.43 : 0.17;
      const buf = ctx.createBuffer(1, Math.round(duration * ctx.sampleRate), ctx.sampleRate);
      const samples = buf.getChannelData(0);
      for (let i = 0; i < samples.length; i++)
        samples[i] = (Math.random() - 0.5) * (wind ? 0.108 : 0.15) * Math.sin((Math.PI * i) / samples.length);
      const noise = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter();
      noise.buffer = buf;
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(wind ? 540 : 2300, t);
      if (wind) filter.frequency.exponentialRampToValueAtTime(1470, t + 0.19);
      filter.frequency.exponentialRampToValueAtTime(480, t + duration);
      noise.connect(filter).connect(master);
      noise.start();
      return;
    }
    (kind === 'done' ? [523, 784] : kind === 'wood' ? [290] : [880]).forEach((freq, i) => {
      const osc = ctx.createOscillator(),
        g = ctx.createGain(),
        start = t + i * 0.095,
        end = start + (kind === 'tap' ? 0.055 : kind === 'wood' ? 0.115 : 0.24);
      osc.frequency.setValueAtTime(freq, start);
      if (kind !== 'done') osc.frequency.exponentialRampToValueAtTime(freq * 0.46, end);
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(0.065, start + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, end);
      osc.connect(g).connect(master);
      osc.start(start);
      osc.stop(end);
    });
  } catch {
    silence();
  }
}
export function Sound() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    try {
      enabled = localStorage.getItem('portfolio-sound') === 'on';
      setOn(enabled);
    } catch {}
    const click = (e: MouseEvent) => {
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest('.motion-toggle, [data-tour-control]')) silence();
      else if (target?.closest('a[href^="/projects/"]')) cue('paper');
    };
    document.addEventListener('visibilitychange', silence);
    document.addEventListener('click', click, true);
    return () => {
      silence();
      document.removeEventListener('click', click, true);
      document.removeEventListener('visibilitychange', silence);
    };
  }, []);
  return (
    <button
      className="icon-button studio-sound"
      aria-pressed={on}
      aria-label="Sound effects"
      title={'Sound ' + (on ? 'on' : 'off')}
      onClick={() => {
        enabled = !on;
        setOn(enabled);
        try {
          localStorage.setItem('portfolio-sound', enabled ? 'on' : 'off');
        } catch {}
        if (enabled) cue('done');
        else silence();
      }}
    >
      {on ? <Volume2 size={16} /> : <VolumeX size={16} />}
      <span>Sound {on ? 'on' : 'off'}</span>
    </button>
  );
}
