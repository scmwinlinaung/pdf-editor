import { defineConfig } from 'tsup';

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    core: 'src/core/index.ts',
    web: 'src/web/index.ts',
    react: 'src/react/index.ts',
    pdf: 'src/pdf/index.ts',
  },
  // ESM for bundlers, CJS for require()/Jest/React Native — with
  // "type": "module" tsup emits the CJS copies as .cjs.
  format: ['esm', 'cjs'],
  dts: true,
  sourcemap: true,
  clean: true,
  external: ['react', 'react/jsx-runtime', 'lucide-react', '@cantoo/pdf-lib'],
});
