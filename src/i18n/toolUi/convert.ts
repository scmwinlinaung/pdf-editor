import type { Locale } from '../index';

export interface ConvertToolsUi {
  jpgLegend: string;
  jpgJpgDesc: string;
  jpgPngDesc: string;
  jpgDpiLabel: string;
  jpgDpi72: string;
  jpgDpi150: string;
  jpgDpi300: string;
  jpgAction: string;

  img2pdfLegend: string;
  img2pdfA4Label: string;
  img2pdfLetterLabel: string;
  img2pdfFitLabel: string;
  img2pdfStandardDesc: string;
  img2pdfFitDesc: string;
  img2pdfMarginLabel: string;
  img2pdfAction: string;

  wordBreaksLabel: string;
  wordNote: string;
  wordAction: string;

  excelLayoutLabel: string;
  excelSingleSheet: string;
  excelSheetPerPage: string;
  excelNote: string;
  excelAction: string;

  ocrExistingLegend: string;
  ocrSkipLabel: string;
  ocrSkipDesc: string;
  ocrAllLabel: string;
  ocrAllDesc: string;
  ocrOutputLegend: string;
  ocrOutBothLabel: string;
  ocrOutBothDesc: string;
  ocrOutPdfLabel: string;
  ocrOutPdfDesc: string;
  ocrOutTxtLabel: string;
  ocrOutTxtDesc: string;
  ocrDpiLabel: string;
  ocrDpi150: string;
  ocrDpi200: string;
  ocrDpi300: string;
  ocrPagesLabel: string;
  ocrPagesPlaceholder: string;
  ocrAction: string;
}

const en: ConvertToolsUi = {
  jpgLegend: 'Image format',
  jpgJpgDesc: 'Smaller files — great for photos and sharing',
  jpgPngDesc: 'Lossless — sharpest for text-heavy pages',
  jpgDpiLabel: 'Resolution',
  jpgDpi72: '72 DPI — screen',
  jpgDpi150: '150 DPI — recommended',
  jpgDpi300: '300 DPI — print quality',
  jpgAction: 'Convert to Images',

  img2pdfLegend: 'Page size',
  img2pdfA4Label: 'A4',
  img2pdfLetterLabel: 'US Letter',
  img2pdfFitLabel: 'Fit to image',
  img2pdfStandardDesc: 'Standard page, image fitted and centered',
  img2pdfFitDesc: 'Each page is exactly the size of its image',
  img2pdfMarginLabel: 'Margin ({margin} pt)',
  img2pdfAction: 'Convert to PDF',

  wordBreaksLabel: 'Start a new Word page at every PDF page boundary',
  wordNote:
    'Headings, paragraphs, and lists are rebuilt as real, editable text — scanned pages are skipped and pointed at the OCR tool.',
  wordAction: 'Convert to Word',

  excelLayoutLabel: 'Sheet layout',
  excelSingleSheet: 'One sheet (all pages in order)',
  excelSheetPerPage: 'One sheet per PDF page',
  excelNote:
    'Columns are rebuilt from the text positions on each page and numbers become real number cells — scanned pages are skipped and pointed at the OCR tool.',
  excelAction: 'Convert to Excel',

  ocrExistingLegend: 'Pages that already contain text',
  ocrSkipLabel: 'Skip them (recommended)',
  ocrSkipDesc:
    'Born-digital pages stay exactly as they are — only scanned pages get OCR’d, so text PDFs finish almost instantly',
  ocrAllLabel: 'OCR every page',
  ocrAllDesc: 'Re-recognizes the whole document, even pages with an existing text layer',
  ocrOutputLegend: 'Output',
  ocrOutBothLabel: 'Searchable PDF + text file',
  ocrOutBothDesc: 'Keeps the scan look with invisible searchable text underneath, plus a plain .txt',
  ocrOutPdfLabel: 'Searchable PDF only',
  ocrOutPdfDesc: 'Text is embedded invisibly in the file — Ctrl+F and selection just work',
  ocrOutTxtLabel: 'Text file only',
  ocrOutTxtDesc: 'Extracts the recognized text as a plain .txt',
  ocrDpiLabel: 'Resolution',
  ocrDpi150: '150 DPI — fastest',
  ocrDpi200: '200 DPI — recommended',
  ocrDpi300: '300 DPI — most accurate',
  ocrPagesLabel: 'Pages to OCR',
  ocrPagesPlaceholder: 'All pages — or e.g. 1-3,5',
  ocrAction: 'Run OCR',
};

