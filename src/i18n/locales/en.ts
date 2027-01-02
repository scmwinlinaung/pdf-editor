/**
 * English strings — the source of truth for the dictionary shape.
 * `Dictionary` is derived from this object, and `my.ts` is typed as
 * DeepPartial<Dictionary>: any key left out there falls back to English.
 *
 * Phase 1 scope: chrome only (header, menu, footer, homepage, shared tool
 * UI, consent banner). Per-tool registry content (names, taglines, FAQs,
 * how-to) and the notes app stay English.
 */
export const en = {
  common: {
    tryAgain: 'Try again',
    cancel: 'Cancel',
    download: 'Download',
    downloadAllZip: 'Download all (.zip)',
    zipping: 'Zipping…',
    processAnother: 'Process another file',
    workingOnFile: 'Working on your file…',
    done: 'Done!',
    process: 'Process',
    copy: 'Copy',
    resultMeta: '{count} file(s) · {size} total',
    processedOnDevice: 'Processed on your device — nothing was uploaded.',
    notes: 'Notes',
    guides: 'Guides',
    about: 'About',
  },
  header: {
    privacyBadge: '100% private — files stay on your device',
  },
  menu: {
    allTools: 'All tools',
    openMenu: 'Open menu',
    closeMenu: 'Close menu',
    about: 'About',
    privacy: 'Privacy',
    filesNeverLeave: 'Files never leave your device',
  },
  categories: {
    organize: 'Split & Merge',
    convert: 'Convert',
    optimize: 'Optimize',
    edit: 'Edit & Sign',
    secure: 'Security',
  },
  footer: {
    tagline: 'Every PDF tool you need — 100% free, 100% private, running directly in your browser.',
    browserPromise: 'Every tool works 100% in your browser — your files are never uploaded.',
    handwrittenNotes: 'Handwritten Notes',
    company: 'Resources',
    guides: 'PDF Guides',
    contact: 'Contact',
    changelog: 'Changelog',
    privacyPolicy: 'Privacy Policy',
    termsOfService: 'Terms of Service',
    freeForever: 'Free forever. No signup. No uploads.',
  },
  home: {
    heroBadge: 'Your files never leave your device',
    heroTitle: '100% free, private, AI-powered PDF editor —',
    heroTitleHighlight: 'edit and master your PDFs easily, quickly, securely',
    heroSubtitle:
      '{count} free tools to merge, split, compress, convert, OCR, sign, edit, and protect PDF documents — with AI narration and voice commands built in. Everything runs 100% in your browser, so your files stay private.',
    toolsHeading: 'All PDF tools',
    toolsSub: 'Every tool is free, unlimited, and private — pick what you need.',
    voiceHeading: 'PDF to voice, voice to PDF',
    voiceSub:
      'Two tools you will not find anywhere else with this level of privacy — both run 100% in your browser.',
    voiceTtsTitle: 'Convert PDF to voice',
    voiceTtsText:
      'Turn any document into natural spoken audio. Six AI voices, adjustable speed, and a downloadable MP3 — generated on your device.',
    voiceSttTitle: 'Turn voice into PDF',
    voiceSttText:
      'Record your voice or drop in an audio file and get a tidy transcript PDF — speech recognition runs entirely on your device.',
    howHeading: 'How it works',
    whyHeading: 'Why choose PDF Editor Asia',
    guidesHeading: 'In-depth PDF guides',
    guidesSub: 'Original technical walkthroughs on browser-local privacy, typography preservation, encryption, OCR, and PDF forms.',
    guidesAllLink: 'Browse all guides →',
    faqTitle: 'Frequently asked questions',
    steps: [
      {
        title: '1. Drop your file',
        text: 'Drag a PDF into any tool or pick one from your device. Nothing is uploaded — the file opens directly in your browser.',
      },
      {
        title: '2. Edit & master it',
        text: 'Merge, split, compress, sign, edit, protect — choose your tool and adjust the options to fit the job.',
      },
      {
        title: '3. Download instantly',
        text: 'Your finished file is generated on your device and saves immediately. No waiting queue, no email links.',
      },
    ],
    why: [
      {
        title: 'Secure & private by design',
        text: 'Files are processed on your device — there is no server to upload to. Secure PDF editing, safe even for confidential documents.',
      },
      {
        title: 'Free forever',
        text: 'All {count} tools, unlimited use, full-quality output. No premium tier hiding the features you need.',
      },
      {
        title: 'No signup',
        text: 'No account, no email, no installation. Open a tool and start working immediately.',
      },
      {
        title: 'Fast',
        text: 'No upload wait. Processing starts the moment your file is dropped and runs at your device speed.',
      },
      {
        title: 'Works anywhere',
        text: 'Runs in every modern browser — desktop, tablet, or phone. Once the page is loaded, even a flaky connection cannot interrupt your work.',
      },
    ],
    faqs: [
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
        a: 'Merge, split, and organize pages, compress file sizes, convert PDFs to Word and Excel or images and back, add passwords or remove them, encrypt files with post-quantum cryptography, sign documents, edit text and images, add watermarks, insert page numbers, make scanned PDFs searchable with OCR, turn PDFs and text files into voice with AI narration, and turn voice recordings into PDF transcripts — {count} tools in total.',
      },
      {
        q: 'Is it safe for confidential documents?',
        a: 'Yes. Because processing happens entirely on your device, contracts, medical records, and financial documents never leave your computer. It is as private as opening the file on your desktop.',
      },
      {
        q: 'Does it work on mobile?',
        a: 'Yes. The tools work in any modern browser on Android, iPhone, iPad, and desktop computers.',
      },
    ],
  },
  homeDropzone: {
    aria: 'Drop a PDF file or click to browse',
    title: 'Drop your PDF here or click to browse',
    meta: 'Up to 100 MB per file · processed on your device',
    notPdf: 'Please choose a PDF file. For images, use the JPG to PDF tool.',
    chooseTool: 'Choose a tool',
    close: 'Close',
    chooseWhat: 'Choose what you want to do',
    staysOnDevice: 'Your file stays on this device — nothing is uploaded.',
    combinePrompt: 'Want to combine files instead?',
    goToMerge: 'Go to Merge PDF',
  },
  fileList: {
    addMore: 'Add more files',
    clearAll: 'Clear all',
    moveUp: 'Move up',
    moveDown: 'Move down',
    remove: 'Remove',
    filesCount: '{count} file(s)',
    pagesCount: '{count} page(s)',
    dropPrompt: 'Drop files here or click to browse',
    reorderHint: 'Drag to reorder or use the arrow buttons.',
    selectedAria: 'Selected files',
    willBeFirst: 'will be first',
    removeFile: 'Remove {name}',
  },
  pageThumbs: {
    selectAll: 'Select all',
    deselectAll: 'Deselect all',
    rotateLeft: 'Rotate 90° left',
    rotateRight: 'Rotate 90° right',
    moveLeft: 'Move left',
    moveRight: 'Move right',
    duplicate: 'Duplicate',
    delete: 'Delete',
    restore: 'Restore',
    pageLabel: 'Page {num}',
    selectedCount: '{count} selected',
    loadingPages: 'Rendering page previews…',
    previewFailed: 'Preview unavailable',
    openError: 'Could not open this PDF',
    pageCountOne: '{count} page · drag, use arrows, or press Alt+←/→ to reorder',
    pageCountMany: '{count} pages · drag, use arrows, or press Alt+←/→ to reorder',
    undo: 'Undo',
    pagesAria: 'Pages',
    pageAlt: 'Page {n}',
    moveLeftAria: 'Move page {n} left',
    moveLeftTitle: 'Move left (Alt+←)',
    moveRightAria: 'Move page {n} right',
    moveRightTitle: 'Move right (Alt+→)',
    rotateAria: 'Rotate page {n}',
    deleteAria: 'Delete page {n}',
    hint: 'Drag pages, tap arrows, or focus a page and press Alt+←/→ to reorder · hover for rotate and delete',
  },
  toolShell: {
    compatibilityLabel: 'Compatibility & output:',
    relatedGuides: 'Related PDF guides',
    allGuides: 'All guides →',
  },
  dropzone: {
    aria: 'Drop files here or click to browse',
    titleSingle: 'Drop a file here or click to browse',
    titleMultiple: 'Drop files here or click to browse',
    meta: '{exts} · up to {size} per file',
    metaMultiple: '{exts} · up to {size} per file · select several at once',
  },
  errors: {
    selectAtLeast: 'Select at least {count} file(s) first',
    tooManyFiles: 'You can process up to {count} files here',
    pdfEncrypted:
      'This PDF is password-protected. Remove the password first — it only takes a second.',
    wrongPassword: 'Wrong password',
    generic: 'Something went wrong while processing your file.',
  },
  consent: {
    dialogLabel: 'Cookie consent',
    title: 'About cookies on this site',
    body: 'Your files never leave your device. We use cookies for anonymous usage analytics (Google Analytics) and advertising (Google AdSense); you can accept them, reject them, or pick individually.',
    privacyPolicy: 'Privacy Policy',
    acceptAll: 'Accept all',
    rejectNonEssential: 'Reject non-essential',
    manage: 'Manage',
    saveChoices: 'Save choices',
    manageIntro:
      'Your documents are always processed on your device — cookies are only used for advertising and anonymous usage analytics. Choose what you allow:',
    essential: 'Essential',
    essentialDesc: 'Always on — keeps the tools working',
    required: 'Required',
    analytics: 'Usage analytics',
    analyticsDesc: 'Anonymous Google Analytics visit stats that help us improve the tools',
    personalizedAds: 'Personalized ads',
    personalizedAdsDesc: 'Allows Google to show more relevant advertising',
  },
  privacyNote:
    '100% private: this tool runs entirely in your browser. Your file is never uploaded to any server.',
  language: {
    label: 'Language',
    en: 'EN',
    my: 'မြန်မာ',
    es: 'ES',
    de: 'DE',
    ru: 'RU',
    hi: 'हिन्दी',
    zh: '中文',
    ja: '日本語',
  },
} as const;

export type Dictionary = typeof en;
