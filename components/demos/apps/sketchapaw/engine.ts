// Sample data and rules for the SketchAPaw build flow preview.
// Styled portraits are pre-rendered sample images, not live generations.
// Prices are invented sample prices; the real store reads them from Shopify.

export const IMG = '/demos/sketchapaw';

export type StepId = 'photo' | 'style' | 'personalize' | 'preview' | 'format' | 'review';
export const STEPS: { id: Exclude<StepId, 'review'>; label: string }[] = [
  { id: 'photo', label: 'Photo' },
  { id: 'style', label: 'Style & scene' },
  { id: 'personalize', label: 'Personalize' },
  { id: 'preview', label: 'Preview' },
  { id: 'format', label: 'Format' },
];

export type PetType = 'dog' | 'cat' | 'horse' | 'other';
export const PET_TYPES: { id: PetType; label: string }[] = [
  { id: 'dog', label: 'Dog' }, { id: 'cat', label: 'Cat' }, { id: 'horse', label: 'Horse' }, { id: 'other', label: 'Other' },
];

export type SampleId = 'puppy' | 'snapshot';
export type SamplePhoto = { id: SampleId; label: string; file: string; type: 'JPEG' | 'PNG'; bytes: number; width: number; height: number; species: PetType; image: string };
export const SAMPLES: SamplePhoto[] = [
  { id: 'puppy', label: 'Golden puppy', file: 'puppy-on-white.jpg', type: 'JPEG', bytes: 1_840_000, width: 1200, height: 1600, species: 'dog', image: `${IMG}/puppy-photo.webp` },
  { id: 'snapshot', label: 'Tiny snapshot', file: 'old-phone-pic.png', type: 'PNG', bytes: 96_000, width: 180, height: 240, species: 'dog', image: `${IMG}/puppy-photo.webp` },
];

export type Check = { label: string; detail: string; ok: boolean };