const my: ConvertToolsUi = {
  jpgLegend: 'ပုံဖော်မတ်',
  jpgJpgDesc: 'ဖိုင်သေးငယ်သည် — ဓာတ်ပုံများနှင့် မျှဝေရန် သင့်တော်သည်',
  jpgPngDesc: 'အရည်အသွေးမကျစေဘဲ — စာသားများသော စာမျက်နှာများအတွက် အကြည်ဆုံး',
  jpgDpiLabel: 'ကြည်လင်မှု (Resolution)',
  jpgDpi72: '72 DPI — မျက်နှာပြင်သုံး',
  jpgDpi150: '150 DPI — အကြံပြုထားသည်',
  jpgDpi300: '300 DPI — ပုံနှိပ်အရည်အသွေး',
  jpgAction: 'ပုံများအဖြစ် ပြောင်းလဲမည်',

  img2pdfLegend: 'စာမျက်နှာ အရွယ်အစား',
  img2pdfA4Label: 'A4',
  img2pdfLetterLabel: 'US Letter',
  img2pdfFitLabel: 'ပုံအရွယ်အစားအတိုင်း',
  img2pdfStandardDesc: 'စံစာမျက်နှာအရွယ်အစားဖြင့် ပုံကို အလယ်တွင် ကွက်တိထားသည်',
  img2pdfFitDesc: 'စာမျက်နှာတစ်ခုစီသည် မူလပုံအရွယ်အစားအတိုင်း ဖြစ်မည်',
  img2pdfMarginLabel: 'အနားသတ် ({margin} pt)',
  img2pdfAction: 'PDF အဖြစ် ပြောင်းလဲမည်',

  wordBreaksLabel: 'PDF စာမျက်နှာတိုင်း၏ အဆုံးတွင် Word စာမျက်နှာအသစ် စတင်ပါ',
  wordNote:
    'ခေါင်းစဉ်များ၊ စာပိုဒ်များနှင့် စာရင်းများကို ပြင်ဆင်နိုင်သော စာသားအဖြစ် ပြန်တည်ဆောက်သည် — စကင်ဖတ်ထားသော စာမျက်နှာများကို ကျော်၍ OCR ကိရိယာသို့ ညွှန်ပေးသည်။',
  wordAction: 'Word အဖြစ် ပြောင်းလဲမည်',

  excelLayoutLabel: 'စာရွက်အပြင်အဆင် (Sheet layout)',
  excelSingleSheet: 'စာရွက်တစ်ခုတည်း (စာမျက်နှာအားလုံး အစဉ်လိုက်)',
  excelSheetPerPage: 'PDF တစ်မျက်နှာလျှင် စာရွက်တစ်ခုစီ',
  excelNote:
    'စာမျက်နှာတစ်ခုစီရှိ စာသားနေရာများအရ ကော်လံများ ပြန်တည်ဆောက်ပြီး ကိန်းဂဏန်းများကို တွက်ချက်နိုင်သော ဆဲလ်များအဖြစ် ပြောင်းပေးသည် — စကင်ဖတ်စာမျက်နှာများကို OCR သို့ ညွှန်ပေးသည်။',
  excelAction: 'Excel အဖြစ် ပြောင်းလဲမည်',

  ocrExistingLegend: 'စာသားပါဝင်ပြီးသား စာမျက်နှာများ',
  ocrSkipLabel: 'ကျော်သွားမည် (အကြံပြုထားသည်)',
  ocrSkipDesc:
    'မူလမှာတင် စာသားပါသော စာမျက်နှာများကို မူရင်းအတိုင်း ထားခဲ့ပြီး စကင်ဖတ်စာမျက်နှာများကိုသာ OCR လုပ်သဖြင့် အလွန်မြန်ဆန်သည်',
  ocrAllLabel: 'စာမျက်နှာတိုင်း OCR လုပ်မည်',
  ocrAllDesc: 'စာသားပါပြီးသား စာမျက်နှာများအပါအဝင် တစ်ဖိုင်လုံးကို ပြန်လည်ဖတ်ရှုသည်',
  ocrOutputLegend: 'ထွက်ရှိမည့်ဖိုင်',
  ocrOutBothLabel: 'ရှာဖွေနိုင်သော PDF + စာသားဖိုင် (.txt)',
  ocrOutBothDesc: 'မူလစကင်ပုံစံအောက်တွင် ရှာဖွေနိုင်သော မမြင်ရသည့် စာသားထည့်ထားပြီး .txt ဖိုင်ပါ ပေးသည်',
  ocrOutPdfLabel: 'ရှာဖွေနိုင်သော PDF သာ',
  ocrOutPdfDesc: 'ဖိုင်အတွင်း စာသားကို မမြင်ရအောင် ထည့်သွင်းထားသဖြင့် Ctrl+F နှင့် ကူးယူခြင်း အလုပ်လုပ်သည်',
  ocrOutTxtLabel: 'စာသားဖိုင် (.txt) သာ',
  ocrOutTxtDesc: 'ဖတ်ရှုရရှိသော စာသားကို ရိုးရိုး .txt ဖိုင်အဖြစ် ထုတ်ယူသည်',
  ocrDpiLabel: 'ကြည်လင်မှု',
  ocrDpi150: '150 DPI — အမြန်ဆုံး',
  ocrDpi200: '200 DPI — အကြံပြုထားသည်',
  ocrDpi300: '300 DPI — အတိကျဆုံး',
  ocrPagesLabel: 'OCR လုပ်မည့် စာမျက်နှာများ',
  ocrPagesPlaceholder: 'စာမျက်နှာအားလုံး — သို့မဟုတ် ဥပမာ 1-3,5',
  ocrAction: 'OCR စတင်မည်',
};

