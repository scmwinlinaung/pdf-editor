import { defineConfig } from 'tsup';

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    core: 'src/core/index.ts',
    engines: 'src/engines/index.ts',
    crypto: 'src/crypto/index.ts',
    render: 'src/render/index.ts',
    speech: 'src/speech/index.ts',
  },
  format: ['esm'],
  // Split shared modules into common chunks so a class defined once in src
  // (e.g. PdfEncryptedError) keeps its identity across the subpath entries —
  // instanceof checks in consuming apps must not break between /core and /engines.
  splitting: true,
  dts: true,
  sourcemap: true,
  clean: true,
  external: [
    '@cantoo/pdf-lib',
    '@pdf-lib/fontkit',
    '@winlinaung/post-quantum',
    'pdfjs-dist',
    'tesseract.js',
    'docx',
    'jszip',
    '@breezystack/lamejs',
    '@huggingface/transformers',
    'phonemizer',
  ],
});
