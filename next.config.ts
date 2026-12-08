import type { NextConfig } from 'next';

const dev = process.env.NODE_ENV === 'development';

const config: NextConfig = {
  outputFileTracingRoot: process.cwd(),
  // `*.dev.tsx` / `*.dev.ts` route files (the voice samples page) exist only in `next dev`.
  pageExtensions: dev ? ['dev.tsx', 'dev.ts', 'tsx', 'ts', 'jsx', 'js'] : ['tsx', 'ts', 'jsx', 'js'],
  images: { unoptimized: true },
  poweredByHeader: false,
  trailingSlash: true,
  ...(process.env.NODE_ENV === 'development' ? {
    async rewrites() {
      return [{ source: '/api/contact', destination: 'http://127.0.0.1:3001/api/contact' }];
    },
  } : {}),
};
export default config;