const es: ConvertToolsUi = {
  jpgLegend: 'Formato de imagen',
  jpgJpgDesc: 'Archivos más pequeños — ideal para fotos y compartir',
  jpgPngDesc: 'Sin pérdida — máxima nitidez para páginas con mucho texto',
  jpgDpiLabel: 'Resolución',
  jpgDpi72: '72 DPI — pantalla',
  jpgDpi150: '150 DPI — recomendado',
  jpgDpi300: '300 DPI — calidad de impresión',
  jpgAction: 'Convertir a imágenes',

  img2pdfLegend: 'Tamaño de página',
  img2pdfA4Label: 'A4',
  img2pdfLetterLabel: 'Carta (US Letter)',
  img2pdfFitLabel: 'Ajustar a la imagen',
  img2pdfStandardDesc: 'Página estándar con la imagen ajustada y centrada',
  img2pdfFitDesc: 'Cada página tiene exactamente el tamaño de su imagen',
  img2pdfMarginLabel: 'Margen ({margin} pt)',
  img2pdfAction: 'Convertir a PDF',

  wordBreaksLabel: 'Insertar salto de página de Word en cada página del PDF',
  wordNote:
    'Los títulos, párrafos y listas se reconstruyen como texto real editable — las páginas escaneadas se omiten y se indican para la herramienta OCR.',
  wordAction: 'Convertir a Word',

  excelLayoutLabel: 'Diseño de hojas',
  excelSingleSheet: 'Una sola hoja (todas las páginas en orden)',
  excelSheetPerPage: 'Una hoja por cada página del PDF',
  excelNote:
    'Las columnas se reconstruyen según la posición del texto y los números se convierten en celdas numéricas reales — las páginas escaneadas se omiten y se indican para OCR.',
  excelAction: 'Convertir a Excel',

  ocrExistingLegend: 'Páginas que ya contienen texto',
  ocrSkipLabel: 'Omitirlas (recomendado)',
  ocrSkipDesc:
    'Las páginas digitales se mantienen intactas — solo se aplica OCR a las escaneadas, por lo que termina casi al instante',
  ocrAllLabel: 'Aplicar OCR a todas las páginas',
  ocrAllDesc: 'Reconoce todo el documento de nuevo, incluso las páginas con capa de texto',
  ocrOutputLegend: 'Salida',
  ocrOutBothLabel: 'PDF con búsqueda + archivo de texto',
  ocrOutBothDesc: 'Mantiene el aspecto del escaneo con texto invisible buscable, además de un .txt',
  ocrOutPdfLabel: 'Solo PDF con búsqueda',
  ocrOutPdfDesc: 'El texto se incrusta de forma invisible — Ctrl+F y seleccionar funcionan al instante',
  ocrOutTxtLabel: 'Solo archivo de texto',
  ocrOutTxtDesc: 'Extrae el texto reconocido como un archivo .txt plano',
  ocrDpiLabel: 'Resolución',
  ocrDpi150: '150 DPI — más rápido',
  ocrDpi200: '200 DPI — recomendado',
  ocrDpi300: '300 DPI — máxima precisión',
  ocrPagesLabel: 'Páginas para OCR',
  ocrPagesPlaceholder: 'Todas las páginas — o ej. 1-3,5',
  ocrAction: 'Ejecutar OCR',
};

