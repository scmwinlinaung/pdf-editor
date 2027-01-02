export interface GuideSection {
  id: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  table?: {
    headers: string[];
    rows: string[][];
  };
}

export interface GuideArticle {
  slug: string;
  title: string;
  seoTitle: string;
  description: string;
  category: string;
  publishedAt: string;
  updatedAt: string;
  readingTime: string;
  summary: string;
  relatedTools: string[];
  sections: GuideSection[];
  takeaway: string;
}

export const GUIDES: GuideArticle[] = [
  {
    slug: 'client-side-pdf-privacy',
    title: 'How Client-Side Browser PDF Tools Protect Sensitive Documents',
    seoTitle: 'How Browser-Local PDF Tools Keep Documents Private — Architecture Guide',
    description:
      'Learn how client-side PDF editors use WebAssembly, WebCrypto, and WebGPU to process contracts, tax forms, and medical records locally without uploading files.',
    category: 'Privacy & Architecture',
    publishedAt: '2027-01-02',
    updatedAt: '2027-01-02',
    readingTime: '6 min read',
    summary:
      'Why "we delete your files after 1 hour" is fundamentally different from never uploading them at all — and how you can verify browser-local PDF processing yourself.',
    relatedTools: ['merge-pdf', 'protect-pdf', 'edit-pdf', 'redact-pdf'].filter((s) =>
      ['merge-pdf', 'protect-pdf', 'edit-pdf', 'sign-pdf'].includes(s),
    ),
    sections: [
      {
        id: 'server-vs-local',
        heading: 'Why server-based PDF converters create unnecessary risk',
        paragraphs: [
          'Most popular online PDF sites operate on the same cloud pipeline: you select a document, your browser uploads the full file over HTTPS to a remote server, a backend queue modifies it, and you download the converted output. Even when the provider has honest security practices, your unencrypted document spends seconds to minutes on third-party infrastructure, passes through temporary storage buckets, and may be retained in backups or abuse-monitoring logs.',
          'For public brochures that risk is small. For employment contracts, national ID scans, tax filings, medical lab results, legal exhibits, or bank statements, uploading the file at all can violate workplace policies, NDA agreements, or data-minimization rules.',
        ],
      },
      {
        id: 'how-local-works',
        heading: 'What happens inside your browser instead',
        paragraphs: [
          'Modern browsers are full application runtimes. PDF Editor Asia delivers static HTML, JavaScript, and WebAssembly assets to your browser once; after that, every PDF operation executes directly on your own CPU and RAM.',
          'Merging, splitting, page reordering, watermarking, page numbering, form filling, and AES-256 encryption run directly in JavaScript and WebAssembly. Visual rendering for thumbnails, Edit Text inspection, and interactive signing uses PDF.js inside local Web Workers. Even heavier tasks — optical character recognition (Tesseract), neural text-to-speech (Kokoro), speech recognition (Whisper), and AI summarization (Qwen3 via WebGPU) — execute locally without sending document text to an external API.',
        ],
        bullets: [
          'Zero document uploads: closing or refreshing the tab clears the file from browser memory.',
          'No account database: there is no user profile linking your identity to the documents you process.',
          'Instant start with zero queue latency: processing starts immediately without waiting for an upload progress bar.',
          'Works offline after load: once assets are cached, core PDF tools continue working even if your internet drops.',
        ],
      },
      {
        id: 'verify-yourself',
        heading: 'How to verify zero-upload privacy in 30 seconds',
        paragraphs: [
          'You never have to take a privacy promise on faith. Every modern desktop browser includes Developer Tools that let you observe every network request a page makes in real time.',
        ],
        bullets: [
          'Open a tool such as Merge PDF or Protect PDF, then press F12 (or Cmd+Option+I on macOS) and switch to the Network tab.',
          'Clear the log, drop a PDF onto the page, run the tool, and download the result.',
          'Watch the Method column: you will see zero outbound POST/PUT requests carrying your file. You can even switch your browser to Offline mode after the page loads and run Merge, Split, Organize, Protect, or Edit PDF with Wi-Fi completely turned off.',
        ],
      },
      {
        id: 'comparison',
        heading: 'Cloud PDF tools vs. browser-local PDF tools',
        paragraphs: [
          'Both architectures have trade-offs. Understanding where each excels helps you pick the right tool for each document.',
        ],
        table: {
          headers: ['Criteria', 'Cloud-upload PDF sites', 'Browser-local tools (PDF Editor Asia)'],
          rows: [
            ['File leaves device', 'Yes — uploaded to remote servers', 'Never — stays in browser RAM'],
            ['Works offline', 'No', 'Yes (once page assets are cached)'],
            ['Upload wait time', 'Depends on connection speed', 'Zero upload wait'],
            ['Confidential contracts / IDs', 'Requires trusting vendor retention policy', 'Safe by architecture'],
            ['Shared team cloud storage', 'Built-in hosted links', 'Optional opt-in to your own Google Drive (Notes)'],
          ],
        },
      },
      {
        id: 'local-storage-note',
        heading: 'Understanding local draft recovery and optional Drive sync',
        paragraphs: [
          'In the interactive PDF Editor and Sign PDF tools, your active session is temporarily cached in your own browser’s IndexedDB storage so an accidental tab refresh does not discard annotations. That cache lives strictly on your device and disappears once you download the finished file or clear site data.',
          'The only optional cloud connection on the entire site is Google Drive backup inside Handwritten Notes. It stays disconnected unless you explicitly click Connect Google Drive, requests only the narrow drive.file scope (meaning it can only access files it creates inside its own folder), and writes directly to your personal Drive rather than to any server operated by us.',
        ],
      },
    ],
    takeaway:
      'When a PDF tool processes files locally in your browser, privacy is enforced by architecture rather than by a retention countdown timer. Use browser DevTools or offline mode anytime to confirm zero document uploads.',
  },
  {
    slug: 'edit-pdf-text-keep-original-fonts',
    title: 'How to Edit Text in a PDF Without Losing Original Fonts or Layout',
    seoTitle: 'Edit PDF Text Without Breaking Original Fonts — Practical Guide',
    description:
      'Why editing existing PDF text often ruins typography, how embedded font preservation works, and practical tips for clean edits, whiteout fixes, and printing.',
    category: 'Editing & Typography',
    publishedAt: '2027-01-02',
    updatedAt: '2027-01-02',
    readingTime: '5 min read',
    summary:
      'A practical walkthrough of in-place PDF text editing: preserving embedded fonts, knowing when to switch fonts intentionally, and avoiding common layout shifts.',
    relatedTools: ['edit-pdf', 'sign-pdf', 'fill-pdf-forms', 'pdf-to-word'],
    sections: [
      {
        id: 'why-pdf-editing-is-hard',
        heading: 'Why editing text in a PDF is trickier than in Word',
        paragraphs: [
          'A PDF is not a flowing word-processor document — it is a fixed-page description format. Every line of text is positioned by exact coordinates and often stored inside an embedded subset font that contains only the glyphs used when the original document was exported.',
          'Many online editors ignore embedded fonts completely and paint a generic Helvetica or Arial box on top of the original word. The result looks immediately patched: mismatched letter shapes, wrong stroke thickness, uneven baselines, and jarring visual contrast on resumes, brochures, and official forms.',
        ],
      },
      {
        id: 'how-font-preservation-works',
        heading: 'How original-font preservation works in Edit Text',
        paragraphs: [
          'When you open a PDF in our Edit PDF tool and click an existing text line, the editor inspects the PDF’s internal font dictionary — including composite CID / DescendantFonts used by modern documents — and extracts the embedded font program directly from the file.',
          'As long as your replacement uses characters available in that font, the editor re-embeds the PDF’s own font program automatically. At the same time, you see a live WYSIWYG preview of font family, weight (Regular, Bold, Black), italic style, size, and color before committing.',
        ],
        bullets: [
          'Fixing typos, dates, prices, or numbers while leaving font family, weight, and style untouched automatically keeps the original PDF font.',
          'Intentionally changing the font family (for example switching a serif paragraph to Inter, Roboto, or Noto Sans), toggling Bold/Italic, or inserting characters missing from a small font subset seamlessly switches to a clean webfont and embeds it into the exported PDF.',
          'Clicking the color swatch lets you match brand colors or highlight corrections with a full custom color picker.',
        ],
      },
      {
        id: 'practical-tips',
        heading: 'Practical tips for clean, print-ready PDF edits',
        paragraphs: [
          'Following a few simple habits keeps edited documents indistinguishable from the original source export:',
        ],
        bullets: [
          'Keep replacement text close to the original character width when editing inside narrow table cells or multi-column layouts, because PDFs do not automatically reflow surrounding columns.',
          'Use the Eraser / Whiteout tool for quick visual corrections on scanned images where no underlying text layer exists — or cover a region with a matching background rectangle and add a fresh Text box.',
          'For confidential removals (account numbers, names, addresses), always use the Redact tool instead of a black rectangle so underlying text or pixels are permanently destroyed rather than merely hidden.',
          'Use the toolbar Print button when you need paper copies immediately: it flattens your current edits into a local PDF and opens your browser’s print dialog without saving temporary clutter.',
        ],
      },
      {
        id: 'edit-vs-word-vs-forms',
        heading: 'When to use Edit PDF vs. Fill PDF Forms vs. PDF to Word',
        paragraphs: [
          'Choose the right workflow for the type of change you need so you spend the least effort and keep formatting intact.',
        ],
        table: {
          headers: ['Task', 'Best tool', 'Why'],
          rows: [
            ['Fix a date, price, typo, or add signature/stamp', 'Edit PDF', 'Preserves layout & original embedded fonts'],
            ['Complete an interactive AcroForm application or tax PDF', 'Fill PDF Forms', 'Writes directly into native form fields with optional flattening'],
            ['Rewrite multiple paragraphs or restructure long text', 'PDF to Word', 'Converts text into a flowing .docx document for major rewrites'],
            ['Make a scanned image PDF editable first', 'OCR PDF', 'Adds a real selectable text layer over scanned pages'],
          ],
        },
      },
    ],
    takeaway:
      'Keep font family, weight, and style unchanged when making quick in-place corrections to preserve the PDF’s native embedded font — and switch fonts intentionally whenever you need new scripts or styling.',
  },
  {
    slug: 'pdf-security-aes256-vs-post-quantum',
    title: 'AES-256 Passwords vs. Post-Quantum ML-KEM (.pqc): Choosing the Right PDF Encryption',
    seoTitle: 'PDF Security Guide: AES-256 Passwords vs. Post-Quantum ML-KEM (.pqc)',
    description:
      'Compare standard PDF AES-256 password protection with hybrid post-quantum ML-KEM (.pqc) encryption so you choose the right security level for every document.',
    category: 'Security & Cryptography',
    publishedAt: '2027-01-02',
    updatedAt: '2027-01-02',
    readingTime: '6 min read',
    summary:
      'When standard AES-256 PDF passwords are ideal for everyday compatibility, and when long-term sensitive archives call for NIST post-quantum ML-KEM / X-Wing encryption.',
    relatedTools: ['post-quantum-encryption', 'protect-pdf', 'unlock-pdf'],
    sections: [
      {
        id: 'two-threat-models',
        heading: 'Two very different document security needs',
        paragraphs: [
          'Not every confidential PDF has the same threat model or compatibility requirement. Sending a monthly invoice to an accountant who opens attachments in Adobe Reader or Apple Preview calls for universal PDF compatibility. Archiving legal records, medical research, intellectual property, or personal identity records meant to remain private for 10 to 30 years raises a second challenge: "harvest now, decrypt later."',
          'Understanding how standard PDF encryption and post-quantum encryption differ lets you pick the exact right tool in seconds.',
        ],
      },
      {
        id: 'aes256-standard',
        heading: 'Standard PDF password protection (AES-256)',
        paragraphs: [
          'Our Protect PDF tool encrypts documents with AES-256 directly inside your browser using client-side WebCrypto and PDF encryption routines. Because neither the document nor the password ever leaves your device, you eliminate the biggest flaw of cloud password tools.',
        ],
        bullets: [
          'Opens natively in every major PDF reader: Adobe Acrobat, Chrome, Safari, Firefox, Edge, macOS Preview, iOS Files, and Android viewers.',
          'Supports granular permission controls — restrict printing, text copying, or document modification independently of the open password.',
          'Security depends heavily on password strength: use a random passphrase of 14+ characters rather than short dictionary words, because offline password guessing is always possible once someone holds the encrypted file.',
        ],
      },
      {
        id: 'post-quantum',
        heading: 'Post-Quantum PDF encryption (ML-KEM & Hybrid X-Wing .pqc)',
        paragraphs: [
          'Classical public-key algorithms such as RSA and elliptic-curve Diffie-Hellman (ECDH/X25519) are vulnerable to a sufficiently large future cryptographically relevant quantum computer running Shor’s algorithm. Even though such machines do not exist at scale today, adversaries can intercept encrypted archives now and store them until decryption becomes feasible.',
          'Our Post-Quantum Encryption tool implements NIST-standardized ML-KEM (formerly Kyber) at 768-bit and 1024-bit security levels, plus the hybrid X-Wing construction (combining ML-KEM-768 with classical X25519 so security holds even if either primitive were ever weakened). The derived shared secret encrypts your PDF with authenticated encryption inside a self-describing .pqc envelope — entirely locally in your browser.',
        ],
      },
      {
        id: 'comparison-table',
        heading: 'Side-by-side comparison',
        paragraphs: [
          'Use this quick reference when deciding between Protect PDF and Post-Quantum Encryption:',
        ],
        table: {
          headers: ['Feature', 'Protect PDF (AES-256)', 'Post-Quantum (.pqc)'],
          rows: [
            ['Opens directly in Adobe / Chrome', 'Yes (with password)', 'Requires Post-Quantum Decrypt tool + private key'],
            ['Key exchange', 'Password-derived key', 'ML-KEM-768 / ML-KEM-1024 / Hybrid X-Wing'],
            ['Harvest-now-decrypt-later defense', 'Relies on passphrase entropy', 'Post-quantum public-key security'],
            ['Sharing workflow', 'Share password out-of-band', 'Share public key openly; keep private key secret'],
            ['Processing location', '100% browser-local', '100% browser-local'],
          ],
        },
      },
      {
        id: 'removing-passwords',
        heading: 'Managing your own protected documents safely',
        paragraphs: [
          'If you need to remove a password from a document you own (for example, before merging or splitting pages), use Unlock PDF with the known password to create a clean unlocked copy locally. Always keep backups of original files and store ML-KEM private keys in a reputable password manager — encrypted data cannot be recovered if a private key is lost.',
        ],
      },
    ],
    takeaway:
      'Use AES-256 Protect PDF whenever recipients need to open the file directly in standard PDF viewers; choose Post-Quantum ML-KEM / X-Wing (.pqc) for high-sensitivity archives that need long-term quantum resistance and public-key sharing.',
  },
  {
    slug: 'scanned-pdf-ocr-and-compression',
    title: 'Making Scanned PDFs Searchable & Email-Ready: Practical OCR and Compression Guide',
    seoTitle: 'Scanned PDFs: Practical OCR Text Recognition & Compression Guide',
    description:
      'Turn bulky image-only scans into compact, searchable PDFs or editable Word and Excel files — plus how to listen to or summarize scanned documents.',
    category: 'Scanning & OCR',
    publishedAt: '2027-01-02',
    updatedAt: '2027-01-02',
    readingTime: '5 min read',
    summary:
      'Why scanned PDFs are huge and unsearchable, what order to run OCR vs. compression, and how to unlock Word, Excel, Voice, and AI Summaries from paper scans.',
    relatedTools: ['ocr-pdf', 'compress-pdf', 'pdf-to-word', 'pdf-to-jpg'],
    sections: [
      {
        id: 'anatomy-of-a-scan',
        heading: 'Why scanned PDFs cannot be searched or copied',
        paragraphs: [
          'When an office scanner or phone camera creates a PDF, each page is saved as a flat raster photograph (JPEG or PNG) wrapped inside a PDF container. Your computer sees millions of colored pixels rather than letters or numbers.',
          'That causes three immediate headaches: Ctrl+F finds nothing, you cannot highlight or copy quotes, and converters like PDF to Word, PDF to Excel, PDF to Speech, and Summarize PDF have no text layer to read.',
        ],
      },
      {
        id: 'how-local-ocr-works',
        heading: 'How browser-local OCR adds an invisible text layer',
        paragraphs: [
          'Our OCR PDF tool uses self-hosted Tesseract recognition models running inside your browser — with zero external cloud API calls and support for English, Burmese, Spanish, German, Russian, Hindi, Chinese, Japanese, and additional languages.',
          'Instead of replacing the visual page with messy plain text, OCR aligns every recognized word directly over its original position as an invisible selectable text layer. Visually, the page looks identical to your original scan; functionally, it behaves like a native digital PDF.',
        ],
        bullets: [
          'Fast-path detection: if a PDF already contains a real embedded text layer, the tool tells you immediately instead of wasting time re-running OCR.',
          'Multilingual scripts: selecting the right document language before starting significantly improves accuracy on accents, diacritics, and non-Latin scripts.',
          'Sharp scans matter: 200–300 DPI upright scans produce dramatically higher recognition accuracy than blurry, skewed phone snapshots.',
        ],
      },
      {
        id: 'right-order',
        heading: 'The optimal workflow order: Organize → OCR → Compress',
        paragraphs: [
          'Running operations in the right sequence improves both recognition accuracy and final file size:',
        ],
        bullets: [
          '1. Fix orientation & remove blank pages first in Organize PDF (upright text is much easier for OCR engines to read accurately).',
          '2. Run OCR PDF while images are still at their original crisp resolution — compressing aggressively before OCR can blur small characters like 1/l, 0/O, or decimal points.',
          '3. Run Compress PDF last if you need to fit under a strict email or government portal upload limit (Balanced keeps crisp readability; Strong or Extreme maximizes savings on photo-heavy scans).',
        ],
      },
      {
        id: 'next-steps',
        heading: 'What you can do once your scan has a text layer',
        paragraphs: [
          'After downloading your OCR-processed PDF, every text-powered tool on PDF Editor Asia works immediately on it:',
        ],
        table: {
          headers: ['Goal', 'Next tool', 'Output'],
          rows: [
            ['Edit text & paragraphs', 'PDF to Word', 'Editable .docx document'],
            ['Analyze financial tables', 'PDF to Excel', 'Structured .xlsx spreadsheet'],
            ['Listen on the go', 'PDF to Speech', 'Natural AI-narrated MP3 audio'],
            ['Extract key points quickly', 'Summarize PDF', 'Concise paragraph or bullet summary'],
          ],
        },
      },
    ],
    takeaway:
      'Rotate crooked pages first, run OCR PDF at full scan resolution to embed a searchable text layer, and run Compress PDF last when you need a smaller attachment.',
  },
  {
    slug: 'fill-and-flatten-pdf-forms',
    title: 'Interactive AcroForm PDFs vs. Flattened Forms: Filling, Signing & Submitting Safely',
    seoTitle: 'Fill & Flatten PDF Forms Safely — AcroForm Practical Guide',
    description:
      'Understand how interactive PDF AcroForms work, why checkboxes sometimes disappear in third-party viewers, and when to flatten a filled PDF before emailing.',
    category: 'Forms & Signatures',
    publishedAt: '2027-01-02',
    updatedAt: '2027-01-02',
    readingTime: '5 min read',
    summary:
      'A clear explanation of native PDF AcroForm fields, why flattening prevents broken checkboxes on Mac/mobile viewers, and how to handle non-interactive flat forms.',
    relatedTools: ['fill-pdf-forms', 'sign-pdf', 'edit-pdf', 'protect-pdf'],
    sections: [
      {
        id: 'interactive-vs-flat',
        heading: 'Interactive AcroForm PDFs vs. flat static PDFs',
        paragraphs: [
          'PDF forms fall into two categories. An interactive AcroForm PDF contains structured field definitions — text boxes, multiline areas, checkboxes, radio button groups, and dropdown lists — placed on top of the page layout. You can click straight into each field, tab between inputs, and toggle checkboxes cleanly.',
          'A flat PDF (such as a scanned paper form or a Word document exported without form controls) looks like a form visually, with blank lines and boxes, but contains zero interactive field annotations inside the file.',
        ],
      },
      {
        id: 'why-flatten',
        heading: 'Why filled PDF forms sometimes look blank — and how flattening fixes it',
        paragraphs: [
          'One of the most frustrating PDF quirks happens when you fill out an application form, email it, and the recipient replies that half the checkboxes or text boxes look empty in macOS Preview, iOS Mail, or Chrome’s built-in viewer.',
          'This happens because interactive PDF viewers are responsible for regenerating visual "appearances" for AcroForm widgets on the fly, and different viewers interpret field flags slightly differently.',
        ],
        bullets: [
          'Keep Flatten OFF while saving a draft copy you still want to edit later.',
          'Turn Flatten ON before submitting a final application, visa form, school registration, or tax document.',
          'Flattening draws every text value, checked box, radio choice, and dropdown selection permanently into the page content stream and removes the editable widgets — guaranteeing identical rendering across Windows, macOS, Linux, iOS, Android, and printouts.',
        ],
      },
      {
        id: 'privacy-for-forms',
        heading: 'Why sensitive forms should never be uploaded to cloud form fillers',
        paragraphs: [
          'Government applications, HR onboarding forms, medical intake sheets, and tax PDFs routinely ask for full legal names, home addresses, dates of birth, identification numbers, and banking details. Uploading those forms to an online form-filling server exposes an entire identity profile in one file.',
          'Our Fill PDF Forms tool inspects the PDF structure locally in your browser, groups fields by page with a quick search filter for long forms, lets you clear and start over anytime, and writes your values and optional flattening entirely on your own device.',
        ],
      },
      {
        id: 'when-no-fields',
        heading: 'What to do when a PDF has no interactive fields',
        paragraphs: [
          'If you upload a PDF and Fill PDF Forms reports that it contains no interactive AcroForm fields, you have not hit a dead end — use the direct "Open in Edit PDF" link right on the page.',
          'In Edit PDF, you can place clean text boxes aligned to every blank line, add checkmarks with the drawing pen or text tool, place your signature with Sign PDF, and print or download the completed form immediately.',
        ],
      },
    ],
    takeaway:
      'Keep an editable copy with flattening off while reviewing your entries, then export a flattened final PDF before emailing or submitting so every checkbox and text field renders reliably on any viewer.',
  },
];

export function getGuide(slug: string): GuideArticle | undefined {
  return GUIDES.find((g) => g.slug === slug);
}

export function guidesForTool(toolSlug: string): GuideArticle[] {
  const direct = GUIDES.filter((g) => g.relatedTools.includes(toolSlug));
  return direct.length > 0 ? direct : GUIDES.slice(0, 2);
}
