'use client';

import dynamic from 'next/dynamic';

// Code-split tool workspaces so each /[locale]/[tool]/ route downloads ONLY
// the chunk for that single tool (never all 20 tools at once).
// Note: Next.js compiler requires next/dynamic options to be inline object literals.
const TOOL_COMPONENTS = {
  'merge-pdf': dynamic(() => import('@/app/(tools)/merge-pdf/MergeClient').then((m) => m.MergeClient), {
    ssr: false,
    loading: () => <div className="min-h-[240px] rounded-2xl border border-slate-200 bg-slate-50/60" />,
  }),
  'split-pdf': dynamic(() => import('@/app/(tools)/split-pdf/SplitClient').then((m) => m.SplitClient), {
    ssr: false,
    loading: () => <div className="min-h-[240px] rounded-2xl border border-slate-200 bg-slate-50/60" />,
  }),
  'organize-pdf': dynamic(() => import('@/app/(tools)/organize-pdf/OrganizeClient').then((m) => m.OrganizeClient), {
    ssr: false,
    loading: () => <div className="min-h-[240px] rounded-2xl border border-slate-200 bg-slate-50/60" />,
  }),
  'compress-pdf': dynamic(() => import('@/app/(tools)/compress-pdf/CompressClient').then((m) => m.CompressClient), {
    ssr: false,
    loading: () => <div className="min-h-[240px] rounded-2xl border border-slate-200 bg-slate-50/60" />,
  }),
  'pdf-to-jpg': dynamic(() => import('@/app/(tools)/pdf-to-jpg/PdfToJpgClient').then((m) => m.PdfToJpgClient), {
    ssr: false,
    loading: () => <div className="min-h-[240px] rounded-2xl border border-slate-200 bg-slate-50/60" />,
  }),
  'pdf-to-word': dynamic(() => import('@/app/(tools)/pdf-to-word/PdfToWordClient').then((m) => m.PdfToWordClient), {
    ssr: false,
    loading: () => <div className="min-h-[240px] rounded-2xl border border-slate-200 bg-slate-50/60" />,
  }),
  'pdf-to-excel': dynamic(() => import('@/app/(tools)/pdf-to-excel/PdfToExcelClient').then((m) => m.PdfToExcelClient), {
    ssr: false,
    loading: () => <div className="min-h-[240px] rounded-2xl border border-slate-200 bg-slate-50/60" />,
  }),
  'jpg-to-pdf': dynamic(() => import('@/app/(tools)/jpg-to-pdf/JpgToPdfClient').then((m) => m.JpgToPdfClient), {
    ssr: false,
    loading: () => <div className="min-h-[240px] rounded-2xl border border-slate-200 bg-slate-50/60" />,
  }),
  'ocr-pdf': dynamic(() => import('@/app/(tools)/ocr-pdf/OcrPdfClient').then((m) => m.OcrPdfClient), {
    ssr: false,
    loading: () => <div className="min-h-[240px] rounded-2xl border border-slate-200 bg-slate-50/60" />,
  }),
  'protect-pdf': dynamic(() => import('@/app/(tools)/protect-pdf/ProtectClient').then((m) => m.ProtectClient), {
    ssr: false,
    loading: () => <div className="min-h-[240px] rounded-2xl border border-slate-200 bg-slate-50/60" />,
  }),
  'unlock-pdf': dynamic(() => import('@/app/(tools)/unlock-pdf/UnlockClient').then((m) => m.UnlockClient), {
    ssr: false,
    loading: () => <div className="min-h-[240px] rounded-2xl border border-slate-200 bg-slate-50/60" />,
  }),
  'post-quantum-encryption': dynamic(() => import('@/app/(tools)/post-quantum-encryption/PostQuantumClient').then((m) => m.PostQuantumClient), {
    ssr: false,
    loading: () => <div className="min-h-[240px] rounded-2xl border border-slate-200 bg-slate-50/60" />,
  }),
  'sign-pdf': dynamic(() => import('@/app/(tools)/sign-pdf/SignClient').then((m) => m.SignClient), {
    ssr: false,
    loading: () => <div className="min-h-[240px] rounded-2xl border border-slate-200 bg-slate-50/60" />,
  }),
  'edit-pdf': dynamic(() => import('@/app/(tools)/edit-pdf/EditClient').then((m) => m.EditClient), {
    ssr: false,
    loading: () => <div className="min-h-[240px] rounded-2xl border border-slate-200 bg-slate-50/60" />,
  }),
  'fill-pdf-forms': dynamic(() => import('@/app/(tools)/fill-pdf-forms/FillFormsClient').then((m) => m.FillFormsClient), {
    ssr: false,
    loading: () => <div className="min-h-[240px] rounded-2xl border border-slate-200 bg-slate-50/60" />,
  }),
  'watermark-pdf': dynamic(() => import('@/app/(tools)/watermark-pdf/WatermarkClient').then((m) => m.WatermarkClient), {
    ssr: false,
    loading: () => <div className="min-h-[240px] rounded-2xl border border-slate-200 bg-slate-50/60" />,
  }),
  'page-numbers': dynamic(() => import('@/app/(tools)/page-numbers/PageNumbersClient').then((m) => m.PageNumbersClient), {
    ssr: false,
    loading: () => <div className="min-h-[240px] rounded-2xl border border-slate-200 bg-slate-50/60" />,
  }),
  'pdf-to-speech': dynamic(() => import('@/app/(tools)/pdf-to-speech/PdfToSpeechClient').then((m) => m.PdfToSpeechClient), {
    ssr: false,
    loading: () => <div className="min-h-[240px] rounded-2xl border border-slate-200 bg-slate-50/60" />,
  }),
  'speech-to-pdf': dynamic(() => import('@/app/(tools)/speech-to-pdf/SpeechToPdfClient').then((m) => m.SpeechToPdfClient), {
    ssr: false,
    loading: () => <div className="min-h-[240px] rounded-2xl border border-slate-200 bg-slate-50/60" />,
  }),
  'summarize-pdf': dynamic(() => import('@/app/(tools)/summarize-pdf/SummarizeClient').then((m) => m.SummarizeClient), {
    ssr: false,
    loading: () => <div className="min-h-[240px] rounded-2xl border border-slate-200 bg-slate-50/60" />,
  }),
} as const;

export type SupportedToolSlug = keyof typeof TOOL_COMPONENTS;

export function ToolClientRenderer({ slug }: { slug: SupportedToolSlug }) {
  const Component = TOOL_COMPONENTS[slug];
  return <Component />;
}