/** The same checks the real preview route runs before a generation job starts. */
export function checkPhoto(photo: SamplePhoto, petType: PetType): Check[] {
  const mb = photo.bytes / 1_000_000;
  const megapixels = photo.width * photo.height / 1_000_000;
  const short = Math.min(photo.width, photo.height);
  const petLabel = PET_TYPES.find(p => p.id === petType)?.label ?? 'Pet';
  return [
    { label: 'JPEG or PNG', detail: photo.type, ok: true },
    { label: 'Under 10 MB', detail: mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.round(photo.bytes / 1000)} KB`, ok: mb <= 10 },
    { label: 'At least 256 px on each side', detail: `${photo.width} × ${photo.height}`, ok: short >= 256 && megapixels <= 25 },
    { label: `Pet matches: ${petLabel}`, detail: petType === 'other' || petType === photo.species ? 'Looks like a dog' : `Looks like a dog, not a ${petLabel.toLowerCase()}`, ok: petType === 'other' || petType === photo.species },
  ];
}

export type StyleId = 'black-white' | 'watercolor' | 'palette-knife' | 'illustration' | 'abstract' | 'pop-art' | 'brushwork' | 'cozy-anime';
export type Style = { id: StyleId; name: string; card: string; art: string; cutout: boolean };
export const STYLES: Style[] = [
  { id: 'black-white', name: 'Black & White', card: 'style-black-white-sketch', art: 'puppy-black-white', cutout: true },
  { id: 'watercolor', name: 'Watercolor', card: 'style-watercolor', art: 'puppy-watercolor', cutout: true },
  { id: 'palette-knife', name: 'Palette Knife', card: 'style-palette-knife', art: 'puppy-palette-knife', cutout: false },
  { id: 'illustration', name: 'Illustration', card: 'style-illustration', art: 'puppy-illustration', cutout: true },
  { id: 'abstract', name: 'Abstract', card: 'style-abstract', art: 'puppy-abstract', cutout: false },
  { id: 'pop-art', name: 'Pop Art', card: 'style-pop-art', art: 'puppy-pop-art', cutout: false },
  { id: 'brushwork', name: 'Brushwork', card: 'style-brushwork', art: 'puppy-brushwork', cutout: false },
  { id: 'cozy-anime', name: 'Cozy Anime', card: 'style-cozy-anime', art: 'puppy-cozy-anime', cutout: true },
];
export const styleOf = (id: StyleId | null) => STYLES.find(s => s.id === id) ?? null;

export type BackgroundId = 'classic-white' | 'watercolor-splash' | 'memorial' | 'floral-garden' | 'beach-coastal' | 'holiday-seasonal' | 'green-meadow' | 'black';
/** ink: name colour that reads on the scene at the [top, bottom] of the portrait. */
export type Background = { id: BackgroundId; name: string; image?: string; color?: string; premium: boolean; ink: ['dark' | 'light', 'dark' | 'light'] };
export const BACKGROUNDS: Background[] = [
  { id: 'classic-white', name: 'Classic White', color: '#ffffff', premium: false, ink: ['dark', 'dark'] },
  { id: 'watercolor-splash', name: 'Watercolor Splash', image: 'bg-watercolor-splash', premium: true, ink: ['dark', 'light'] },
  { id: 'memorial', name: 'Memorial', image: 'bg-memorial', premium: true, ink: ['light', 'light'] },
  { id: 'floral-garden', name: 'Floral & Garden', image: 'bg-floral-garden', premium: false, ink: ['light', 'light'] },
  { id: 'beach-coastal', name: 'Beach & Coastal', image: 'bg-beach-coastal', premium: false, ink: ['dark', 'light'] },
  { id: 'holiday-seasonal', name: 'Holiday Seasonal', image: 'bg-holiday-seasonal', premium: true, ink: ['light', 'dark'] },
  { id: 'green-meadow', name: 'Green Meadow', image: 'bg-green-meadow', premium: false, ink: ['dark', 'light'] },
  { id: 'black', name: 'Black', color: '#0d0b0f', premium: false, ink: ['light', 'light'] },
];
export const backgroundOf = (id: BackgroundId) => BACKGROUNDS.find(b => b.id === id) ?? BACKGROUNDS[0];
export const PREMIUM_PRICE = 15;

export type Placement = 'none' | 'top' | 'bottom';
export const PLACEMENTS: { id: Placement; label: string }[] = [{ id: 'none', label: 'No name' }, { id: 'top', label: 'Top' }, { id: 'bottom', label: 'Bottom' }];
export type FontId = 'elegant' | 'script' | 'brush' | 'modern';
export const FONTS: { id: FontId; label: string; className: string }[] = [
  { id: 'elegant', label: 'Elegant', className: "[font-family:Georgia,'Times_New_Roman',serif] tracking-[.04em]" },
  { id: 'script', label: 'Script', className: "[font-family:'Segoe_Script','Brush_Script_MT','Snell_Roundhand',cursive]" },
  { id: 'brush', label: 'Brush', className: "[font-family:'Arial_Black','Segoe_UI_Black',Impact,sans-serif] tracking-[.02em]" },
  { id: 'modern', label: 'Modern', className: "font-semibold uppercase tracking-[.18em] [font-family:'Segoe_UI',system-ui,sans-serif]" },
];

export type ProductId = 'digital' | 'fine-art' | 'canvas' | 'framed-canvas';
export type SizeId = 'small' | 'medium' | 'large';
export type Product = { id: ProductId; name: string; blurb: string; prices: Record<SizeId, number>; physical: boolean; framed: boolean };
export const PRODUCTS: Product[] = [
  { id: 'digital', name: 'Digital Portrait', blurb: 'A digital file of the finished portrait', prices: { small: 39, medium: 39, large: 39 }, physical: false, framed: false },
  { id: 'fine-art', name: 'Fine Art Print', blurb: 'Printed on fine art paper', prices: { small: 59, medium: 79, large: 109 }, physical: true, framed: false },
  { id: 'canvas', name: 'Premium Canvas', blurb: 'Printed on canvas', prices: { small: 89, medium: 119, large: 159 }, physical: true, framed: false },
  { id: 'framed-canvas', name: 'Framed Canvas', blurb: 'Canvas print in a frame', prices: { small: 129, medium: 169, large: 219 }, physical: true, framed: true },
];
export const productOf = (id: ProductId) => PRODUCTS.find(p => p.id === id) ?? PRODUCTS[0];
export const SIZES: { id: SizeId; label: string; inches: string; wall: number }[] = [
  { id: 'small', label: 'Small', inches: '8 × 12', wall: 26 },
  { id: 'medium', label: 'Medium', inches: '12 × 18', wall: 33 },
  { id: 'large', label: 'Large', inches: '16 × 24', wall: 40 },
];
export const sizeOf = (id: SizeId) => SIZES.find(s => s.id === id) ?? SIZES[1];
export type FrameId = 'black' | 'white' | 'natural' | 'gold';
export const FRAMES: { id: FrameId; label: string; color: string; edge: string }[] = [
  { id: 'black', label: 'Black', color: '#1b1619', edge: '#05000b' },
  { id: 'white', label: 'White', color: '#f7f5f2', edge: '#d9d4cf' },
  { id: 'natural', label: 'Natural Wood', color: '#9a6a3d', edge: '#6e4823' },
  { id: 'gold', label: 'Gold', color: '#d7b35d', edge: '#a8853a' },
];
export const frameOf = (id: FrameId) => FRAMES.find(f => f.id === id) ?? FRAMES[0];
export const ROOMS = [
  { id: 'living', label: 'Living room', image: 'room-living-room-wall' },
  { id: 'hallway', label: 'Hallway', image: 'room-hallway-entry' },
] as const;
export type RoomId = typeof ROOMS[number]['id'];

export const money = (value: number) => `$${value.toFixed(2)}`;

export type Order = {
  style: Style; background: Background; name: string; placement: Placement; font: FontId;
  product: Product; size: SizeId; frame: FrameId;
};

export function orderLines(order: Order) {
  const { product, size, frame, background } = order;
  const lines = [{
    label: `${product.name}${product.physical ? ` · ${sizeOf(size).inches} in` : ''}`,
    detail: product.framed ? `${frameOf(frame).label} frame` : product.physical ? sizeOf(size).label : 'Digital file',
    amount: product.prices[size],
  }];
  if (background.premium) lines.push({ label: `${background.name} background`, detail: 'Premium scene', amount: PREMIUM_PRICE });
  return lines;
}
export const orderTotal = (order: Order) => orderLines(order).reduce((sum, line) => sum + line.amount, 0);
