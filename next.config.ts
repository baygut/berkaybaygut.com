import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  images: { formats: ['image/avif', 'image/webp'] },
  async rewrites() {
    // VibeStore micro-apps live as static files in /public/tools.
    return [{ source: '/tools/:slug', destination: '/tools/:slug.html' }];
  },
  async redirects() {
    return [
      // One canonical host: www.berkaybaygut.com -> berkaybaygut.com
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'www.berkaybaygut.com' }],
        destination: 'https://berkaybaygut.com/:path*',
        permanent: true,
      },
      { source: '/cv', destination: '/resume', permanent: false },
      { source: '/tools', destination: '/#playground', permanent: false },
      { source: '/admin/:path*', destination: '/', permanent: false },
      { source: '/login', destination: '/', permanent: false },
      {
        source: '/blog/-july-2025-a-month-of-quiet-progress-sharp-execution',
        destination: '/blog/july-2025-recap',
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: '/me.glb',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' },
        ],
      },
    ];
  },
};

export default nextConfig;