const de: ConvertToolsUi = {
  jpgLegend: 'Bildformat',
  jpgJpgDesc: 'Kleinere Dateien — ideal für Fotos und zum Teilen',
  jpgPngDesc: 'Verlustfrei — am schärfsten für textlastige Seiten',
  jpgDpiLabel: 'Auflösung',
  jpgDpi72: '72 DPI — Bildschirm',
  jpgDpi150: '150 DPI — empfohlen',
  jpgDpi300: '300 DPI — Druckqualität',
  jpgAction: 'In Bilder umwandeln',

  img2pdfLegend: 'Seitengröße',
  img2pdfA4Label: 'A4',
  img2pdfLetterLabel: 'US Letter',
  img2pdfFitLabel: 'An Bild anpassen',
  img2pdfStandardDesc: 'Standardseite, Bild eingepasst und zentriert',
  img2pdfFitDesc: 'Jede Seite hat exakt die Größe ihres Bildes',
  img2pdfMarginLabel: 'Rand ({margin} pt)',
  img2pdfAction: 'In PDF umwandeln',

  wordBreaksLabel: 'Bei jeder PDF-Seitengrenze eine neue Word-Seite beginnen',
  wordNote:
    'Überschriften, Absätze und Listen werden als echt bearbeitbarer Text neu aufgebaut — gescannte Seiten werden übersprungen und an das OCR-Tool verwiesen.',
  wordAction: 'In Word umwandeln',

  excelLayoutLabel: 'Tabellenblatt-Layout',
  excelSingleSheet: 'Ein Blatt (alle Seiten der Reihe nach)',
  excelSheetPerPage: 'Ein Blatt pro PDF-Seite',
  excelNote:
    'Spalten werden anhand der Textpositionen rekonstruiert und Zahlen zu echten Zahlenzellen — gescannte Seiten werden übersprungen und an das OCR-Tool verwiesen.',
  excelAction: 'In Excel umwandeln',

  ocrExistingLegend: 'Seiten, die bereits Text enthalten',
  ocrSkipLabel: 'Überspringen (empfohlen)',
  ocrSkipDesc:
    'Digitale Seiten bleiben unverändert — nur gescannte Seiten werden per OCR erkannt, daher extrem schnell',
  ocrAllLabel: 'Alle Seiten mit OCR erfassen',
  ocrAllDesc: 'Erkennt das gesamte Dokument neu, auch Seiten mit vorhandenem Textlayer',
  ocrOutputLegend: 'Ausgabe',
  ocrOutBothLabel: 'Durchsuchbares PDF + Textdatei',
  ocrOutBothDesc: 'Behält das Scan-Aussehen mit unsichtbarem durchsuchbarem Text plus reiner .txt-Datei',
  ocrOutPdfLabel: 'Nur durchsuchbares PDF',
  ocrOutPdfDesc: 'Text wird unsichtbar eingebettet — Strg+F und Markieren funktionieren sofort',
  ocrOutTxtLabel: 'Nur Textdatei',
  ocrOutTxtDesc: 'Extrahiert den erkannten Text als reine .txt-Datei',
  ocrDpiLabel: 'Auflösung',
  ocrDpi150: '150 DPI — am schnellsten',
  ocrDpi200: '200 DPI — empfohlen',
  ocrDpi300: '300 DPI — am genauesten',
  ocrPagesLabel: 'Seiten für OCR',
  ocrPagesPlaceholder: 'Alle Seiten — oder z. B. 1-3,5',
  ocrAction: 'OCR starten',
};

