import type { ToolCategory, ToolConfig } from './tools/types';
import { CATEGORY_ORDER } from './tools/types';

export type { ToolCategory, ToolConfig, Faq } from './tools/types';
export { CATEGORY_LABELS, CATEGORY_ORDER } from './tools/types';

/**
 * The single source of truth for every tool on the site.
 * Header menu, footer links, homepage grid, sitemap, per-page metadata
 * and JSON-LD all derive from this registry.
 */
export const TOOLS: ToolConfig[] = [
  {
    slug: 'merge-pdf',
    name: 'Merge PDF',
    h1: 'Merge PDF files online',
    tagline: 'Combine multiple PDFs into one document — in your order, in seconds.',
    metaDescription:
      'Merge PDF files online for free. Combine multiple PDFs into a single document right in your browser — no upload, no signup, files never leave your device.',
    seoTitle: 'Merge PDF Files Online Free — Combine PDFs Securely',
    keywords: ['merge pdf', 'combine pdf files', 'pdf joiner', 'combine pdfs into one', 'merge pdf files online'],
    intro: {
      heading: 'A free way to merge PDF files — securely, in your browser',
      paragraphs: [
        'Merging PDF files online usually means trusting a stranger’s server with your documents. Here, combining PDFs works differently: the joiner runs entirely inside your browser, so your files are merged locally on your device and never uploaded. That makes it a secure choice even for contracts, invoices, and confidential reports.',
        'Need to combine PDFs into one document in a specific order? Drag the files into place, click Merge PDF, and download the result instantly. Pages are copied losslessly, so text stays selectable and images keep their original quality.',
      ],
    },
    icon: 'combine',
    category: 'organize',
    accept: 'application/pdf',
    extensions: ['.pdf'],
    minFiles: 2,
    maxFiles: 20,
    maxFileMb: 100,
    reorderable: true,
    faqs: [
      {
        q: 'How many PDF files can I merge at once?',
        a: 'You can merge up to 20 PDFs in a single job. Drag files into the dropzone or click to select them, then arrange them in the exact order you want before merging.',
      },
      {
        q: 'Is there a file size limit?',
        a: 'Each file can be up to 100 MB. Because merging happens locally in your browser, very large files still work — the only limit is your device memory.',
      },
      {
        q: 'Will merging affect the quality of my PDF?',
        a: 'No. Pages are copied byte-for-byte into the new document, so text stays selectable, images keep their resolution, and links keep working.',
      },
      {
        q: 'Can I control the order of the pages?',
        a: 'Yes. Files are merged in the order shown in the list, and you can drag to reorder them before merging.',
      },
      {
        q: 'Are my files uploaded to a server?',
        a: 'Never. PDF Editor Asia does all processing inside your browser. Your documents never leave your device, which makes it safe even for confidential files.',
      },
    ],
    howTo: [
      'Select or drag two or more PDF files into the dropzone.',
      'Drag the files to arrange them in the order you want them merged.',
      'Click Merge PDF and download your combined document.',
    ],
    related: ['split-pdf', 'organize-pdf', 'compress-pdf'],
  },
  {
    slug: 'split-pdf',
    name: 'Split PDF',
    h1: 'Split a PDF online',
    tagline: 'Extract specific pages or split a PDF into single pages.',
    metaDescription:
      'Split PDF files online for free. Extract page ranges or split every page into its own file — all locally in your browser, nothing is uploaded.',
    seoTitle: 'Split PDF Online Free — Extract Pages Securely',
    keywords: ['split pdf', 'extract pages from pdf', 'pdf splitter', 'separate pdf pages', 'split pdf online free'],
    intro: {
      heading: 'Split a PDF securely — without uploading it anywhere',
      paragraphs: [
        'Most PDF splitters ask you to upload your document first. This one extracts pages right on your device: the split runs in your browser, so sensitive files — contracts, medical records, financial statements — never leave your computer.',
        'Pull out a page range with Extract pages (for example 1-3,5,8-10), or split every page into its own file and receive them bundled as a ZIP. Splitting is lossless, so extracted pages keep their exact original quality.',
      ],
    },
    icon: 'scissors',
    category: 'organize',
    accept: 'application/pdf',
    extensions: ['.pdf'],
    minFiles: 1,
    maxFiles: 1,
    maxFileMb: 100,
    reorderable: false,
    faqs: [
      {
        q: 'How do I extract specific pages from a PDF?',
        a: 'Choose "Extract pages" and enter the pages you want, for example 1-3,5,8-10. You will get a single PDF containing just those pages in that order.',
      },
      {
        q: 'What does "Split every page" do?',
        a: 'It creates a separate PDF file for every page in the document — a 30-page PDF becomes 30 single-page PDFs, delivered together in a convenient ZIP file.',
      },
      {
        q: 'Does splitting damage or re-compress my PDF?',
        a: 'No. Pages are copied losslessly into the new files. Text, images, and vector graphics are preserved exactly as they were.',
      },
      {
        q: 'Can I split a password-protected PDF?',
        a: 'You need to unlock it first. Use our free Unlock PDF tool to remove the password (you must know it), then split the file here.',
      },
      {
        q: 'Is it safe to split confidential documents?',
        a: 'Yes. Splitting runs entirely in your browser — the file is never sent anywhere, so contracts, medical records, and financial documents stay private.',
      },
    ],
    howTo: [
      'Select the PDF you want to split.',
      'Choose to extract specific page ranges or split every page into its own file.',
      'Click Split PDF and download the result — multiple files arrive as a ZIP.',
    ],
    related: ['merge-pdf', 'organize-pdf', 'pdf-to-jpg'],
  },
  {
    slug: 'organize-pdf',
    name: 'Organize PDF',
    h1: 'Organize PDF pages',
    tagline: 'Reorder, rotate, and delete pages with a visual page overview.',
    metaDescription:
      'Organize PDF pages online. Visually reorder, rotate, and delete pages in your PDF — free, instant, and 100% private in your browser.',
    seoTitle: 'Organize PDF Pages Online — Reorder, Rotate & Delete',
    keywords: ['organize pdf', 'reorder pdf pages', 'rotate pdf pages', 'delete pages from pdf', 'rearrange pdf pages'],
    intro: {
      heading: 'Reorder, rotate, and delete PDF pages — visually and privately',
      paragraphs: [
        'See every page as a thumbnail, then rearrange PDF pages by dragging, rotate sideways scans with one click, and delete the pages you no longer need — all with a live visual overview.',
        'Because organizing happens locally in your browser, it is a secure way to rework confidential documents. Only the page order, rotation, or presence changes — the content of every page is untouched.',
      ],
    },
    icon: 'layout-grid',
    category: 'organize',
    accept: 'application/pdf',
    extensions: ['.pdf'],
    minFiles: 1,
    maxFiles: 1,
    maxFileMb: 100,
    reorderable: false,
    faqs: [
      {
        q: 'How do I reorder pages in a PDF?',
        a: 'After loading your PDF you will see a thumbnail of every page. Drag any page to a new position, then download the rearranged document.',
      },
      {
        q: 'Can I rotate individual pages?',
        a: 'Yes. Each thumbnail has a rotate button that turns the page 90° per click, so you can fix scans that came in sideways or upside down.',
      },
      {
        q: 'How do I delete pages I do not need?',
        a: 'Hover over a page thumbnail and click the delete button. Deleted pages can be restored with undo before you save.',
      },
      {
        q: 'Does organizing change the content of my pages?',
        a: 'No. Page content is untouched — only the page order, rotation, or presence in the final document changes.',
      },
    ],
    howTo: [
      'Select the PDF you want to organize.',
      'Drag to reorder pages, rotate sideways scans, or delete pages you do not need.',
      'Click Apply and download your reorganized PDF.',
    ],
    related: ['split-pdf', 'merge-pdf', 'compress-pdf'],
  },
  {
    slug: 'compress-pdf',
    name: 'Compress PDF',
    h1: 'Compress PDF online',
    tagline: 'Shrink PDF file size while keeping documents sharp and readable.',
    metaDescription:
      'Compress PDF files online for free. Reduce PDF file size with quality presets — processed entirely in your browser, no uploads required.',
    seoTitle: 'Compress PDF Online Free — Reduce PDF File Size',
    keywords: ['compress pdf', 'reduce pdf file size', 'make pdf smaller', 'shrink pdf', 'pdf compressor'],
    intro: {
      heading: 'Reduce PDF file size — free, fast, and without uploads',
      paragraphs: [
        'Email rejecting your attachment? This PDF compressor reduces file size right in your browser — there is no upload step, so even large or confidential documents can be shrunk securely on your own device.',
        'Choose how hard to squeeze: Lossless mode re-saves the file without touching content, while Light, Balanced, and Strong modes re-render pages at different resolutions. Scanned documents often shrink by 50–90%.',
      ],
    },
    icon: 'minimize-2',
    category: 'optimize',
    accept: 'application/pdf',
    extensions: ['.pdf'],
    minFiles: 1,
    maxFiles: 1,
    maxFileMb: 100,
    reorderable: false,
    faqs: [
      {
        q: 'How much can I reduce a PDF file size?',
        a: 'It depends on the content. Scanned and image-heavy PDFs often shrink by 50–90% in Strong mode. Text-based PDFs may already be well optimized — try Light mode first to preserve full quality.',
      },
      {
        q: 'What is the difference between the compression modes?',
        a: 'Lossless mode re-saves the file efficiently without touching content. The rasterize modes re-render each page as a high-quality image at your chosen resolution — much smaller, but text becomes non-selectable.',
      },
      {
        q: 'Will compressed PDFs still look sharp?',
        a: 'Balanced mode renders at about 120 DPI, which looks crisp on screen and in most prints. Use Light mode if you plan to professionally print the document.',
      },
      {
        q: 'Is my document uploaded for compression?',
        a: 'No — compression runs locally in your browser. Files with sensitive content never leave your device.',
      },
    ],
    howTo: [
      'Select the PDF you want to compress.',
      'Pick a compression level: Lossless, Light, Balanced, or Strong.',
      'Click Compress and download the smaller file.',
    ],
    related: ['merge-pdf', 'split-pdf', 'organize-pdf'],
  },
  {
    slug: 'pdf-to-jpg',
    name: 'PDF to JPG',
    h1: 'Convert PDF to JPG images',
    tagline: 'Turn every PDF page into a high-quality JPG image.',
    metaDescription:
      'Convert PDF to JPG online for free. Render each PDF page as a high-quality image at up to 300 DPI — private and instant in your browser.',
    seoTitle: 'PDF to JPG Converter — Free & Private, Up to 300 DPI',
    keywords: ['pdf to jpg', 'pdf to image', 'convert pdf to jpg', 'pdf to png', 'pdf page to image'],
    intro: {
      heading: 'Convert PDF pages to JPG or PNG images — privately',
      paragraphs: [
        'Turn each PDF page into a high-quality image without handing the document to a server. Conversion happens in your browser, so it works offline and keeps private files private.',
        'Pick JPG for smaller files or PNG for lossless sharpness, and choose a resolution from 72 DPI (screen) to 300 DPI (print). Multi-page PDFs come back as page-001, page-002, … bundled in a single ZIP.',
      ],
    },
    icon: 'image',
    category: 'convert',
    accept: 'application/pdf',
    extensions: ['.pdf'],
    minFiles: 1,
    maxFiles: 1,
    maxFileMb: 100,
    reorderable: false,
    faqs: [
      {
        q: 'Which resolution should I choose?',
        a: '72 DPI is fine for quick screen sharing, 150 DPI is the sweet spot for most uses, and 300 DPI is print quality. Higher DPI means larger images and slower conversion.',
      },
      {
        q: 'What happens to multi-page PDFs?',
        a: 'Every page becomes its own JPG image, named page-001, page-002, and so on. When there is more than one image you get them all in a single ZIP download.',
      },
      {
        q: 'Can I convert PDF pages to PNG instead?',
        a: 'Yes — choose PNG in the format option. PNG is lossless and supports sharp text, while JPG gives smaller files.',
      },
      {
        q: 'Do you store the converted images?',
        a: 'No. Conversion happens in your browser and the images are generated on your device. Nothing is uploaded or stored anywhere.',
      },
    ],
    howTo: [
      'Select the PDF you want to convert.',
      'Choose the output format (JPG or PNG) and resolution.',
      'Click Convert and download your images — multi-page files come as a ZIP.',
    ],
    related: ['jpg-to-pdf', 'compress-pdf', 'split-pdf'],
  },
  {
    slug: 'pdf-to-word',
    name: 'PDF to Word',
    h1: 'Convert PDF to Word (DOCX)',
    tagline: 'Turn your PDF into an editable Word document — headings, paragraphs, and lists preserved.',
    metaDescription:
      'Convert PDF to Word online for free. Turn any text PDF into an editable DOCX with headings and paragraphs — private, in your browser, no upload.',
    seoTitle: 'PDF to Word Converter — Free DOCX Export, No Upload',
    keywords: [
      'pdf to word',
      'pdf to docx',
      'convert pdf to word',
      'pdf to word converter free',
      'editable word document from pdf',
      'pdf to word online',
    ],
    intro: {
      heading: 'Convert PDF to Word — without uploading your document',
      paragraphs: [
        'Stop retyping PDFs by hand. This PDF to Word converter rebuilds your document as an editable DOCX right inside your browser: paragraphs and lists flow as real text, and headings are detected from font sizes, so the Word file is ready to edit — not a flat image of the page.',
        'Because conversion runs on your device, contracts, reports, and confidential files are never uploaded anywhere. The result is a standard .docx that opens in Microsoft Word, Google Docs, and LibreOffice.',
      ],
    },
    icon: 'file-text',
    category: 'convert',
    accept: 'application/pdf',
    extensions: ['.pdf'],
    minFiles: 1,
    maxFiles: 1,
    maxFileMb: 100,
    reorderable: false,
    faqs: [
      {
        q: 'Is my document uploaded to a server?',
        a: 'No. The conversion runs entirely inside your browser — your PDF and the Word file never leave your device.',
      },
      {
        q: 'How well is the layout preserved?',
        a: 'Text is rebuilt as real paragraphs with headings detected from font sizes — made for editing, not pixel-perfect cloning. Complex multi-column or table layouts may need a little cleanup in Word.',
      },
      {
        q: 'Does it work with scanned PDFs?',
        a: 'Not directly — scans are just images with no text to convert. Run the file through the free OCR PDF tool first, then convert the searchable copy.',
      },
      {
        q: 'Can I open the result in Google Docs or LibreOffice?',
        a: 'Yes. The output is a standard .docx file that opens in Microsoft Word, Google Docs, LibreOffice, and Pages.',
      },
      {
        q: 'What does the page-break option do?',
        a: 'With page breaks on, each PDF page starts a new Word page. Off (default) lets the text flow continuously like a normal document.',
      },
    ],
    howTo: [
      'Select the text-based PDF you want to convert.',
      'Optionally choose whether each PDF page should start a new Word page.',
      'Click Convert to Word and download your editable DOCX.',
    ],
    related: ['pdf-to-excel', 'ocr-pdf', 'pdf-to-speech'],
  },
  {
    slug: 'pdf-to-excel',
    name: 'PDF to Excel',
    h1: 'Convert PDF to Excel (XLSX)',
    tagline: 'Extract rows, columns, and tables from your PDF into a clean spreadsheet.',
    metaDescription:
      'Convert PDF to Excel online for free. Extract text rows into an XLSX spreadsheet with real number cells — private, in your browser, no upload.',
    seoTitle: 'PDF to Excel Converter — Free XLSX Export, Private',
    keywords: [
      'pdf to excel',
      'pdf to xlsx',
      'convert pdf to spreadsheet',
      'extract tables from pdf',
      'pdf table to excel',
      'pdf to excel converter free',
    ],
    intro: {
      heading: 'Convert PDF tables to Excel — on your own device',
      paragraphs: [
        'Copying table after table out of a PDF is slow and error-prone. This PDF to Excel converter reads the text positions on each page and rebuilds them as spreadsheet rows and columns — numbers land as real number cells, ready for SUM and sorting.',
        'Everything runs inside your browser: your PDF and the XLSX are generated locally and never uploaded. Choose one combined sheet, or one sheet per PDF page.',
      ],
    },
    icon: 'file-spreadsheet',
    category: 'convert',
    accept: 'application/pdf',
    extensions: ['.pdf'],
    minFiles: 1,
    maxFiles: 1,
    maxFileMb: 100,
    reorderable: false,
    faqs: [
      {
        q: 'Is my PDF uploaded anywhere?',
        a: 'No. The spreadsheet is built entirely inside your browser — your file and the XLSX never leave your device.',
      },
      {
        q: 'How are tables detected?',
        a: 'Columns are reconstructed from the horizontal positions of text on the page, so tables with aligned columns convert cleanly. Free-form paragraphs come across as single-cell rows.',
      },
      {
        q: 'Will numbers be usable in formulas?',
        a: 'Yes — values that look like numbers are written as real number cells, so SUM, AVERAGE, and sorting work right away.',
      },
      {
        q: 'Does it work with scanned PDFs?',
        a: 'Not directly — scans have no text to extract. Make the file searchable with the free OCR PDF tool first, then convert it here.',
      },
      {
        q: 'One sheet or one per page?',
        a: 'By default all rows land in a single sheet in page order. The "sheet per page" option creates a separate worksheet for each PDF page.',
      },
    ],
    howTo: [
      'Select the text-based PDF containing your table or data.',
      'Choose a single sheet or one sheet per PDF page.',
      'Click Convert to Excel and download your XLSX.',
    ],
    related: ['pdf-to-word', 'ocr-pdf', 'pdf-to-jpg'],
  },
  {
    slug: 'pdf-to-speech',
    name: 'PDF to Speech',
    h1: 'Convert PDF to voice — listen to any document',
    tagline: 'Natural AI voices read your documents aloud — generated right in your browser.',
    metaDescription:
      'Free PDF to voice converter. Turn any PDF or text file into natural spoken audio (MP3) with AI voices that read your documents aloud — private, in your browser, no upload.',
    seoTitle: 'PDF to Voice Converter — Free AI Speech from Any PDF',
    keywords: [
      'pdf to voice',
      'pdf to speech',
      'pdf to mp3',
      'read pdf aloud',
      'listen to pdf',
      'text to speech pdf',
      'txt to speech',
      'pdf audio converter',
      'pdf to voice converter',
    ],
    intro: {
      heading: 'A PDF to voice converter that never uploads your document',
      paragraphs: [
        'Want to listen to a PDF instead of reading it? This PDF to voice converter turns documents into natural speech audio with six AI voices in American and British English. Unlike cloud text-to-speech services, the voice model runs inside your browser — your document and the generated audio never leave your device.',
        'The output is a standard MP3 you can play on your phone, in the car, or import into podcast and note-taking apps — great for commuting, proofreading with your ears, or making documents accessible. Plain .txt files work too, and speaking speed is adjustable from 0.8x to 1.5x.',
      ],
    },
    icon: 'volume-2',
    category: 'convert',
    accept: 'application/pdf,.txt',
    extensions: ['.pdf', '.txt'],
    minFiles: 1,
    maxFiles: 1,
    maxFileMb: 100,
    reorderable: false,
    faqs: [
      {
        q: 'Is my document uploaded anywhere?',
        a: 'No. The speech is generated entirely on your device. The voice model is served by this site itself and runs inside your browser — your PDF and the audio never leave it.',
      },
      {
        q: 'Which voices are available?',
        a: 'Six natural English voices at launch — Heart, Bella, Nicole, Emma, Michael, and George — in American and British English, with a speed control from 0.8x to 1.5x.',
      },
      {
        q: 'Can I upload a plain text file?',
        a: 'Yes — .txt files are accepted alongside PDFs, which is handy for drafts, notes, and scripts. The text is read directly and spoken with the same voices.',
      },
      {
        q: 'Does it work with scanned PDFs?',
        a: 'Not directly. Speech needs real text, and scans are just images. Run your file through the free OCR PDF tool first, then convert the searchable copy.',
      },
      {
        q: 'Why does the first conversion take longer?',
        a: 'The first run downloads the voice model once (about 90 MB) from this site and caches it in your browser. Every conversion after that starts immediately — and even works offline.',
      },
      {
        q: 'How long can my document be?',
        a: 'About 150,000 characters per conversion — roughly two hours of audio. For longer documents, split the PDF into parts with the Split PDF tool and convert each one.',
      },
    ],
    howTo: [
      'Select the text-based PDF or .txt file you want to listen to.',
      'Pick a voice and a speaking speed.',
      'Click Convert to Speech, then play it right here or download the MP3.',
    ],
    related: ['ocr-pdf', 'split-pdf', 'pdf-to-jpg'],
  },
  {
    slug: 'speech-to-pdf',
    name: 'Speech to PDF',
    h1: 'Voice to PDF — turn speech into a document',
    tagline: 'Record your voice or upload audio — get a tidy transcript PDF, generated on your device.',
    metaDescription:
      'Voice to PDF converter: transcribe speech, voice memos, or audio files to text and download a tidy PDF. Free, auto language detection, 100% in your browser.',
    seoTitle: 'Voice to PDF — Transcribe Speech & Audio to Text PDF',
    keywords: [
      'voice to pdf',
      'speech to pdf',
      'voice to text',
      'transcribe audio to pdf',
      'audio to text converter',
      'record voice to pdf',
      'voice memo to pdf',
    ],
    intro: {
      heading: 'Turn voice recordings into PDF documents — on your device',
      paragraphs: [
        'Voice to PDF in one step: record your voice or drop in an MP3/WAV/M4A file and get a clean, typed transcript as a PDF. The speech recognition model runs entirely inside your browser, so recordings of meetings, interviews, and voice memos are never uploaded anywhere.',
        'Languages are auto-detected from a dozen options, with English the most accurate. The first run downloads the model once and caches it, so every transcription after that starts instantly — and even works offline.',
      ],
    },
    icon: 'mic',
    category: 'convert',
    accept: 'audio/*',
    extensions: ['.mp3', '.wav', '.m4a', '.ogg', '.webm', '.flac', '.aac', '.opus'],
    minFiles: 1,
    maxFiles: 1,
    maxFileMb: 50,
    reorderable: false,
    faqs: [
      {
        q: 'Is my recording uploaded anywhere?',
        a: 'No. Speech recognition runs entirely inside your browser on an open-source model served by this site. Your audio and the transcript never leave your device.',
      },
      {
        q: 'Which languages can it recognize?',
        a: 'It auto-detects from a dozen languages, with English the most accurate. Chinese, Hindi, Japanese and others work reasonably; Burmese is experimental at this model size.',
      },
      {
        q: 'Why does the first transcription take longer?',
        a: 'The first run downloads the recognition model once (about 40 MB) from this site and caches it in your browser. After that it starts immediately — and even works offline.',
      },
      {
        q: 'How accurate is the transcription?',
        a: 'Clear, close-microphone speech transcribes very well. Background noise, distant speakers, and heavy accents reduce accuracy — the text file makes spot-checking easy.',
      },
      {
        q: 'How long can my recording be?',
        a: 'Up to one hour of audio per conversion. Longer recordings work best when split — processing speed is roughly real-time on most devices.',
      },
    ],
    howTo: [
      'Record your voice below or select an audio file.',
      'Pick the language (or leave auto-detect on).',
      'Click Transcribe and download the transcript PDF.',
    ],
    related: ['pdf-to-speech', 'ocr-pdf', 'page-numbers'],
  },
  {
    slug: 'jpg-to-pdf',
    name: 'JPG to PDF',
    h1: 'Convert JPG images to PDF',
    tagline: 'Combine JPG and PNG images into a single, tidy PDF document.',
    metaDescription:
      'Convert JPG and PNG images to PDF online for free. Combine multiple photos into one PDF with page size and margin options — fully in your browser.',
    seoTitle: 'JPG to PDF Converter — Combine Images into One PDF Free',
    keywords: ['jpg to pdf', 'png to pdf', 'convert images to pdf', 'photo to pdf', 'image to pdf converter'],
    intro: {
      heading: 'Convert JPG and PNG images to PDF — without uploading your photos',
      paragraphs: [
        'Wrap your photos and scans into a portable PDF right on your device. Images are embedded at their original resolution — no compression, no quality loss, and no server ever sees your pictures.',
        'Combine up to 100 images in any order, choose A4, Letter, or fit-to-image pages, and download a tidy document instantly — perfect for photo albums, receipts, and scanned paperwork.',
      ],
    },
    icon: 'file-image',
    category: 'convert',
    accept: 'image/jpeg,image/png',
    extensions: ['.jpg', '.jpeg', '.png'],
    minFiles: 1,
    maxFiles: 100,
    maxFileMb: 50,
    reorderable: true,
    faqs: [
      {
        q: 'Which image formats are supported?',
        a: 'JPG/JPEG and PNG files. If you have WebP or HEIC images, convert them to JPG with your device tools first.',
      },
      {
        q: 'Can I combine many images into one PDF?',
        a: 'Yes — up to 100 images. Drag the files in the list to set the page order; each image becomes one page.',
      },
      {
        q: 'What page sizes can I choose?',
        a: 'A4 or US Letter with automatic margins, or "Fit to image" which makes each page exactly the size of the image — great for photo albums and scans.',
      },
      {
        q: 'Will the image quality drop?',
        a: 'No. Images are embedded in their original resolution. The PDF simply wraps them into a portable document.',
      },
    ],
    howTo: [
      'Select or drag your JPG/PNG images into the dropzone.',
      'Arrange the image order and pick a page size.',
      'Click Convert and download your PDF.',
    ],
    related: ['pdf-to-jpg', 'merge-pdf', 'compress-pdf'],
  },
  {
    slug: 'ocr-pdf',
    name: 'OCR PDF',
    h1: 'Make a PDF searchable (OCR)',
    tagline: 'Recognize text in scanned PDFs right in your browser — searchable, selectable, copyable.',
    metaDescription:
      'OCR PDF files online for free. Make scanned PDFs searchable with in-browser text recognition and download a searchable PDF or text file — no uploads.',
    seoTitle: 'OCR PDF Online — Make Scanned PDFs Searchable Free',
    keywords: ['ocr pdf', 'searchable pdf', 'scanned pdf to text', 'pdf text recognition', 'ocr online free'],
    intro: {
      heading: 'OCR a PDF securely — recognition that runs in your browser',
      paragraphs: [
        'Turn scanned pages into a searchable PDF without uploading them. The OCR engine is served by this site and runs entirely inside your browser, so sensitive scans — IDs, contracts, certificates — stay on your device.',
        'Recognized text is embedded invisibly under the original page image, so the scan keeps its look while becoming selectable, copyable, and Ctrl+F searchable. You also get a plain text file for quick spot-checks.',
      ],
    },
    icon: 'scan-text',
    category: 'convert',
    accept: 'application/pdf',
    extensions: ['.pdf'],
    minFiles: 1,
    maxFiles: 1,
    maxFileMb: 100,
    reorderable: false,
    faqs: [
      {
        q: 'Is my document uploaded anywhere?',
        a: 'No. OCR runs entirely inside your browser using an open-source recognition engine that this site serves itself — your file never leaves your device.',
      },
      {
        q: 'Which languages can it recognize?',
        a: 'English at launch. The engine and language model are downloaded once from this site and reused afterwards; more languages can be added later.',
      },
      {
        q: 'How accurate is the recognition?',
        a: 'Clean scans at 200–300 DPI are usually very accurate. Blurry photos, handwriting, and unusual fonts reduce accuracy — the text file lets you spot-check quickly.',
      },
      {
        q: 'What does "searchable PDF" mean?',
        a: 'The page keeps its original scanned look, with the recognized text embedded invisibly underneath. You can select, copy, and Ctrl+F search it like any digital PDF.',
      },
      {
        q: 'Why is the output larger than my scan?',
        a: 'Scanned pages are re-rendered as images at the chosen resolution, which can grow the file. Pages that already contain text are kept unchanged, so text PDFs barely grow.',
      },
    ],
    howTo: [
      'Select the scanned PDF you want to make searchable.',
      'Pick the resolution and which pages to OCR.',
      'Click Run OCR and download the searchable PDF or text file.',
    ],
    related: ['compress-pdf', 'edit-pdf', 'pdf-to-jpg'],
  },
  {
    slug: 'protect-pdf',
    name: 'Protect PDF',
    h1: 'Password-protect a PDF',
    tagline: 'Add a password and permissions to keep your document private.',
    metaDescription:
      'Password protect PDF files online for free. Secure your PDF with strong AES-256 encryption applied locally in your browser — your file is never uploaded.',
    seoTitle: 'Password Protect PDF — Secure Your PDF Free (AES-256)',
    keywords: [
      'password protect pdf',
      'secure pdf',
      'encrypt pdf',
      'pdf password protection',
      'lock pdf',
    ],
    intro: {
      heading: 'Secure a PDF with a password — without uploading it',
      paragraphs: [
        'To truly secure a PDF, encrypt it before it ever touches the internet. Here, AES-256 encryption is applied on your own device: your file and password stay in your browser, and the protected document is created locally.',
        'Set a user password readers must enter to open the file, optionally restrict printing and copying with an owner password, and download the encrypted PDF instantly. It opens in any standards-compliant PDF reader.',
      ],
    },
    icon: 'lock',
    category: 'secure',
    accept: 'application/pdf',
    extensions: ['.pdf'],
    minFiles: 1,
    maxFiles: 1,
    maxFileMb: 100,
    reorderable: false,
    faqs: [
      {
        q: 'What encryption is used?',
        a: 'AES-256, the strongest standard PDF encryption (revision 6). Your password never leaves your browser — encryption happens on your device.',
      },
      {
        q: 'What is the difference between the user and owner password?',
        a: 'The user password is needed to open the document. The optional owner password controls permissions (printing, copying) and can change restrictions without knowing the user password.',
      },
      {
        q: 'Can I restrict printing or copying text?',
        a: 'Yes. After setting a password you can toggle permissions for printing, text copying, and modification. Note that PDF permissions are advisory — determined readers may bypass them.',
      },
      {
        q: 'I forgot my password. Can you recover it?',
        a: 'No. There is no backdoor — and because files are processed on your own device, nobody can "reset" the password for you. Keep your password safe.',
      },
    ],
    howTo: [
      'Select the PDF you want to protect.',
      'Enter a strong password and choose the permissions readers should have.',
      'Click Protect PDF and download the encrypted document.',
    ],
    related: ['unlock-pdf', 'sign-pdf', 'watermark-pdf'],
  },
  {
    slug: 'unlock-pdf',
    name: 'Unlock PDF',
    h1: 'Remove a PDF password',
    tagline: 'Unlock PDFs you own — the password never leaves your device.',
    metaDescription:
      'Unlock PDF files online for free. Remove the password from PDFs you own — decryption runs locally in your browser, nothing is uploaded.',
    seoTitle: 'Unlock PDF — Remove PDF Password Online Free & Private',
    keywords: ['unlock pdf', 'remove pdf password', 'decrypt pdf', 'remove password from pdf', 'secure pdf unlock', 'password remover'],
    intro: {
      heading: 'Unlock a PDF you own — the password never leaves your device',
      paragraphs: [
        'Enter the password you already have and get an unrestricted copy of your document — decrypted locally in your browser, with pages, text, and images preserved exactly.',
        'This is not password cracking: it only removes protection from PDFs you are authorized to access. Because nothing is uploaded, it is also the most private way to do it.',
      ],
    },
    icon: 'lock-open',
    category: 'secure',
    accept: 'application/pdf',
    extensions: ['.pdf'],
    minFiles: 1,
    maxFiles: 1,
    maxFileMb: 100,
    reorderable: false,
    faqs: [
      {
        q: 'Can you remove a password I do not know?',
        a: 'No. This tool removes protection from PDFs you own by decrypting them with the password you already have. There is no password cracking or bypassing.',
      },
      {
        q: 'Does the unlocked PDF keep everything intact?',
        a: 'Yes. Decryption preserves all content — pages, text, images, and annotations come through unchanged.',
      },
      {
        q: 'Is it legal to remove a PDF password?',
        a: 'It is appropriate when you own the document or have permission from the owner — for example, removing a password you set yourself. Only unlock documents you are authorized to access.',
      },
      {
        q: 'Why is this private?',
        a: 'The password you type and the file are used only inside your browser. They are never transmitted or stored.',
      },
    ],
    howTo: [
      'Select the password-protected PDF you own.',
      'Type the current password.',
      'Click Unlock PDF and download the unrestricted document.',
    ],
    related: ['protect-pdf', 'merge-pdf', 'compress-pdf'],
  },
  {
    slug: 'post-quantum-encryption',
    name: 'Post-Quantum Encrypt',
    h1: 'Post-quantum encrypt & decrypt a PDF',
    tagline: 'Quantum-safe encryption with a password or your own ML-KEM key — everything stays in your browser.',
    metaDescription:
      'Encrypt and decrypt PDFs with post-quantum security. AES-256-GCM plus ML-KEM quantum keys — unlock with a password or key pair, all in your browser.',
    seoTitle: 'Post-Quantum PDF Encryption — Quantum-Safe Encrypt & Decrypt Online Free',
    keywords: [
      'post-quantum encryption',
      'post-quantum pdf decryption',
      'quantum safe pdf',
      'encrypt pdf post quantum',
      'quantum resistant pdf encryption',
      'decrypt pqc file',
      'open pqc file',
      'ml-kem encryption',
    ],
    intro: {
      heading: 'Encryption that survives the quantum era — on your own device',
      paragraphs: [
        'Drop in a PDF and wrap the entire file in a quantum-resistant container: a fresh AES-256-GCM key encrypts every byte, and that key is locked for each recipient — a password, an ML-KEM-768 + X25519 (X-Wing) quantum key, or both at once. Nothing is uploaded; the whole envelope is built inside your browser.',
        'The result is a .pqc file. Unlike password-protected PDFs, no PDF reader can quietly decrypt it — which is the point: you control exactly who can open it, with this tool or the open-source toolkit behind it. Decryption restores your original document byte-for-byte, under its original name.',
      ],
    },
    icon: 'shield',
    category: 'secure',
    accept: 'application/pdf,.pqc',
    extensions: ['.pdf', '.pqc'],
    minFiles: 1,
    maxFiles: 1,
    maxFileMb: 100,
    reorderable: false,
    faqs: [
      {
        q: 'What is post-quantum encryption?',
        a: 'It uses cryptographic primitives that remain secure even against future quantum computers. Your file is encrypted with AES-256-GCM, and the file key is wrapped for each recipient using X-Wing — the hybrid of ML-KEM-768 (quantum-resistant) and X25519 (classical). This defends against "harvest now, decrypt later" collection.',
      },
      {
        q: 'How is this different from Protect PDF?',
        a: 'Protect PDF produces a standard password-protected PDF that opens in any PDF reader. This tool wraps the whole file in a quantum-safe .pqc container that only this tool (or the open-source toolkit) can open — stronger isolation, plus key-pair unlocking instead of just passwords.',
      },
      {
        q: 'How do I decrypt or open a .pqc file?',
        a: 'On this same page, switch to Decrypt, drop the .pqc file, and unlock it with the password or one of your saved quantum keys. The page tells you which unlock methods the file accepts — and you get the exact original back, byte-for-byte, under its original filename.',
      },
      {
        q: 'What happens if I lose my password or key?',
        a: 'There is no recovery — the encryption has no backdoor, for anyone. Best practice: encrypt to a password and your own key at the same time (both unlock methods are stored in the file), and export your key as a .pqkey file to keep somewhere safe.',
      },
      {
        q: 'Where are my quantum keys stored?',
        a: 'Only in this browser, on your device — they are never uploaded. Generate a key pair once, save the secret key file, and import it on any other device. Your public key never leaves either: encryption to a key happens entirely locally.',
      },
    ],
    howTo: [
      'Select the PDF you want to encrypt.',
      'Choose a password, a quantum key, or both as unlock methods.',
      'Click Encrypt and download the .pqc file — decrypt it here anytime.',
    ],
    related: ['protect-pdf', 'unlock-pdf', 'sign-pdf'],
  },
  {
    slug: 'sign-pdf',
    name: 'Sign PDF',
    h1: 'Sign PDF documents online',
    tagline: 'Draw or type a signature and place it anywhere on the document.',
    metaDescription:
      'Sign PDF documents online for free. Draw or type your signature and place it on any page — no upload, no signup, fully private in your browser.',
    seoTitle: 'Sign PDF Online Free — Draw or Type Your Signature',
    keywords: ['sign pdf online', 'electronic signature pdf', 'esign pdf', 'add signature to pdf', 'pdf signer'],
    intro: {
      heading: 'Sign PDF documents online — privately, without an account',
      paragraphs: [
        'Draw your signature with a finger, trackpad, or mouse — or type it and let a handwriting font do the work. Drag it onto any page, resize it, and place it as many times as you need.',
        'The whole signing flow runs in your browser: your document and signature are burned into the PDF locally and never uploaded. No signup, no subscription, no per-signature fees.',
      ],
    },
    icon: 'pen-tool',
    category: 'edit',
    accept: 'application/pdf',
    extensions: ['.pdf'],
    minFiles: 1,
    maxFiles: 1,
    maxFileMb: 100,
    reorderable: false,
    faqs: [
      {
        q: 'Is an electronic signature legally binding?',
        a: 'In most jurisdictions a simple electronic signature, like the one created here, is legally valid for everyday agreements. For regulated transactions you may need a certified digital signature — consult local law.',
      },
      {
        q: 'Should I draw or type my signature?',
        a: 'Drawing with a mouse, trackpad, or touchscreen gives the most natural result. Typing uses a handwriting-style font and is faster if your input device is limited.',
      },
      {
        q: 'Can I add my signature to several pages?',
        a: 'Yes. Place your signature on the current page, move to another page, and place it again — you can add as many signatures as you need before downloading.',
      },
      {
        q: 'Does signing send my document anywhere?',
        a: 'No. The document and your signature are processed entirely on your device and burned into the PDF locally.',
      },
    ],
    howTo: [
      'Select the PDF you want to sign.',
      'Create your signature by drawing or typing, then drag it into place on the page.',
      'Click Download to get your signed PDF.',
    ],
    related: ['edit-pdf', 'protect-pdf', 'watermark-pdf'],
  },
  {
    slug: 'edit-pdf',
    name: 'Edit PDF',
    h1: 'Edit PDF files online',
    tagline: 'Add text and images, fix existing content — secure PDF editing right in your browser.',
    metaDescription:
      'Secure PDF editing in your browser: add text and images, white-out text, replace pictures, then download — free online PDF editor with no uploads or signup.',
    seoTitle: 'Edit PDF Online Free — Secure PDF Editor, No Upload',
    keywords: [
      'edit pdf online',
      'free pdf editor',
      '100% free pdf editor',
      'private pdf editor',
      'ai powered pdf editor',
      'secure pdf editor',
      'secure pdf editing',
      'secure pdf editor online',
      'private online pdf editor',
      'online pdf editor',
      'add text to pdf',
      'edit pdf files',
      'add stamp to pdf',
      'pdf stamp',
      'rubber stamp pdf',
      'redact pdf',
      'black out pdf text',
    ],
    intro: {
      heading: 'A secure online PDF editor — your files stay on your device',
      paragraphs: [
        'Most online PDF editors upload your document to their servers before showing an editing screen. This editor is different: secure PDF editing happens entirely in your browser, so contracts, IDs, and confidential forms are never sent anywhere.',
        'Add text boxes and images anywhere on the page, white-out existing text and retype it, or replace, cover, and crop pictures that are already there. When you download, edits are burned into the PDF as real content that looks the same on every device.',
      ],
    },
    icon: 'file-pen',
    category: 'edit',
    accept: 'application/pdf',
    extensions: ['.pdf'],
    minFiles: 1,
    maxFiles: 1,
    maxFileMb: 100,
    reorderable: false,
    faqs: [
      {
        q: 'What can I edit in a PDF?',
        a: 'Add text boxes and images anywhere on any page, then resize and reposition them freely. You can also click existing text to white it out and retype it, and use Edit Images to replace, cover, rotate, flip, or crop pictures already on the page. Scanned forms work the same way — load the scan and type your answers directly on it.',
      },
      {
        q: 'Can I replace or delete an image in the PDF?',
        a: 'Yes — open Edit Images and click any picture on the page. Replace swaps it for an uploaded image; Cover paints a background-matched box over it. Like the white-out text flow, edits burn as overlay content, so the original pixels stay underneath the cover rather than being deleted from the file.',
      },
      {
        q: 'Can I add a stamp like APPROVED or DRAFT to a PDF?',
        a: 'Yes — the Stamp tool in the toolbar creates bordered rubber-stamp text marks: pick a preset (APPROVED, DRAFT, PAID, URGENT…), set the color, rotation, opacity, and single or double border, then tap the page to place it. Recently used stamps are saved on your device so you can reuse them in any document.',
      },
      {
        q: 'Can I redact sensitive information?',
        a: 'Yes — the Redact tool scans the document on your device for emails, phone numbers, card and ID numbers, addresses of record like IPs, dates, and names, then lets you review each match before applying. Redacted pages are flattened at download so the covered text is genuinely removed from the file — not just hidden under a box.',
      },
      {
        q: 'Are my edits permanent?',
        a: 'Yes. When you download, the added text and images are burned into the PDF as real content, so they look the same everywhere.',
      },
      {
        q: 'Is this PDF editor secure?',
        a: 'Yes — that is the whole design. Every edit happens inside your browser: your file is never uploaded to a server, there is no signup or account, and the edited PDF is created on your own device before download.',
      },
    ],
    howTo: [
      'Select the PDF you want to edit.',
      'Click on the page to add text or images, or use Edit Text / Edit Images to change what is already there.',
      'Click Download to save your edited PDF.',
    ],
    related: ['sign-pdf', 'watermark-pdf', 'page-numbers'],
  },
  {
    slug: 'watermark-pdf',
    name: 'Watermark PDF',
    h1: 'Add a watermark to a PDF',
    tagline: 'Stamp text across your pages — diagonal, transparent, and unmistakably yours.',
    metaDescription:
      'Add a text watermark to PDF files online for free. Control position, rotation, size, and opacity — processed privately in your browser.',
    seoTitle: 'Add Watermark to PDF Online Free — Text Stamp, Private',
    keywords: ['add watermark to pdf', 'pdf watermark', 'watermark pdf online', 'stamp pdf'],
    intro: {
      heading: 'Watermark PDF files online — without uploading them',
      paragraphs: [
        'Stamp DRAFT, CONFIDENTIAL, or your company name across every page. Choose one of nine positions plus rotation, size, and opacity — all applied locally in your browser.',
        'Apply it to all pages or just a range (for example 2-8). Nothing is uploaded, so marking up sensitive drafts is as safe as editing them on your desktop.',
      ],
    },
    icon: 'stamp',
    category: 'edit',
    accept: 'application/pdf',
    extensions: ['.pdf'],
    minFiles: 1,
    maxFiles: 1,
    maxFileMb: 100,
    reorderable: false,
    faqs: [
      {
        q: 'What can I use a watermark for?',
        a: 'Common uses include DRAFT or CONFIDENTIAL stamps, copyright notices, and company names on shared documents. The watermark becomes part of every page.',
      },
      {
        q: 'Can I control where the watermark appears?',
        a: 'Yes — choose one of nine positions (center, corners, edges) and a rotation angle. The diagonal center stamp is the classic choice.',
      },
      {
        q: 'How transparent is the watermark?',
        a: 'You control opacity from a barely-visible 5% to fully solid 100%. Around 30–50% keeps the underlying text readable while making the watermark obvious.',
      },
      {
        q: 'Can I watermark only some pages?',
        a: 'Yes — leave "All pages" selected or enter a specific range such as 2-8.',
      },
    ],
    howTo: [
      'Select the PDF you want to watermark.',
      'Type the watermark text and adjust position, rotation, size, and opacity.',
      'Click Add Watermark and download your PDF.',
    ],
    related: ['edit-pdf', 'page-numbers', 'protect-pdf'],
  },
  {
    slug: 'page-numbers',
    name: 'Add Page Numbers',
    h1: 'Add page numbers to a PDF',
    tagline: 'Insert page numbers with custom format, position, and range.',
    metaDescription:
      'Add page numbers to PDF files online for free. Choose format, position, margins, and starting page — instant and private in your browser.',
    seoTitle: 'Add Page Numbers to PDF Online Free — Format & Position',
    keywords: ['add page numbers to pdf', 'pdf page numbering', 'insert page numbers in pdf', 'page number generator'],
    intro: {
      heading: 'Insert page numbers into a PDF — instantly, in your browser',
      paragraphs: [
        'Choose a format (1, 1 / 10, or Page 1 of 10), a position on the page, margins, and where numbering starts — ideal for skipping cover pages or continuing an existing count.',
        'Numbers are placed relative to each page, so mixed portrait/landscape and A4/Letter documents are numbered correctly. Everything happens on your device, keeping your files private.',
      ],
    },
    icon: 'hash',
    category: 'edit',
    accept: 'application/pdf',
    extensions: ['.pdf'],
    minFiles: 1,
    maxFiles: 1,
    maxFileMb: 100,
    reorderable: false,
    faqs: [
      {
        q: 'Which number formats are available?',
        a: 'Plain numbers (1), number of total (1 / 10), or "Page 1 of 10". You can also start counting from any number, useful when this PDF is part of a larger document.',
      },
      {
        q: 'Where can the page numbers go?',
        a: 'Bottom or top of the page, aligned left, center, or right — nine classic positions. The margin controls the distance from the page edge.',
      },
      {
        q: 'Can I skip numbering the cover page?',
        a: 'Yes. Set the range to start at page 2 (or any page). Numbering can also start at a specific value, so the first numbered page can still read "1".',
      },
      {
        q: 'Will page numbers work on mixed page sizes?',
        a: 'Yes. Each number is placed relative to its own page, so documents mixing portrait and landscape or A4 and Letter are numbered correctly.',
      },
    ],
    howTo: [
      'Select the PDF you want to number.',
      'Pick a format, position, margin, and the pages to number.',
      'Click Add Page Numbers and download your PDF.',
    ],
    related: ['watermark-pdf', 'edit-pdf', 'merge-pdf'],
  },
  {
    slug: 'summarize-pdf',
    name: 'Summarize PDF',
    h1: 'Summarize any PDF with on-device AI',
    tagline: 'A concise AI summary of your document, generated entirely in your browser.',
    metaDescription:
      'Summarize PDF files online for free with on-device AI. Short, medium, or detailed summaries in 100+ languages — your document never leaves your browser.',
    seoTitle: 'Summarize PDF Online Free — Private On-Device AI Summary',
    keywords: [
      'summarize pdf',
      'pdf summarizer',
      'ai pdf summary',
      'summarize pdf online',
      'pdf summary generator',
      'ai document summary',
    ],
    intro: {
      heading: 'A PDF summarizer that never uploads your document',
      paragraphs: [
        'Need the key points of a long report, contract, or paper? This PDF summarizer reads your document and writes a concise summary with an AI model that runs entirely inside your browser — nothing is uploaded to any server, so confidential documents stay confidential.',
        'The model is multilingual: English, Spanish, German, Russian, Hindi, Chinese, Japanese, Burmese, and dozens more. Pick a short, medium, or detailed summary, choose prose or bullet points, and download the result as a text file — or copy it straight into your notes.',
      ],
    },
    icon: 'sparkles',
    category: 'convert',
    accept: 'application/pdf,.txt',
    extensions: ['.pdf', '.txt'],
    minFiles: 1,
    maxFiles: 1,
    maxFileMb: 100,
    reorderable: false,
    faqs: [
      {
        q: 'Is my document uploaded anywhere?',
        a: 'No. The AI model is served by this site itself and runs inside your browser — your PDF and the summary never leave your device, even on the first run.',
      },
      {
        q: 'Which languages does the summary support?',
        a: 'The AI model is multilingual and summarizes in the language of your document — English, Spanish, German, French, Russian, Hindi, Chinese, Japanese, Korean, Burmese, and many more.',
      },
      {
        q: 'Why does the first summary take longer?',
        a: 'The first run downloads the AI model once (about 570 MB) from this site and caches it in your browser with WebGPU. Every summary after that starts immediately — and even works offline.',
      },
      {
        q: 'Which browsers can run it?',
        a: 'Any browser with WebGPU (recent Chrome, Edge, Opera, and Safari) runs the full on-device AI model. Browsers without WebGPU automatically fall back to instant local extractive summarization with zero model download.',
      },
      {
        q: 'Does it work with scanned PDFs?',
        a: 'Not directly — scans are just images without text. Run your file through the free OCR PDF tool first, then summarize the searchable copy.',
      },
      {
        q: 'How long can my document be?',
        a: 'About 150,000 characters per summary. For longer documents, split the PDF into parts with the Split PDF tool and summarize each one, then combine the summaries.',
      },
    ],
    howTo: [
      'Select the text-based PDF or .txt file you want to summarize.',
      'Pick a length (short, medium, detailed) and a format (paragraph or bullets).',
      'Click Summarize, then read, copy, or download the summary as a text file.',
    ],
    related: ['ocr-pdf', 'pdf-to-speech', 'pdf-to-word'],
  },
  {
    slug: 'fill-pdf-forms',
    name: 'Fill PDF Forms',
    h1: 'Fill PDF forms online — free & private',
    tagline: 'Fill interactive PDF text fields, checkboxes, radio buttons, and dropdowns right in your browser.',
    metaDescription:
      'Fill PDF forms online for free without uploading your files. Complete AcroForm text fields, checkboxes, radio buttons, and dropdowns locally, with optional flattening.',
    seoTitle: 'Fill PDF Forms Online Free — Private Browser PDF Form Filler',
    keywords: [
      'fill pdf forms',
      'pdf form filler',
      'fill out pdf online',
      'acroform filler',
      'fill pdf forms free',
    ],
    intro: {
      heading: 'Fill out PDF forms safely — without uploading sensitive details',
      paragraphs: [
        'Tax forms, visa applications, HR onboarding packets, and medical intake sheets ask for your most personal information. Uploading them to a random server just to type into a few boxes is an unnecessary risk.',
        'This form filler reads standard interactive PDF forms (AcroForms) directly inside your browser. Type into text fields, tick checkboxes, pick radio options and dropdowns, optionally flatten the form so your answers cannot be altered later, and download the finished PDF instantly.',
      ],
    },
    icon: 'clipboard-list',
    category: 'edit',
    accept: 'application/pdf',
    extensions: ['.pdf'],
    minFiles: 1,
    maxFiles: 1,
    maxFileMb: 100,
    reorderable: false,
    faqs: [
      {
        q: 'Are my form answers or PDF uploaded to a server?',
        a: 'Never. Inspecting fields, filling values, flattening, and generating the finished PDF all happen locally inside your browser.',
      },
      {
        q: 'What does “Flatten form” do?',
        a: 'Flattening merges your typed answers and ticked boxes into the permanent PDF page content so recipients can view or print them cleanly and cannot accidentally edit the fields afterwards.',
      },
      {
        q: 'Why does my PDF say it has no fillable fields?',
        a: 'Some PDFs are flat scans or printed documents saved as images rather than interactive AcroForm PDFs. For those, open the file in our Edit PDF tool to place text boxes and signatures anywhere on the page.',
      },
      {
        q: 'Can I fill password-protected PDF forms?',
        a: 'Unlock the PDF first with our Unlock PDF tool (using the password you already know), then open the unlocked copy here to fill and save it.',
      },
      {
        q: 'Which form field types are supported?',
        a: 'Single-line and multi-line text boxes, checkboxes, radio button groups, dropdown menus, and option lists — across single-page and multi-page PDF forms.',
      },
    ],
    howTo: [
      'Drop or select an interactive PDF form — its fields are detected locally in your browser.',
      'Type into text boxes, toggle checkboxes, and choose radio or dropdown options (optionally tick Flatten form).',
      'Click Fill PDF Form and download your completed document immediately.',
    ],
    related: ['sign-pdf', 'edit-pdf', 'protect-pdf'],
  },
];

export function getTool(slug: string): ToolConfig | undefined {
  return TOOLS.find((t) => t.slug === slug);
}

export function toolsByCategory(): { category: ToolCategory; tools: ToolConfig[] }[] {
  return CATEGORY_ORDER.map((category) => ({
    category,
    tools: TOOLS.filter((t) => t.category === category),
  })).filter((g) => g.tools.length > 0);
}
