'use client';

// Plays one narration line at a time. Ported from the n8n explorer narrator:
//   1. a pre-generated ElevenLabs clip with exact word timings,
//   2. otherwise the browser's speech engine (word boundaries),
//   3. otherwise a silent timer (captions only).
// Exposes the current word so captions can light up word by word.
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { CLIP_BASE, captionWords, clipId, type Cast, type ClipTiming, type VoiceCast } from '@/lib/voice';
import manifest from '@/lib/narration-manifest.json';

/** A line to read and who reads it (the home tour voice or the walkthrough voice). */
export type Line = { text: string; cast: Cast };
export type NarratorMode = 'audio' | 'speech' | 'silent' | null;
export type NarratorState = { speaking: boolean; paused: boolean; word: number; progress: number; rate: number; muted: boolean; mode: NarratorMode };
type Listener = () => void;

const WORDS_PER_SEC = 2.7;
const clips = manifest.clips as Record<string, number>;
const voices = manifest.voices as VoiceCast;
const timingCache = new Map<string, Promise<ClipTiming | null>>();

function clipFor({ text, cast }: Line) {
  const id = clipId(text, voices[cast]);
  return id in clips ? id : null;
}

function timing(id: string) {
  let entry = timingCache.get(id);
  if (!entry) {
    entry = fetch(`${CLIP_BASE}/${id}.json`).then(response => response.ok ? response.json() as Promise<ClipTiming> : null).catch(() => null);
    timingCache.set(id, entry);
  }
  return entry;
}

/** Warm the next clip so steps flow without a gap. */
export function preloadLine(line: Line) {
  const id = clipFor(line);
  if (!id) return;
  void timing(id);
  const audio = new Audio();
  audio.preload = 'auto';
  audio.src = `${CLIP_BASE}/${id}.mp3`;
}

function pickVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices().filter(voice => /^en/i.test(voice.lang));
  for (const pattern of [/Natural|Neural|Online/i, /Google UK English Male/i, /Google US English/i, /Daniel|Samantha|Alex/i]) {
    const voice = voices.find(candidate => pattern.test(candidate.name));
    if (voice) return voice;
  }
  return voices[0] ?? null;
}

const INITIAL: NarratorState = { speaking: false, paused: false, word: -1, progress: 0, rate: 1, muted: false, mode: null };

class Narrator {
  state: NarratorState = INITIAL;
  private listeners = new Set<Listener>();
  private audio: HTMLAudioElement | null = null;
  private token = 0;
  private onEnd: (() => void) | null = null;
  private line: Line | null = null;
  private words: string[] = [];
  private timing: ClipTiming | null = null;
  private raf = 0;
  private restartOnResume = false;
  // speech
  private sentences: { text: string; offset: number }[] = [];
  private sentenceIndex = 0;
  // silent
  private timer: ReturnType<typeof setTimeout> | null = null;
  private silentStart = 0;
  private silentElapsed = 0;
  private silentTotal = 0;

  subscribe = (listener: Listener) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  getState = () => this.state;
  private set(patch: Partial<NarratorState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach(listener => listener());
  }

  setRate(rate: number) {
    this.set({ rate });
    if (this.audio) this.audio.playbackRate = rate;
  }

  setMuted(muted: boolean) {
    this.set({ muted });
    if (!this.line || !this.state.speaking) return;
    if (this.state.paused) { this.restartOnResume = true; return; }
    this.play(this.line, this.onEnd ?? undefined);
  }