const ru: ConvertToolsUi = {
  jpgLegend: 'Формат изображения',
  jpgJpgDesc: 'Меньший размер файла — отлично для фото и отправки',
  jpgPngDesc: 'Без потерь — максимальная чёткость для страниц с текстом',
  jpgDpiLabel: 'Разрешение',
  jpgDpi72: '72 DPI — для экрана',
  jpgDpi150: '150 DPI — рекомендуется',
  jpgDpi300: '300 DPI — качество печати',
  jpgAction: 'Конвертировать в изображения',

  img2pdfLegend: 'Размер страницы',
  img2pdfA4Label: 'A4',
  img2pdfLetterLabel: 'US Letter',
  img2pdfFitLabel: 'По размеру изображения',
  img2pdfStandardDesc: 'Стандартная страница, изображение вписано по центру',
  img2pdfFitDesc: 'Каждая страница точно совпадает с размером изображения',
  img2pdfMarginLabel: 'Поле ({margin} pt)',
  img2pdfAction: 'Конвертировать в PDF',

  wordBreaksLabel: 'Начинать новую страницу Word на границе каждой страницы PDF',
  wordNote:
    'Заголовки, абзацы и списки восстанавливаются как настоящий редактируемый текст — сканы пропускаются с подсказкой использовать OCR.',
  wordAction: 'Конвертировать в Word',

  excelLayoutLabel: 'Структура листов',
  excelSingleSheet: 'Один лист (все страницы по порядку)',
  excelSheetPerPage: 'Отдельный лист на каждую страницу PDF',
  excelNote:
    'Столбцы восстанавливаются по позициям текста, а числа становятся настоящими числовыми ячейками — сканы пропускаются с подсказкой использовать OCR.',
  excelAction: 'Конвертировать в Excel',

  ocrExistingLegend: 'Страницы, уже содержащие текст',
  ocrSkipLabel: 'Пропустить (рекомендуется)',
  ocrSkipDesc:
    'Цифровые страницы остаются без изменений — OCR применяется только к сканам, поэтому обработка идёт мгновенно',
  ocrAllLabel: 'Распознать все страницы',
  ocrAllDesc: 'Повторно распознаёт весь документ, даже страницы с текстовым слоем',
  ocrOutputLegend: 'Результат',
  ocrOutBothLabel: 'PDF с поиском + текстовый файл',
  ocrOutBothDesc: 'Сохраняет вид скана с невидимым searchable-текстом и отдельным файлом .txt',
  ocrOutPdfLabel: 'Только PDF с поиском',
  ocrOutPdfDesc: 'Текст встраивается невидимо — работают Ctrl+F и выделение текста',
  ocrOutTxtLabel: 'Только текстовый файл',
  ocrOutTxtDesc: 'Сохраняет распознанный текст как обычный .txt',
  ocrDpiLabel: 'Разрешение',
  ocrDpi150: '150 DPI — быстрее всего',
  ocrDpi200: '200 DPI — рекомендуется',
  ocrDpi300: '300 DPI — максимальная точность',
  ocrPagesLabel: 'Страницы для OCR',
  ocrPagesPlaceholder: 'Все страницы — или напр. 1-3,5',
  ocrAction: 'Запустить OCR',
};

