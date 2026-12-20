// This order describes visual matches. It doesn't imply that projects share any data.
export const sequence = [
  'urecruits',
  'growstack',
  'voice-agent',
  'mychatpdf',
  'zyberon',
  'sketchapaw',
  'hotel-social-n8n',
  'social-autonomous-n8n',
  'workforce-engine',
  'epulse-discovery',
  'wrap-quote-agent',
  'trading-engine',
];
export const colors: Record<string, [string, string]> = {
  growstack: ['#144539', '#dcff91'],
  'voice-agent': ['#23387a', '#8be6ff'],
  mychatpdf: ['#593d20', '#ffe598'],
  zyberon: ['#552e23', '#ffcb96'],
  sketchapaw: ['#571e3b', '#ffb9b3'],
  'hotel-social-n8n': ['#37325d', '#e2c6ff'],
  'social-autonomous-n8n': ['#153f4b', '#80faec'],
  urecruits: ['#24396a', '#a8e3ff'],
  'workforce-engine': ['#0e4742', '#affece'],
  'epulse-discovery': ['#522654', '#ffade2'],
  'wrap-quote-agent': ['#56402d', '#ffc374'],
  'trading-engine': ['#123d38', '#9cffcf'],
};
export const fit = (n: number) => Math.max(0, Math.min(1, n));
export const cuts = [0.095, 0.5, 0.98];
const action = 0.58,
  cut = 0.16;
export const span = (count: number) => count - cut;
export const clipPosition = (time: number, total: number) => Math.min(span(total), Math.max(0, time));
export function program<T extends { id: string }>(items: T[]) {
  const ids = new Set(sequence);
  const byId = new Map(items.map((item) => [item.id, item]));
  return [...sequence.flatMap((id) => byId.get(id) ?? []), ...items.filter((item) => !ids.has(item.id))];
}
// One unit per chapter. Leave some distance to examine the result before moving on.
export function readTime(position: number, total: number) {
  const n = Math.max(0, Math.min(total - 1, Math.floor(position)));
  const local = position - n;
  const transition = n === total - 1 ? 0 : fit((local - (1 - cut)) / cut);
  const progress = fit(local / action);
  return { n, progress, transition, index: n + Number(transition >= 0.5) };
}
export function toTime(index: number, progress: number) {
  return index + action * progress;
}