  /** Start a line; `onEnd` fires once when it finishes naturally. */
  play(line: Line, onEnd?: () => void) {
    this.halt();
    this.restartOnResume = false;
    const token = ++this.token;
    this.line = line;
    this.words = captionWords(line.text);
    this.timing = null;
    this.onEnd = onEnd ?? null;
    const finish = () => {
      if (token !== this.token) return;
      cancelAnimationFrame(this.raf);
      this.set({ speaking: false, progress: 1, word: this.words.length, mode: null });
      const callback = this.onEnd;
      this.onEnd = null;
      callback?.();
    };
    this.set({ speaking: true, paused: false, progress: 0, word: -1 });
    if (this.state.muted) return this.playSilent(token, finish);
    const id = clipFor(line);
    if (id) return this.playAudio(id, token, finish);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) return this.playSpeech(token, finish);
    return this.playSilent(token, finish);
  }

  private playAudio(id: string, token: number, finish: () => void) {
    if (!this.audio) this.audio = new Audio();
    const audio = this.audio;
    audio.src = `${CLIP_BASE}/${id}.mp3`;
    audio.playbackRate = this.state.rate;
    audio.preservesPitch = true;
    void timing(id).then(result => { if (token === this.token) this.timing = result; });
    const fail = () => { if (token === this.token) this.playSpeech(token, finish); };
    audio.onended = finish;
    audio.onerror = fail;
    this.set({ mode: 'audio' });
    audio.play().then(() => this.tickAudio(token)).catch(fail);
  }

  private tickAudio(token: number) {
    const audio = this.audio;
    const step = () => {
      if (token !== this.token || !audio || this.state.paused) return;
      const time = audio.currentTime;
      let word = -1;
      if (this.timing) {
        for (let i = 0; i < this.timing.w.length; i++) if (this.timing.w[i][0] <= time + .04) word = i; else break;
      } else if (audio.duration) word = Math.floor((time / audio.duration) * this.words.length);
      const progress = audio.duration ? time / audio.duration : 0;
      if (word !== this.state.word || Math.abs(progress - this.state.progress) > .01) this.set({ word, progress });
      this.raf = requestAnimationFrame(step);
    };
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(step);
  }

  private playSpeech(token: number, finish: () => void) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return this.playSilent(token, finish);
    const text = this.line!.text;
    const parts = text.match(/[^.!?]+[.!?]+["')\]’]*|\S[^.!?]*$/g) ?? [text];
    let offset = 0;
    this.sentences = parts.map(part => {
      const trimmed = part.trim();
      const at = text.indexOf(trimmed, offset);
      offset = at + trimmed.length;
      return { text: trimmed, offset: at };
    });
    this.sentenceIndex = 0;
    this.set({ mode: 'speech' });
    this.speakSentence(token, finish);
  }

  private wordAt(charIndex: number) {
    return captionWords(this.line!.text.slice(0, charIndex + 1)).length - 1;
  }

  private speakSentence(token: number, finish: () => void) {
    if (token !== this.token) return;
    const index = this.sentenceIndex;
    if (index >= this.sentences.length) return finish();
    const sentence = this.sentences[index];
    const utterance = new SpeechSynthesisUtterance(sentence.text);
    const voice = pickVoice();
    if (voice) utterance.voice = voice;
    utterance.rate = this.state.rate;
    utterance.onboundary = event => {
      if (token !== this.token) return;
      const word = this.wordAt(sentence.offset + event.charIndex);
      this.set({ word, progress: Math.min(1, (word + 1) / this.words.length) });
    };
    utterance.onend = () => {
      if (token !== this.token || this.state.paused) return;
      this.sentenceIndex++;
      const next = this.sentences[this.sentenceIndex];
      const word = next ? this.wordAt(next.offset) - 1 : this.words.length;
      this.set({ word, progress: Math.min(1, (word + 1) / this.words.length) });
      this.speakSentence(token, finish);
    };
    utterance.onerror = event => {
      if (token !== this.token || this.state.paused) return;
      if (event.error === 'interrupted' || event.error === 'canceled') return;
      this.playSilent(token, finish);
    };
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }

  private playSilent(token: number, finish: () => void) {
    this.set({ mode: 'silent' });
    this.silentTotal = (this.words.length / WORDS_PER_SEC) * 1000;
    this.silentElapsed = 0;
    this.runSilent(token, finish);
  }

  private runSilent(token: number, finish: () => void) {
    this.silentStart = performance.now();
    this.timer = setTimeout(finish, (this.silentTotal - this.silentElapsed) / this.state.rate);
    const tick = () => {
      if (token !== this.token || this.state.paused) return;
      const elapsed = this.silentElapsed + (performance.now() - this.silentStart) * this.state.rate;
      const progress = Math.min(1, elapsed / this.silentTotal);
      const word = Math.min(this.words.length - 1, Math.floor(progress * this.words.length));
      if (word !== this.state.word) this.set({ word, progress });
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  pause() {
    if (!this.state.speaking || this.state.paused) return;
    this.set({ paused: true });
    cancelAnimationFrame(this.raf);
    if (this.state.mode === 'audio') this.audio?.pause();
    else if (this.state.mode === 'speech') window.speechSynthesis.cancel();
    else if (this.state.mode === 'silent') {
      if (this.timer) clearTimeout(this.timer);
      this.silentElapsed += (performance.now() - this.silentStart) * this.state.rate;
    }
  }

  resume() {
    if (!this.state.paused) return;
    if (this.restartOnResume && this.line) {
      this.restartOnResume = false;
      this.play(this.line, this.onEnd ?? undefined);
      return;
    }
    this.set({ paused: false });
    const token = this.token;
    const finish = () => {
      if (token !== this.token) return;
      cancelAnimationFrame(this.raf);
      this.set({ speaking: false, progress: 1, word: this.words.length, mode: null });
      const callback = this.onEnd;
      this.onEnd = null;
      callback?.();
    };
    if (this.state.mode === 'audio') this.audio?.play().then(() => this.tickAudio(token)).catch(() => this.playSpeech(token, finish));
    else if (this.state.mode === 'speech') this.speakSentence(token, finish);
    else if (this.state.mode === 'silent') this.runSilent(token, finish);
  }

  /** Stop without firing onEnd. */
  stop() {
    this.halt();
    this.token++;
    this.onEnd = null;
    this.line = null;
    this.set({ speaking: false, paused: false, progress: 0, word: -1, mode: null });
  }

  private halt() {
    cancelAnimationFrame(this.raf);
    if (this.audio) {
      this.audio.onended = null;
      this.audio.onerror = null;
      this.audio.pause();
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    if (this.timer) clearTimeout(this.timer);
  }
}

export function hasClip(line: Line) {
  return clipFor(line) !== null;
}

export function useNarrator() {
  const ref = useRef<Narrator | null>(null);
  if (!ref.current) ref.current = new Narrator();
  const narrator = ref.current;
  const state = useSyncExternalStore(narrator.subscribe, narrator.getState, () => INITIAL);
  useEffect(() => {
    // Chrome loads speech voices asynchronously; reading the list warms it up.
    if ('speechSynthesis' in window) window.speechSynthesis.getVoices();
    return () => narrator.stop();
  }, [narrator]);
  return { narrator, state };
}