const hi: ConvertToolsUi = {
  jpgLegend: 'इमेज फ़ॉर्मेट',
  jpgJpgDesc: 'छोटी फ़ाइलें — फ़ोटो और शेयर करने के लिए बेहतरीन',
  jpgPngDesc: 'लॉसलेस — अधिक टेक्स्ट वाले पेजों के लिए सबसे साफ़',
  jpgDpiLabel: 'रेज़ॉल्यूशन',
  jpgDpi72: '72 DPI — स्क्रीन',
  jpgDpi150: '150 DPI — अनुशंसित',
  jpgDpi300: '300 DPI — प्रिंट गुणवत्ता',
  jpgAction: 'इमेज में बदलें',

  img2pdfLegend: 'पेज का आकार',
  img2pdfA4Label: 'A4',
  img2pdfLetterLabel: 'US Letter',
  img2pdfFitLabel: 'इमेज के अनुसार',
  img2pdfStandardDesc: 'मानक पेज, इमेज बीच में समायोजित',
  img2pdfFitDesc: 'हर पेज ठीक उसकी इमेज के आकार का होगा',
  img2pdfMarginLabel: 'मार्जिन ({margin} pt)',
  img2pdfAction: 'PDF में बदलें',

  wordBreaksLabel: 'हर PDF पेज सीमा पर नया Word पेज शुरू करें',
  wordNote:
    'शीर्षक, पैराग्राफ और सूचियाँ वास्तविक संपादन योग्य टेक्स्ट के रूप में पुनर्निर्मित होती हैं — स्कैन किए गए पेजों को छोड़कर OCR टूल का सुझाव दिया जाता है।',
  wordAction: 'Word में बदलें',

  excelLayoutLabel: 'शीट लेआउट',
  excelSingleSheet: 'एक शीट (सभी पेज क्रम से)',
  excelSheetPerPage: 'प्रत्येक PDF पेज के लिए अलग शीट',
  excelNote:
    'प्रत्येक पेज पर टेक्स्ट की स्थिति से कॉलम बनाए जाते हैं और संख्याएँ असली नंबर सेल बनती हैं — स्कैन पेजों को छोड़कर OCR टूल का सुझाव दिया जाता है।',
  excelAction: 'Excel में बदलें',

  ocrExistingLegend: 'जिन पेजों में पहले से टेक्स्ट है',
  ocrSkipLabel: 'उन्हें छोड़ें (अनुशंसित)',
  ocrSkipDesc:
    'डिजिटल पेज ज्यों के त्यों रहते हैं — केवल स्कैन किए गए पेजों पर OCR चलता है, इसलिए प्रक्रिया बहुत तेज़ होती है',
  ocrAllLabel: 'हर पेज पर OCR चलाएँ',
  ocrAllDesc: 'पहले से टेक्स्ट लेयर वाले पेजों सहित पूरे दस्तावेज़ को फिर से पहचानता है',
  ocrOutputLegend: 'आउटपुट',
  ocrOutBothLabel: 'खोज योग्य PDF + टेक्स्ट फ़ाइल',
  ocrOutBothDesc: 'स्कैन का रूप बनाए रखते हुए अदृश्य खोज योग्य टेक्स्ट और साथ में .txt फ़ाइल देता है',
  ocrOutPdfLabel: 'केवल खोज योग्य PDF',
  ocrOutPdfDesc: 'टेक्स्ट फ़ाइल में अदृश्य रूप से जुड़ जाता है — Ctrl+F और टेक्स्ट चयन काम करते हैं',
  ocrOutTxtLabel: 'केवल टेक्स्ट फ़ाइल',
  ocrOutTxtDesc: 'पहचाने गए टेक्स्ट को सादी .txt फ़ाइल के रूप में निकालता है',
  ocrDpiLabel: 'रेज़ॉल्यूशन',
  ocrDpi150: '150 DPI — सबसे तेज़',
  ocrDpi200: '200 DPI — अनुशंसित',
  ocrDpi300: '300 DPI — सबसे सटीक',
  ocrPagesLabel: 'OCR के लिए पेज',
  ocrPagesPlaceholder: 'सभी पेज — या उदा. 1-3,5',
  ocrAction: 'OCR चलाएँ',
};

const zh: ConvertToolsUi = {
  jpgLegend: '图片格式',
  jpgJpgDesc: '文件更小 — 非常适合照片和分享',
  jpgPngDesc: '无损画质 — 文字密集页面最清晰',
  jpgDpiLabel: '分辨率',
  jpgDpi72: '72 DPI — 屏幕浏览',
  jpgDpi150: '150 DPI — 推荐',
  jpgDpi300: '300 DPI — 打印级画质',
  jpgAction: '转换为图片',

  img2pdfLegend: '页面尺寸',
  img2pdfA4Label: 'A4',
  img2pdfLetterLabel: 'US Letter',
  img2pdfFitLabel: '适应图片大小',
  img2pdfStandardDesc: '标准纸张大小，图片自动缩放并居中',
  img2pdfFitDesc: '每页尺寸与图片尺寸完全一致',
  img2pdfMarginLabel: '边距 ({margin} pt)',
  img2pdfAction: '转换为 PDF',

  wordBreaksLabel: '在每个 PDF 分页处强制插入 Word 分页符',
  wordNote:
    '标题、段落和列表将重建为真正可编辑的文字 — 扫描页会被跳过并提示使用 OCR 工具。',
  wordAction: '转换为 Word',

  excelLayoutLabel: '工作表布局',
  excelSingleSheet: '单个工作表（按顺序合并全部页面）',
  excelSheetPerPage: '每页 PDF 对应一个工作表',
  excelNote:
    '根据每页文字位置自动重建列结构，数字将转换为真正的数值单元格 — 扫描页会被跳过并提示使用 OCR 工具。',
  excelAction: '转换为 Excel',

  ocrExistingLegend: '已包含文字的页面',
  ocrSkipLabel: '跳过这些页面（推荐）',
  ocrSkipDesc: '原生数字页面保持原样 — 仅对扫描页执行 OCR，处理速度极快',
  ocrAllLabel: '对所有页面执行 OCR',
  ocrAllDesc: '重新识别整个文档，即使页面已有文字层',
  ocrOutputLegend: '输出格式',
  ocrOutBothLabel: '可搜索 PDF + 纯文本文件 (.txt)',
  ocrOutBothDesc: '保留扫描外观并在底层嵌入可搜索透明文字，同时导出 .txt 文本',
  ocrOutPdfLabel: '仅可搜索 PDF',
  ocrOutPdfDesc: '文字透明嵌入文件中 — Ctrl+F 搜索和文字选中均可直接使用',
  ocrOutTxtLabel: '仅纯文本文件 (.txt)',
  ocrOutTxtDesc: '将识别出的文字导出为纯 .txt 文件',
  ocrDpiLabel: '分辨率',
  ocrDpi150: '150 DPI — 最快',
  ocrDpi200: '200 DPI — 推荐',
  ocrDpi300: '300 DPI — 最高精度',
  ocrPagesLabel: '要识别的页面',
  ocrPagesPlaceholder: '全部页面 — 或例如 1-3,5',
  ocrAction: '开始 OCR 识别',
};

