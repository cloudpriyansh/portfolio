// Autopilot: drives a demo's real UI the way a person would. A visible cursor
// moves to each control, clicks it and types into it; captions explain each
// chapter. The app itself never knows it is being driven: clicks are DOM
// clicks and typing goes through React's own input events.

export type Step =
  | { kind: 'say'; text: string }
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
    element.click();
    this.pointer = { ...this.pointer, down: false };
    this.host.onPointer(this.pointer);
    await this.sleep(160);
  }

  private async typeInto(element: HTMLElement, text: string, submit: boolean) {
    const field = element as HTMLInputElement | HTMLTextAreaElement;
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value')?.set;
    const write = (value: string) => { setter?.call(field, value); field.dispatchEvent(new Event('input', { bubbles: true })); };
    if (this.host.reduced()) write(text);
    else for (let i = 1; i <= text.length; i++) {
      write(text.slice(0, i));
      await this.sleep(text[i - 1] === ' ' ? 55 : 22 + ((i * 37) % 30));
    }
    if (submit) {
      await this.sleep(260);
      const form = field.form;
      if (form) form.requestSubmit();
      else field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    }
  }

  async run(script: Script) {
    let chapter = 0;
    for (const step of script) {
      if (this.aborted) throw new Aborted();
      switch (step.kind) {
        case 'say': this.host.onCaption(step.text, chapter++); await this.sleep(this.host.reduced() ? 300 : 650); break;
        case 'wait': await this.sleep(step.ms); break;
        case 'until': await this.waitFor(step.to, step.ms ?? 8000); break;
        case 'move': await this.moveTo(await this.waitFor(step.to, 8000)); break;
        case 'click': { const element = await this.waitFor(step.to, 8000); await this.moveTo(element); await this.press(element); break; }
        case 'type': { const element = await this.waitFor(step.to, 8000); await this.moveTo(element); await this.press(element); await this.typeInto(element, step.text, !!step.submit); break; }
        case 'pick': {
          const element = await this.waitFor(step.to, 8000) as HTMLSelectElement;
          await this.moveTo(element); await this.press(element);
          const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
          setter?.call(element, step.value); element.dispatchEvent(new Event('change', { bubbles: true }));
          await this.sleep(200); break;
        }
      }
    }
    this.pointer = { ...this.pointer, visible: false, ms: 300 };
    this.host.onPointer(this.pointer);
  }
}

/** Chapters are the `say` steps; the caption bar shows one segment per chapter. */
export const chapters = (script: Script) => script.filter((step): step is Extract<Step, { kind: 'say' }> => step.kind === 'say').map(step => step.text);
