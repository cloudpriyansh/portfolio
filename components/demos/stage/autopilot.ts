// Autopilot: drives a demo's real UI the way a person would. A visible cursor
// moves to each control, clicks it and types into it; captions explain each
// chapter. The app itself never knows it is being driven: clicks are DOM
// clicks and typing goes through React's own input events.
// Narrated scripts (built with `narrate`) also wait for each chapter's line to
// finish before the next chapter, ring what the line is about (`spot`), and can
// start from any chapter by fast-forwarding the ones before it.

import { unwatched } from '../../analytics/track';

export type Step =
  | { kind: 'say'; text: string; title?: string; tag?: string }
  | { kind: 'spot'; to: string[] | null }
  | { kind: 'tap'; to: string }
  | { kind: 'move'; to: string }
  | { kind: 'click'; to: string }
  | { kind: 'type'; to: string; text: string; submit?: boolean }
  | { kind: 'pick'; to: string; value: string }
  | { kind: 'wait'; ms: number }
  | { kind: 'until'; to: string; ms?: number };

export type Script = Step[];

/** Small builders so scripts read like stage directions. */
export const say = (text: string): Step => ({ kind: 'say', text });
export const move = (to: string): Step => ({ kind: 'move', to });
export const click = (to: string): Step => ({ kind: 'click', to });
export const type = (to: string, text: string, submit = false): Step => ({ kind: 'type', to, text, submit });
export const pick = (to: string, value: string): Step => ({ kind: 'pick', to, value });
export const wait = (ms: number): Step => ({ kind: 'wait', ms });
export const until = (to: string, ms = 8000): Step => ({ kind: 'until', to, ms });
/** A narrated chapter: the voice reads `text` while the steps after it run; `tag` names what runs underneath. */
export const narrate = ({ text, title, tag }: { text: string; title: string; tag: string }): Step => ({ kind: 'say', text, title, tag });
/** Rings what the voice is talking about: the first target on screen wins. A target is a `[data-spot]` name or a
 * selector such as `at('send')`. `spot()` clears it. */
export const spot = (...names: string[]): Step => ({ kind: 'spot', to: names.length ? names.map(name => name.startsWith('[') ? name : `[data-spot="${name}"]`) : null });
/** Clicks a control only if it is on screen now (desktop and phone layouts differ). */
export const tap = (to: string): Step => ({ kind: 'tap', to });
/** True while the autopilot fast-forwards to a chapter. Apps treat it like reduced motion, so their own timers finish at once. */
export const fastForward = { on: false };
// Only the run that switched fast-forward on may switch it off: an aborted run unwinds after its replacement has started.
let fastOwner: object | null = null;
function setFast(owner: object, on: boolean) {
  if (on) { fastOwner = owner; fastForward.on = true; }
  else if (fastOwner === owner) { fastOwner = null; fastForward.on = false; }
}
/** `[data-demo="name"]`: scripts address controls by a stable demo id. */
export const at = (name: string) => `[data-demo="${name}"]`;

export type Pointer = { x: number; y: number; down: boolean; visible: boolean; ms: number };

type Host = {
  root: () => HTMLElement | null;           // the app layer that is being driven
  frame: () => HTMLElement | null;          // the unscaled viewport the cursor lives in
  reduced: () => boolean;
  onPointer: (pointer: Pointer) => void;
  onClick: (x: number, y: number) => void;
  onCaption: (text: string, chapter: number) => void;
  onSpot?: (selectors: string[] | null) => void;
  /** Narrated stages: true while the current chapter's line is still being read. */
  speaking?: () => boolean;
};

export class Aborted extends Error {}

/** One run of a script. Pausing freezes time; aborting unwinds at the next tick. */
export class Pilot {
  private paused = false;
  private aborted = false;
  private pointer: Pointer = { x: 0, y: 0, down: false, visible: false, ms: 0 };
  constructor(private host: Host) {}