const ja: ConvertToolsUi = {
  jpgLegend: '画像形式',
  jpgJpgDesc: 'ファイルサイズが小さい — 写真や共有に最適',
  jpgPngDesc: 'ロスレス — 文字が多いページを最も鮮明に保存',
  jpgDpiLabel: '解像度',
  jpgDpi72: '72 DPI — 画面表示用',
  jpgDpi150: '150 DPI — 推奨',
  jpgDpi300: '300 DPI — 印刷品質',
  jpgAction: '画像に変換',

  img2pdfLegend: 'ページサイズ',
  img2pdfA4Label: 'A4',
  img2pdfLetterLabel: 'US Letter',
  img2pdfFitLabel: '画像に合わせる',
  img2pdfStandardDesc: '標準ページサイズに画像を中央配置',
  img2pdfFitDesc: '各ページが画像本来のサイズになります',
  img2pdfMarginLabel: '余白 ({margin} pt)',
  img2pdfAction: 'PDF に変換',

  wordBreaksLabel: 'PDF のページ区切りごとに Word の改ページを挿入',
  wordNote:
    '見出し・段落・リストを実際に編集可能なテキストとして再構築します — スキャンページはスキップされ、OCR ツールをご案内します。',
  wordAction: 'Word に変換',

  excelLayoutLabel: 'シートレイアウト',
  excelSingleSheet: '1つのシートにまとめる（全ページを順に）',
  excelSheetPerPage: 'PDF の1ページにつき1シート',
  excelNote:
    '各ページの文字配置から列を再構築し、数値は計算可能なセルに変換します — スキャンページはスキップされ、OCR ツールをご案内します。',
  excelAction: 'Excel に変換',

  ocrExistingLegend: 'すでにテキストを含むページ',
  ocrSkipLabel: 'スキップする（推奨）',
  ocrSkipDesc:
    'デジタル生成ページはそのまま維持し、スキャンページのみ OCR を実行するため高速に完了します',
  ocrAllLabel: 'すべてのページに OCR を実行',
  ocrAllDesc: '既存のテキスト層があるページも含め、文書全体を再認識します',
  ocrOutputLegend: '出力形式',
  ocrOutBothLabel: '検索可能 PDF + テキストファイル (.txt)',
  ocrOutBothDesc: 'スキャン見た目の下に透明な検索用テキストを埋め込み、さらに .txt も出力します',
  ocrOutPdfLabel: '検索可能 PDF のみ',
  ocrOutPdfDesc: '透明テキストを埋め込み — Ctrl+F 検索やテキスト選択が可能になります',
  ocrOutTxtLabel: 'テキストファイル (.txt) のみ',
  ocrOutTxtDesc: '認識したテキストをプレーンな .txt として抽出します',
  ocrDpiLabel: '解像度',
  ocrDpi150: '150 DPI — 最速',
  ocrDpi200: '200 DPI — 推奨',
  ocrDpi300: '300 DPI — 最高精度',
  ocrPagesLabel: 'OCR 対象ページ',
  ocrPagesPlaceholder: '全ページ — または例: 1-3,5',
  ocrAction: 'OCR を実行',
};

export const CONVERT_TOOLS_UI: Record<Locale, ConvertToolsUi> = {
  en,
  my,
  es,
  de,
  ru,
  hi,
  zh,
  ja,
};
