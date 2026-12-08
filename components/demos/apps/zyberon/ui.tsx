'use client';

// shadcn/ui "neutral" primitives as Zyberon uses them (components/ui/*), reduced
// to Tailwind class strings so the demo stays dependency-free.
import type { ReactNode } from 'react';
import type { Product } from './engine';

export const btn = {
  base: 'inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md text-[14px] font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#007aff]',
  primary: 'border-0 bg-[#171717] text-[#fafafa] hover:bg-[#171717]/90',
  outline: 'border border-solid border-[#e5e5e5] bg-white text-[#0a0a0a] shadow-[0_1px_2px_rgba(0,0,0,.05)] hover:bg-[#f5f5f5]',
  ghost: 'border-0 bg-transparent text-[#0a0a0a] hover:bg-[#f5f5f5]',
  danger: 'border border-solid border-[#ef4444]/30 bg-white text-[#dc2626] hover:bg-[#ef4444]/10',
  md: 'h-9 px-4',
  sm: 'h-8 px-3 text-[13px]',
  icon: 'size-9 p-0',
};
export const field = 'h-9 w-full min-w-0 rounded-md border border-solid border-[#e5e5e5] bg-white px-3 text-[14px] text-[#0a0a0a] shadow-[0_1px_2px_rgba(0,0,0,.04)] outline-none transition placeholder:text-[#a3a3a3] focus:border-[#a3a3a3] focus:shadow-[0_0_0_3px_rgba(0,122,255,.15)]';
export const label = 'block text-[13px] font-medium leading-none text-[#0a0a0a]';

export function Card({ children, className = '', demo }: { children: ReactNode; className?: string; demo?: string }) {
  return <section data-demo={demo} className={`rounded-xl border border-solid border-[#e5e5e5] bg-white text-[#0a0a0a] shadow-[0_1px_3px_rgba(0,0,0,.06)] ${className}`}>{children}</section>;
}

export function CardHead({ title, description, right, className = '' }: { title: ReactNode; description?: ReactNode; right?: ReactNode; className?: string }) {
  return <div className={`flex items-start justify-between gap-4 p-5 pb-3 ${className}`}>
    <div className="min-w-0">
      <h3 className="text-[16px] font-semibold leading-tight tracking-[-.01em] text-[#0a0a0a]">{title}</h3>
      {description && <p className="mt-1.5 text-[13px] leading-snug text-[#737373]">{description}</p>}
    </div>
    {right}
  </div>;
}

export type Tone = 'outline' | 'solid' | 'secondary' | 'green' | 'yellow' | 'blue' | 'red' | 'gray';
export function Badge({ children, tone = 'outline', className = '' }: { children: ReactNode; tone?: Tone; className?: string }) {
  const tones = {
    outline: 'border-[#e5e5e5] text-[#0a0a0a]', solid: 'border-transparent bg-[#171717] text-white', secondary: 'border-transparent bg-[#f5f5f5] text-[#171717]',
    green: 'border-[#bbf7d0] bg-[#f0fdf4] text-[#15803d]', yellow: 'border-[#fde68a] bg-[#fefce8] text-[#a16207]', blue: 'border-[#bfdbfe] bg-[#eff6ff] text-[#1d4ed8]',
    red: 'border-[#fecaca] bg-[#fef2f2] text-[#b91c1c]', gray: 'border-[#e5e5e5] bg-[#f5f5f5] text-[#404040]',
  };
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-solid px-2 py-0.5 text-[12px] font-semibold ${tones[tone]} ${className}`}>{children}</span>;
}

export function Progress({ value, className = '', tone = 'dark' }: { value: number; className?: string; tone?: 'accent' | 'dark' }) {
  const fill = value >= 90 ? 'bg-[#dc2626]' : tone === 'accent' ? 'bg-[#007aff]' : 'bg-[#171717]';
  return <div className={`h-2 w-full overflow-hidden rounded-full bg-[#ededed] ${className}`} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)}>
    <div className={`h-full rounded-full transition-[width] duration-500 ${fill}`} style={{ width: `${Math.min(100, value)}%` }}/>
  </div>;
}

export function Spinner({ className = 'size-3.5' }: { className?: string }) {
  return <span aria-hidden="true" className={`inline-block shrink-0 animate-spin rounded-full border-2 border-solid border-current border-t-transparent ${className}`}/>;
}

/** A Shopify product image: cut-outs sit on a soft studio grey, photos fill the tile. */
export function ProductThumb({ product, className = 'size-10' }: { product: Pick<Product, 'image' | 'kind'>; className?: string }) {
  return <span className={`flex shrink-0 items-center justify-center overflow-hidden rounded-md bg-[#f1efea] ${className}`}>
    <img src={product.image} alt="" width={product.kind === 'flat' ? 483 : 600} height={product.kind === 'flat' ? 595 : 1413} draggable={false}
      className={product.kind === 'flat' ? 'block h-[84%] w-auto max-w-none' : 'block size-full max-w-none object-cover object-[50%_12%]'}/>
  </span>;
}

export function Tabs<T extends string>({ items, value, onChange, demoPrefix, className = '' }: { items: { value: T; label: string }[]; value: T; onChange: (value: T) => void; demoPrefix: string; className?: string }) {
  return <div role="tablist" className={`inline-flex h-9 items-center gap-1 rounded-lg bg-[#f5f5f5] p-1 text-[#737373] ${className}`}>
    {items.map(item => <button key={item.value} type="button" role="tab" aria-selected={value === item.value} data-demo={`${demoPrefix}-${item.value}`} onClick={() => onChange(item.value)}
      className={`inline-flex h-7 flex-1 cursor-pointer items-center justify-center whitespace-nowrap rounded-md border-0 px-3 text-[13px] font-medium transition ${value === item.value ? 'bg-white text-[#0a0a0a] shadow-[0_1px_3px_rgba(0,0,0,.1)]' : 'bg-transparent text-[#737373] hover:text-[#0a0a0a]'}`}>{item.label}</button>)}
  </div>;
}
