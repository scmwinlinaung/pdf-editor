import { FAQSection } from '@/components/faq/FAQSection';
import { TOOLS, type Faq } from '@/lib/tools';

const HOME_FAQS: Faq[] = [
  {
    q: 'Is PDF Editor Asia really free?',
    a: 'Yes — every tool is free with no page limits, no watermarks on your output, and no signup. The site is supported by non-intrusive advertising.',
  },
  {
    q: 'Are my files uploaded to a server?',
    a: 'Never. Unlike most online PDF tools, everything here runs locally in your browser. Your documents are processed on your own device and are never transmitted, stored, or seen by anyone else.',
  },
  {
    q: 'Do I need to create an account?',
    a: 'No accounts, no email address, no installation. Open a tool, drop your file, download the result.',
  },
  {
    q: 'What can I do with PDF Editor Asia?',
    a: `Merge, split, and organize pages, compress file sizes, convert PDFs to Word and Excel or images and back, add passwords or remove them, encrypt files with post-quantum cryptography, sign documents, edit text and images, add watermarks, insert page numbers, make scanned PDFs searchable with OCR, turn PDFs and text files into voice with AI narration, and turn voice recordings into PDF transcripts — ${TOOLS.length} tools in total.`,
  },
  {
    q: 'Is it safe for confidential documents?',
    a: 'Yes. Because processing happens entirely on your device, contracts, medical records, and financial documents never leave your computer. It is as private as opening the file on your desktop.',
  },
  {
    q: 'Does it work on mobile?',
    a: 'Yes. The tools work in any modern browser on Android, iPhone, iPad, and desktop computers.',
  },
];

export function HomeFAQ() {
  return <FAQSection faqs={HOME_FAQS} title="Frequently asked questions" />;
}
