// Server-only practical tips & technical guidance for every English tool page.
// Rendered inside ToolPageShell below How-To / above FAQ to provide genuinely
// useful domain depth (compatibility notes, best practices, troubleshooting)
// without adding a single byte to client JS bundles.

export interface ToolEditorialNotes {
  heading: string;
  tips: string[];
  compatibility: string;
}

export const TOOL_EDITORIAL_NOTES: Record<string, ToolEditorialNotes> = {
  'merge-pdf': {
    heading: 'Practical tips for clean PDF merging',
    tips: [
      'Order matters for bookmarks and page numbering: drag cover sheets and executive summaries to the top before clicking Merge PDF so page indices stay logical.',
      'Mixed page sizes (A4 + US Letter or landscape slides) are preserved accurately without stretching — use Organize PDF or Page Numbers afterwards if you want uniform orientation or numbering.',
      'If any input PDF is password-protected, run it through Unlock PDF first with your known password; encrypted files cannot be combined directly.',
    ],
    compatibility:
      'Works with PDF 1.4 through PDF 2.0 files across Chrome, Edge, Safari, Firefox, iOS Safari, and Android Chrome. Output preserves selectable Unicode text, vector graphics, hyperlinks, and embedded images losslessly.',
  },
  'split-pdf': {
    heading: 'Choosing the right split strategy',
    tips: [
      'Use "Extract pages" with comma-separated ranges (such as 1-3, 7, 12-15) when pulling a single chapter, invoice, or signed signature page out of a large packet.',
      'Use "Split every page" when turning presentation decks or scanned batches into individual one-page documents — all files arrive neatly numbered in one ZIP archive.',
      'Want to visually preview thumbnails before removing pages? Open Organize PDF instead so you can see every page before exporting.',
    ],
    compatibility:
      'Lossless extraction keeps embedded fonts, annotations, form fields on kept pages, and original image DPI intact without re-rasterizing.',
  },
  'organize-pdf': {
    heading: 'Faster ways to clean up multi-page PDFs',
    tips: [
      'Fix sideways or upside-down scans in one click using the rotate button on affected thumbnails — rotation is lossless and does not blur text.',
      'Prefer keyboard navigation? Focus any page card with Tab and press Alt+← or Alt+→ to nudge it into place, or use the left/right arrow buttons directly on the card.',
      'Made a mistake while sorting a long document? Click Undo (or press Ctrl+Z / Cmd+Z) to reverse reorder, rotation, or deletion steps before downloading.',
    ],
    compatibility:
      'Supports standard PDF files up to 100 MB (device memory permitting) and exports clean PDF documents compatible with Acrobat, Preview, Chrome, and mobile readers.',
  },
  'compress-pdf': {
    heading: 'How to get the smallest readable PDF',
    tips: [
      'Start with Balanced compression for contracts, resumes, and client decks — it trims redundant metadata and object overhead while keeping crisp typography.',
      'Switch to Strong or Extreme compression for photo-heavy scans, architectural drawings, or camera PDFs that fail 5 MB–20 MB portal or email limits.',
      'Already have a text-optimized PDF with mostly vector text? If size barely drops, the file is already tightly packed — consider splitting unnecessary appendix pages with Split PDF.',
    ],
    compatibility:
      'Outputs standard PDF files readable in every desktop and mobile PDF viewer without requiring any decompression utility on the recipient’s side.',
  },
  'pdf-to-jpg': {
    heading: 'Getting crisp images from PDF pages',
    tips: [
      'Choose higher resolution (2x or 3x) for spreadsheets, small footnotes, architectural plans, or presentation slides destined for large screens.',
      'Standard resolution is ideal for quick messaging previews, thumbnails, and sharing receipts over low-bandwidth connections.',
      'Multi-page documents automatically offer a single ZIP download with zero-padded filenames (page-01.jpg, page-02.jpg) so pages stay in exact sequence.',
    ],
    compatibility:
      'Generates standard baseline JPEG (.jpg) images viewable in every browser, phone gallery, Word/PowerPoint insert dialog, and social platform.',
  },
  'pdf-to-word': {
    heading: 'Getting the cleanest Word (.docx) conversion',
    tips: [
      'If your PDF was created by a scanner or phone camera, run OCR PDF first — otherwise there is no embedded text layer to convert into editable paragraphs.',
      'Toggle page breaks on when converting structured reports or contracts where page-by-page alignment matters; turn them off if you plan to reflow continuous prose.',
      'Need to extract financial tables rather than prose paragraphs? Use our dedicated PDF to Excel tool, which aligns columns by horizontal coordinates.',
    ],
    compatibility:
      'Produces standards-compliant Office Open XML (.docx) files tested with Microsoft Word, Google Docs, LibreOffice Writer, and Apple Pages.',
  },
  'pdf-to-excel': {
    heading: 'Turning bank statements & reports into clean spreadsheets',
    tips: [
      'Choose one worksheet per page for multi-page monthly bank statements or invoices so each page’s header row and totals remain easy to reconcile.',
      'If a scanned table exports blank or garbled, run OCR PDF first at full image resolution, then convert the OCR output to Excel.',
      'For complex multi-column layouts, inspect the downloaded .xlsx sheet in Excel, Google Sheets, or LibreOffice Calc — columns are aligned automatically by x-coordinate spacing.',
    ],
    compatibility:
      'Exports native Office Open XML (.xlsx) workbooks compatible with Microsoft Excel, Google Sheets, Apple Numbers, and LibreOffice Calc.',
  },
  'jpg-to-pdf': {
    heading: 'Best practices for turning photos into a clean PDF',
    tips: [
      'Use "Fit to image" when converting mixed screenshots or receipts of different proportions so nothing gets clipped or awkwardly padded.',
      'Choose A4 or US Letter with uniform margins when compiling scanned homework, expense reports, or ID packets meant for office printers.',
      'Drag thumbnails to place receipts or photos in chronological order before generating the PDF — every image stays sharp without unnecessary quality loss.',
    ],
    compatibility:
      'Accepts JPG, JPEG, and PNG files and produces universally printable standard PDF documents.',
  },
  'ocr-pdf': {
    heading: 'How to maximize OCR accuracy on scanned documents',
    tips: [
      'Straighten rotated or upside-down pages in Organize PDF before running OCR — upright horizontal text yields dramatically higher recognition accuracy.',
      'Always select the primary language of your scan before running recognition so diacritics, Burmese script, CJK characters, or Cyrillic letters resolve accurately.',
      'Run OCR before Compress PDF: compressing images aggressively first can soften small fonts like 1/l, 0/O, and punctuation marks.',
    ],
    compatibility:
      'All Tesseract traineddata models are self-hosted locally (zero third-party API calls). Output is a standard searchable PDF with an invisible text layer aligned over your original page image.',
  },
  'protect-pdf': {
    heading: 'Choosing strong passwords and permissions',
    tips: [
      'Use a unique passphrase of at least 14 characters (a password manager makes generating and sharing it easy) — short dictionary passwords can be brute-forced offline.',
      'Leave printing or copying unchecked when sending confidential client proofs or read-only reports; remember that open-password encryption protects the entire file with AES-256.',
      'Need protection against long-term "harvest now, decrypt later" threats or public-key sharing without exchanging a password? Try Post-Quantum Encryption (.pqc).',
    ],
    compatibility:
      'Uses standard AES-256 PDF encryption supported by Adobe Acrobat, Chrome, Edge, Safari, Firefox, macOS Preview, iOS Files, and Android PDF viewers.',
  },
  'unlock-pdf': {
    heading: 'Working cleanly with password-protected PDFs you own',
    tips: [
      'You must enter the valid document password — this tool decrypts locally for document owners and never attempts password cracking.',
      'Removing the password creates an unlocked copy you can merge, split, compress, watermark, or convert to Word/Excel without re-entering the password on every step.',
      'Store the unlocked file only in trusted storage, or re-protect the final edited version with Protect PDF before emailing.',
    ],
    compatibility:
      'Supports RC4-128, AES-128, and AES-256 encrypted PDF documents locally inside your browser.',
  },
  'post-quantum-encryption': {
    heading: 'Working with ML-KEM & Hybrid X-Wing (.pqc) envelopes',
    tips: [
      'Choose Hybrid X-Wing (ML-KEM-768 + X25519) for the strongest defense-in-depth: your PDF stays protected even if either classical or post-quantum assumptions were ever weakened.',
      'Share your public key openly with senders so anyone can encrypt confidential PDFs exclusively for you — guard your private key in a password manager and never send it over chat.',
      'Because classic PDF readers do not natively implement ML-KEM yet, recipients decrypt the .pqc envelope right on this page locally to recover the exact original PDF byte-for-byte.',
    ],
    compatibility:
      'Implements NIST FIPS 203 ML-KEM-768, ML-KEM-1024, and Hybrid X-Wing paired with authenticated encryption via our open-source @winlinaung/post-quantum engine.',
  },
  'sign-pdf': {
    heading: 'Clean, professional PDF signatures every time',
    tips: [
      'Choose Draw with a stylus, finger, or mouse for a natural handwritten signature, Type for crisp calligraphic styling, or Upload for a transparent PNG cutout of your ink signature.',
      'Need to add today’s date, your printed name, or job title alongside the signature? Add clean text boxes right next to your signature before clicking Done.',
      'For high-assurance legal or government filings requiring certificate-backed cryptographic eIDs (such as EU QES), check whether your recipient requires an accredited certificate authority.',
    ],
    compatibility:
      'Embeds crisp PNG signature overlays directly into the PDF page stream so your signature prints reliably and renders identically across all PDF viewers.',
  },
  'edit-pdf': {
    heading: 'Pro tips for editing PDFs cleanly in your browser',
    tips: [
      'When correcting typos, dates, or figures in Edit Text, leave Font Family, Bold, and Italic untouched to automatically preserve and re-embed your PDF’s original font program.',
      'Use the live WYSIWYG font preview (including Noto Sans, Inter, Roboto, Serif, and Monospace options) whenever you intentionally restyle headings or add non-Latin text.',
      'Click Print in the top toolbar whenever you need a hard copy right away — it flattens all current edits and opens your browser’s native print dialog locally.',
      'Use Export in the toolbar to save your edited document directly as a PDF, editable Word (.docx), or Excel (.xlsx) file.',
    ],
    compatibility:
      'Supports multi-page PDFs, in-place text editing, image object editing, permanent redaction, rubber stamps, freehand ink drawing, search, and direct local printing.',
  },
  'fill-pdf-forms': {
    heading: 'Filling and flattening AcroForm PDFs reliably',
    tips: [
      'Use the field search box on long government or tax packets (10+ fields) to jump straight to specific field names, and clear all entries in one click if you need to start fresh.',
      'Leave "Flatten form" unchecked if you want to save a partially completed draft and finish filling it later.',
      'Check "Flatten form" before submitting final applications or emailing recipients on macOS/iOS/mobile — flattening bakes every checkbox, radio option, dropdown, and text value permanently into the page so nothing ever renders blank.',
      'If your PDF has zero interactive AcroForm fields (for example a flat scan), click "Open in Edit PDF" right in the panel to place text and signatures freely anywhere on the page.',
    ],
    compatibility:
      'Supports single-line and multiline text fields, checkboxes, radio button groups, dropdown menus, and option lists powered by our open-source @winlinaung/pdf-toolkit AcroForm engine.',
  },
  'watermark-pdf': {
    heading: 'Designing clear, unobtrusive PDF watermarks',
    tips: [
      'For diagonal background stamps like CONFIDENTIAL or DRAFT, keep opacity around 20%–35% and use a 45° or -35° angle so underlying body text remains effortless to read.',
      'Unicode scripts — including Burmese, Chinese, Japanese, Hindi, Cyrillic, and accented Latin characters — automatically render with our self-hosted Noto Sans font.',
      'Apply to a specific page range (such as 2-10) when you want page 1 (the cover sheet) to stay completely clean.',
    ],
    compatibility:
      'Stamps vector text directly into PDF content streams so watermarks scale crisply at any zoom level and print reliably.',
  },
  'page-numbers': {
    heading: 'Clean page numbering for reports & booklets',
    tips: [
      'Skip cover pages or tables of contents by setting the page range (for example starting at page 2 or 3) while adjusting the starting number to match your document structure.',
      'Use "Page 1 of N" or "1 / N" for legal exhibits, tender submissions, and contracts where recipients need to verify no pages are missing.',
      'Add a subtle margin offset so page numbers sit cleanly inside printer safe zones without overlapping running footers.',
    ],
    compatibility:
      'Outputs crisp vector typography on standard A4, Letter, and mixed-size PDF documents.',
  },
  'pdf-to-speech': {
    heading: 'Getting natural-sounding MP3 audio from PDFs',
    tips: [
      'Use 0.9x–1.0x speed for dense technical or legal material and 1.15x–1.3x for reviewing articles or study notes faster.',
      'Scanned image PDFs contain no readable text layer — run them through OCR PDF first, then open the searchable output here to generate clean narration.',
      'The first synthesis downloads our self-hosted Kokoro neural voice model into your browser cache; subsequent documents start speaking immediately with zero cloud calls.',
    ],
    compatibility:
      'Generates standard MP3 audio files playable offline on phones, desktop media players, and car audio systems — 6 natural voices powered by local Kokoro TTS.',
  },
  'speech-to-pdf': {
    heading: 'Cleaner voice dictation and audio transcription',
    tips: [
      'Record in a quiet room close to your microphone at a steady pace, and select the spoken language before starting so Whisper produces accurate punctuation and spelling.',
      'You can also upload existing voice memos or meeting recordings (MP3, WAV, M4A, WebM) directly instead of recording live.',
      'Review and tidy up the transcribed text right in the editor before downloading your formatted PDF document.',
    ],
    compatibility:
      'Powered by self-hosted local Whisper speech recognition — recordings stay strictly inside your browser and export as clean, printable PDF documents.',
  },
  'summarize-pdf': {
    heading: 'Getting fast, accurate PDF summaries on any browser',
    tips: [
      'On WebGPU-enabled desktop browsers (Chrome, Edge, Safari), Summarize PDF runs the multilingual Qwen3-0.6B model locally on your GPU for fluent summaries in 100+ languages.',
      'On browsers or devices without WebGPU, the tool automatically switches to instant local extractive summarization — zero model download, zero waiting, and works immediately.',
      'Pick Bullet Points for quick executive scanning and meeting prep, or Paragraph mode when you want a cohesive narrative overview.',
      'Working with a scanned document? Run OCR PDF first so Summarize PDF has real text to analyze.',
    ],
    compatibility:
      'Supports text PDFs and .txt files in multiple languages with copy-to-clipboard and .txt download — 100% private on your own device.',
  },
};