  pause() { this.paused = true; }
  resume() { this.paused = false; }
  abort() { this.aborted = true; }
  get isPaused() { return this.paused; }

  /** Sleeps for `ms` of playing time: paused time does not count. */
  private async sleep(ms: number) {
    let left = ms;
    while (left > 0) {
      if (this.aborted) throw new Aborted();
      const slice = Math.min(40, left);
      await new Promise(resolve => setTimeout(resolve, slice));
      if (!this.paused) left -= slice;
    }
    if (this.aborted) throw new Aborted();
  }

  private find(selector: string) {
    return this.host.root()?.querySelector<HTMLElement>(selector) ?? null;
  }

  private async waitFor(selector: string, ms: number) {
    for (let spent = 0; spent <= ms; spent += 60) {
      const element = this.find(selector);
      if (element && element.getClientRects().length) return element;
      await this.sleep(60);
    }
    throw new Error(`Autopilot: ${selector} never appeared`);
  }

  /** Scrolls only the app's own scroll areas, never the page. */
  private reveal(element: HTMLElement) {
    const root = this.host.root();
    let parent = element.parentElement;
    while (parent && root && parent !== root && root.contains(parent)) {
      const style = getComputedStyle(parent);
      if (/(auto|scroll)/.test(style.overflowY) && parent.scrollHeight > parent.clientHeight) {
        const box = parent.getBoundingClientRect(), rect = element.getBoundingClientRect();
        if (rect.top < box.top + 12 || rect.bottom > box.bottom - 12) {
          parent.scrollTo({ top: parent.scrollTop + rect.top - box.top - box.height / 3, behavior: this.host.reduced() ? 'auto' : 'smooth' });
        }
      }
      parent = parent.parentElement;
    }
  }

  private async moveTo(element: HTMLElement) {
    this.reveal(element);
    await this.sleep(this.host.reduced() ? 0 : 260);
    const frame = this.host.frame();
    if (!frame) return;
    const box = frame.getBoundingClientRect(), rect = element.getBoundingClientRect();
    // Aim at the lower-right part of the target so the arrow (which hangs down and right from its tip)
    // does not sit on the label it points at.
    const x = rect.left - box.left + Math.max(Math.min(rect.width * .8, rect.width - 8), rect.width / 2);
    const y = rect.top - box.top + Math.max(Math.min(rect.height * .8, rect.height - 4), rect.height / 2);
    const distance = Math.hypot(x - this.pointer.x, y - this.pointer.y);
    const ms = this.host.reduced() ? 0 : this.pointer.visible ? Math.min(900, 320 + distance * .7) : 0;
    this.pointer = { x, y, down: false, visible: true, ms };
    this.host.onPointer(this.pointer);
    await this.sleep(ms + 80);
  }

  private async press(element: HTMLElement) {
    this.pointer = { ...this.pointer, down: true, ms: 90 };
    this.host.onPointer(this.pointer);
    this.host.onClick(this.pointer.x, this.pointer.y);
    await this.sleep(110);
    // No focus(): the autopilot must never pull keyboard focus away from the reader.
    unwatched(() => element.click());
    this.pointer = { ...this.pointer, down: false };
    this.host.onPointer(this.pointer);
    await this.sleep(160);
  }

  /** Writes a field's value through React's own input event. */
  private write(element: HTMLElement, value: string) {
    const field = element as HTMLInputElement | HTMLTextAreaElement;
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value')?.set;
    setter?.call(field, value);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }

