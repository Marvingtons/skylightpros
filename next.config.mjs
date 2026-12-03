import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Production runs on Cloudflare Workers (OpenNext). We ship our own AVIF/WebP pipeline
  // (scripts/optimize-images.mjs), so no image optimiser or Cloudflare Images binding is needed.
  images: { unoptimized: true },
  poweredByHeader: false,
  // dev uses its own folder so `next build` can run while `next dev` is up
  distDir: process.env.NEXT_DIST_DIR || '.next',
};
export default nextConfig;

// makes Cloudflare bindings available to `next dev` (no effect on production builds)
initOpenNextCloudflareForDev();
