import type { NextConfig } from 'next';

const dev = process.env.NODE_ENV === 'development';

const config: NextConfig = {
  outputFileTracingRoot: process.cwd(),
  // `*.dev.tsx` / `*.dev.ts` route files (the voice samples page) exist only in `next dev`.
  pageExtensions: dev ? ['dev.tsx', 'dev.ts', 'tsx', 'ts', 'jsx', 'js'] : ['tsx', 'ts', 'jsx', 'js'],
  images: { unoptimized: true },
  poweredByHeader: false,
  // Keep each route's CSS in its own chunks: Next's CSS chunk merging put the project pages' styles into the homepage CSS.
  experimental: { cssChunking: false },
  trailingSlash: true,
  // Top Cars was the same workflow as the Wrap Quote Agent, so its page now points there.
  async redirects() {
    return [{ source: '/projects/top-cars-n8n/', destination: '/projects/wrap-quote-agent/', permanent: true }];
  },
  async rewrites() {
    return [
      // PostHog under the site's own address (components/analytics/posthog.ts). Its scripts and settings come first.
      { source: '/bp/:kind(static|array)/:path*', destination: 'https://us-assets.i.posthog.com/:kind/:path*' },
      { source: '/bp/:path*/', destination: 'https://us.i.posthog.com/:path*/' },
      ...(dev ? [{ source: '/api/contact', destination: 'http://127.0.0.1:3001/api/contact' }] : []),
    ];
  },
};
export default config;