  private submit(element: HTMLElement) {
    const field = element as HTMLInputElement | HTMLTextAreaElement;
    unwatched(() => {
      if (field.form) field.form.requestSubmit();
      else field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
  }

  private async typeInto(element: HTMLElement, text: string, submit: boolean) {
    if (this.host.reduced()) this.write(element, text);
    else for (let i = 1; i <= text.length; i++) {
      this.write(element, text.slice(0, i));
      await this.sleep(text[i - 1] === ' ' ? 55 : 22 + ((i * 37) % 30));
    }
    if (submit) {
      await this.sleep(260);
      this.submit(element);
    }
  }

  private shown(selector: string) {
    const element = this.find(selector);
    return element && element.getClientRects().length ? element : null;
  }

  /** Lets React commit what the last action changed. Real time, so it also runs while fast-forwarding. */
  private async settle() {
    if (this.aborted) throw new Aborted();
    await new Promise(resolve => setTimeout(resolve, 20));
  }

  /** Narrated stages: holds the next chapter until the current line has been read, then leaves a short breath. */
  private async untilQuiet() {
    if (!this.host.speaking?.()) return;
    while (this.host.speaking()) await this.sleep(60);
    await this.sleep(this.host.reduced() ? 150 : 450);
  }

  /** Fast-forward: the same actions with no cursor, captions, voice or pauses. Waits still wait for the app. */
  private async skip(step: Step) {
    switch (step.kind) {
      case 'until': await this.waitFor(step.to, step.ms ?? 8000); break;
      case 'click': { const element = await this.waitFor(step.to, 8000); unwatched(() => element.click()); await this.settle(); break; }
      case 'tap': unwatched(() => this.shown(step.to)?.click()); await this.settle(); break;
      case 'type': {
        const element = await this.waitFor(step.to, 8000);
        this.write(element, step.text);
        await this.settle();
        if (step.submit) { this.submit(element); await this.settle(); }
        break;
      }
      case 'pick': {
        const element = await this.waitFor(step.to, 8000) as HTMLSelectElement;
        Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set?.call(element, step.value);
        unwatched(() => element.dispatchEvent(new Event('change', { bubbles: true })));
        await this.settle(); break;
      }
      default: break;
    }
  }

  /** Runs the script; `from` starts at that chapter, fast-forwarding the steps before it. */
  async run(script: Script, from = 0) {
    let chapter = 0, fast = from > 0;
    setFast(this, fast);
    try {
      for (const step of script) {
        if (this.aborted) throw new Aborted();
        if (fast) {
          if (step.kind === 'say' && chapter === from) { fast = false; setFast(this, false); }
          else { if (step.kind === 'say') chapter++; await this.skip(step); continue; }
        }
        switch (step.kind) {
          case 'say':
            await this.untilQuiet();
            // Never start a line while paused (off screen, or the pause button).
            await this.sleep(1);
            this.host.onSpot?.(null); // each chapter rings its own target
            this.host.onCaption(step.text, chapter++);
            await this.sleep(this.host.reduced() ? 300 : 650); break;
          case 'spot': this.host.onSpot?.(step.to); break;
          case 'wait': await this.sleep(step.ms); break;
          case 'until': await this.waitFor(step.to, step.ms ?? 8000); break;
          case 'move': await this.moveTo(await this.waitFor(step.to, 8000)); break;
          case 'click': { const element = await this.waitFor(step.to, 8000); await this.moveTo(element); await this.press(element); break; }
          case 'tap': { const element = this.shown(step.to); if (element) { await this.moveTo(element); await this.press(element); } break; }
          case 'type': { const element = await this.waitFor(step.to, 8000); await this.moveTo(element); await this.press(element); await this.typeInto(element, step.text, !!step.submit); break; }
          case 'pick': {
            const element = await this.waitFor(step.to, 8000) as HTMLSelectElement;
            await this.moveTo(element); await this.press(element);
            const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
            setter?.call(element, step.value); unwatched(() => element.dispatchEvent(new Event('change', { bubbles: true })));
            await this.sleep(200); break;
          }
        }
      }
      await this.untilQuiet();
    } finally {
      setFast(this, false);
    }
    this.pointer = { ...this.pointer, visible: false, ms: 300 };
    this.host.onPointer(this.pointer);
  }
}

export type Chapter = Extract<Step, { kind: 'say' }>;
/** Chapters are the `say` steps; the caption bar shows one segment per chapter. */
export const chapters = (script: Script) => script.filter((step): step is Chapter => step.kind === 'say');
