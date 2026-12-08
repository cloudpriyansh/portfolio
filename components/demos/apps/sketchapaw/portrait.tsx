'use client';

// The live preview: a pre-rendered style sample composed over the chosen scene,
// with the name overlay, and the physical format (paper, canvas or frame).
import type { ReactNode } from 'react';
import { FONTS, IMG, ROOMS, backgroundOf, frameOf, sizeOf, type BackgroundId, type FontId, type FrameId, type Placement, type Product, type RoomId, type SizeId, type Style } from './engine';

type PortraitProps = {
  style: Style | null; background: BackgroundId; name: string; placement: Placement; font: FontId;
  loading?: boolean; loadingLabel?: string; demo?: string; className?: string;
};

/** 2:3 portrait, matching the 8 × 12 / 12 × 18 / 16 × 24 print sizes. Text scales with its width. */
export function Portrait({ style, background, name, placement, font, loading, loadingLabel, demo, className = '' }: PortraitProps) {
  const scene = backgroundOf(background);
  const label = name.trim();
  const showName = !!label && placement !== 'none' && !!style;
  const dark = !!style && style.cutout && scene.ink[placement === 'top' ? 0 : 1] === 'dark';
  const fontClass = FONTS.find(f => f.id === font)?.className ?? '';
  return <div data-demo={demo} className={`relative aspect-[2/3] w-full overflow-hidden bg-[#F8EDFF] [container-type:inline-size] ${className}`}>
    {!style ? <img src={`${IMG}/puppy-photo.webp`} alt="Sample pet photo: a golden retriever puppy" width={420} height={560} className="absolute inset-0 size-full object-cover" draggable={false}/>
      : style.cutout ? <span key={`${style.id}-${background}`} className="absolute inset-0 animate-demo-in">
        {scene.image ? <img src={`${IMG}/${scene.image}.webp`} alt="" width={400} height={520} className="absolute inset-0 size-full object-cover" draggable={false}/> : <span className="absolute inset-0" style={{ background: scene.color }}/>}
        <img src={`${IMG}/${style.art}.webp`} alt={`${style.name} sample portrait of the puppy`} width={420} height={style.id === 'cozy-anime' ? 630 : 560} draggable={false}
          className={`absolute left-1/2 w-[92%] -translate-x-1/2 object-contain object-bottom transition-[bottom,height] duration-300 ${showName && placement === 'bottom' ? 'bottom-[11%] h-[74%]' : 'bottom-[2%] h-[84%]'}`}/>
      </span>
      : <img key={style.id} src={`${IMG}/${style.art}.webp`} alt={`${style.name} sample portrait of the puppy`} width={420} height={560} className="absolute inset-0 size-full animate-demo-in object-cover object-[50%_40%]" draggable={false}/>}
    {showName && <span key={`${placement}-${font}`} className={`absolute inset-x-[6%] animate-demo-in truncate text-center leading-[1.25] ${placement === 'top' ? 'top-[4%]' : 'bottom-[3%]'} ${font === 'script' ? 'text-[13cqw]' : font === 'modern' ? 'text-[8cqw]' : 'text-[10.5cqw]'} ${dark ? 'text-[#231827] [text-shadow:0_0_2cqw_rgba(255,255,255,.9),0_0_.6cqw_rgba(255,255,255,.9)]' : 'text-white [text-shadow:0_.4cqw_2cqw_rgba(0,0,0,.55),0_0_.6cqw_rgba(0,0,0,.35)]'} ${fontClass}`}>{label}</span>}
    {loading && <span className="absolute inset-0 grid animate-shimmer place-items-center bg-[linear-gradient(100deg,rgba(251,248,252,.82)_30%,rgba(234,215,245,.92)_50%,rgba(251,248,252,.82)_70%)] bg-[length:200%_100%] backdrop-blur-[2px]">
      <span className="flex flex-col items-center gap-2 px-4 text-center text-[13px] font-medium text-[#686769]"><img src={`${IMG}/paw.svg`} alt="" width={28} height={28} className="size-7 animate-pulse"/><span className="[@container(max-width:140px)]:hidden">{loadingLabel ?? 'Loading sample…'}</span></span>
    </span>}
  </div>;
}

/** Wraps the portrait in the chosen format: file, paper print, wrapped canvas or framed canvas. */
export function Formatted({ product, frame, children, shadow = true }: { product: Product; frame: FrameId; children: ReactNode; shadow?: boolean }) {
  const drop = shadow ? 'shadow-[0_14px_30px_rgba(35,24,39,.22),0_2px_6px_rgba(35,24,39,.12)]' : '';
  if (product.id === 'digital') return <div className={`overflow-hidden rounded-[6px] ${drop}`}>{children}</div>;
  if (product.id === 'fine-art') return <div className={`bg-white p-[6%] ${drop}`}><div className="shadow-[inset_0_0_0_1px_rgba(0,0,0,.04)]">{children}</div></div>;
  if (product.id === 'canvas') return <div className={`relative ${drop}`}>{children}<span className="pointer-events-none absolute inset-0 shadow-[inset_-5px_-5px_8px_rgba(0,0,0,.18),inset_2px_2px_4px_rgba(255,255,255,.25)]"/></div>;
  const color = frameOf(frame);
  return <div className={`p-[5%] ${drop}`} style={{ background: `linear-gradient(135deg, ${color.color}, ${color.edge})`, boxShadow: `inset 0 0 0 1px ${color.edge}${shadow ? ', 0 14px 30px rgba(35,24,39,.24)' : ''}` }}>
    <div className="bg-[#1b1619] p-[2.4%] shadow-[inset_0_2px_6px_rgba(0,0,0,.6)]">{children}</div>
  </div>;
}

const ROOM_SPOT: Record<RoomId, { x: number; top: number }> = { living: { x: 47, top: 9 }, hallway: { x: 50.5, top: 10 } };

/** The artwork on a sample wall, scaled by print size. */
export function RoomView({ room, size, children, demo }: { room: RoomId; size: SizeId; children: ReactNode; demo?: string }) {
  const spot = ROOM_SPOT[room];
  const width = sizeOf(size).wall;
  const image = ROOMS.find(r => r.id === room)?.image ?? ROOMS[0].image;
  return <div data-demo={demo} className="relative aspect-[520/781] w-full overflow-hidden rounded-[10px] bg-[#e9e4df]">
    <img src={`${IMG}/${image}.webp`} alt={`Sample ${room === 'living' ? 'living room' : 'hallway'} wall`} width={520} height={781} className="absolute inset-0 size-full object-cover" draggable={false}/>
    <div className="absolute transition-[width,left] duration-500" style={{ width: `${width}%`, left: `${spot.x - width / 2}%`, top: `${spot.top}%` }}>{children}</div>
  </div>;
}
