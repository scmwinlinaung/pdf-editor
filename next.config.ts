import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Fully static export — deploys to Cloudflare Pages / Netlify / GitHub Pages.
  output: 'export',
  // Clean /merge-pdf/ style URLs → out/merge-pdf/index.html (safest across hosts).
  trailingSlash: true,
  // No server image optimization in a static export.
  images: { unoptimized: true },
  // Keep transformers.js out of the SSR bundle — it pulls in onnxruntime-node's
  // native binary, which webpack cannot parse. The browser build lazy-imports
  // src/lib/tts/kokoro.ts.
  serverExternalPackages: ['@huggingface/transformers'],
};

export default nextConfig;
