// Asset URL configuration. The toolkit self-hosts every binary asset it
// needs (fonts, pdf.js worker, tesseract data, TTS/ASR models) — same-origin,
// no CDN — matching pdfeditor.asia's public/ convention. The defaults are
// exactly the paths pdfeditor.asia serves, so the site never configures
// anything; other hosts call configureToolkitAssets() once at startup.

export interface ToolkitAssetConfig {
  /** Directory containing NotoSans-*.ttf and Caveat-Regular.ttf. Default '/fonts'. */
  fontBase?: string;
  /** pdf.js worker URL. Default '/pdf.worker.min.mjs'. */
  pdfWorkerSrc?: string;
  /** Base for self-hosted tesseract.js assets (worker.min.js, core/, lang/). Default '/tesseract'. */
  tesseractBase?: string;
  /** Base for self-hosted Kokoro TTS assets (models/, wasm/, voices/). Default '/kokoro'. */
  kokoroBase?: string;
  /** Base for self-hosted Whisper ASR models. Default '/whisper'. */
  whisperBase?: string;
}

const defaults: Required<ToolkitAssetConfig> = {
  fontBase: '/fonts',
  pdfWorkerSrc: '/pdf.worker.min.mjs',
  tesseractBase: '/tesseract',
  kokoroBase: '/kokoro',
  whisperBase: '/whisper',
};

let config: Required<ToolkitAssetConfig> = { ...defaults };

/** Override one or more asset bases. Call once before using any engine that
 * fetches assets (OCR, TTS, ASR, unicode-font watermarking/editing). */
export function configureToolkitAssets(patch: ToolkitAssetConfig): void {
  config = { ...config, ...patch };
}

/** Restore pdfeditor.asia's default asset locations. */
export function resetToolkitAssets(): void {
  config = { ...defaults };
}

/** Resolve the current asset URLs. Getters (not snapshot consts) so late
 * configureToolkitAssets() calls take effect everywhere. */
export const assetUrls = {
  /** Full URL for a font file, e.g. font('NotoSans-Regular.ttf'). */
  font(file: string): string {
    return `${config.fontBase}/${file}`;
  },
  pdfWorkerSrc(): string {
    return config.pdfWorkerSrc;
  },
  tesseract(): { workerPath: string; corePath: string; langPath: string } {
    const base = config.tesseractBase;
    return { workerPath: `${base}/worker.min.js`, corePath: base, langPath: `${base}/lang` };
  },
  kokoro(): { modelPath: string; wasmPath: string; voiceUrl(voiceId: string): string } {
    const base = config.kokoroBase;
    return {
      modelPath: `${base}/models`,
      wasmPath: `${base}/wasm/`,
      voiceUrl(voiceId: string) {
        return `${base}/voices/${voiceId}.bin`;
      },
    };
  },
  whisper(): { localModelPath: string } {
    return { localModelPath: `${config.whisperBase}/models` };
  },
};
