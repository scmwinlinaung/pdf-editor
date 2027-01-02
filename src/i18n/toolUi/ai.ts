import type { Locale } from '../index';

export interface AiToolsUi {
  ttsVoiceLabel: string;
  ttsSpeedLabel: string;
  ttsNote: string;
  ttsAction: string;

  sttMicDenied: string;
  sttRecordHeading: string;
  sttStartBtn: string;
  sttDropHint: string;
  sttStopBtn: string;
  sttTranscribeRecBtn: string;
  sttRecordAgainBtn: string;
  sttLangLabel: string;
  sttOutputLegend: string;
  sttOutBothLabel: string;
  sttOutBothDesc: string;
  sttOutPdfLabel: string;
  sttOutPdfDesc: string;
  sttNote: string;
  sttAction: string;

  sumLengthLabel: string;
  sumLenShort: string;
  sumLenMedium: string;
  sumLenDetailed: string;
  sumFormatLabel: string;
  sumFmtParagraph: string;
  sumFmtBullets: string;
  sumNoWebGpu: string;
  sumNote: string;
  sumExtractiveBadgePrefix: string;
  sumExtractiveBadgeHighlight: string;
  sumExtractiveBadgeSuffix: string;
  sumAction: string;
}

const en: AiToolsUi = {
  ttsVoiceLabel: 'Voice',
  ttsSpeedLabel: 'Speaking speed',
  ttsNote:
    'First conversion downloads the voice model once (~90 MB) — your browser caches it afterwards, and everything stays on your device.',
  ttsAction: 'Convert to Speech',

  sttMicDenied: 'Microphone access was denied — you can upload an audio file instead.',
  sttRecordHeading: 'Record your voice',
  sttStartBtn: 'Start recording',
  sttDropHint: 'Or drop an audio file below — the result is the same.',
  sttStopBtn: 'Stop',
  sttTranscribeRecBtn: 'Transcribe this recording',
  sttRecordAgainBtn: 'Record again',
  sttLangLabel: 'Language',
  sttOutputLegend: 'Output',
  sttOutBothLabel: 'Transcript PDF + text file',
  sttOutBothDesc: 'The formatted document, plus a plain .txt for easy editing',
  sttOutPdfLabel: 'PDF only',
  sttOutPdfDesc: 'Just the formatted transcript document',
  sttNote:
    'First transcription downloads the recognition model once (~40 MB) — your browser caches it afterwards, and everything stays on your device.',
  sttAction: 'Transcribe',

  sumLengthLabel: 'Summary length',
  sumLenShort: 'Short (2–3 sentences)',
  sumLenMedium: 'Medium (1–2 paragraphs)',
  sumLenDetailed: 'Detailed (all main points)',
  sumFormatLabel: 'Format',
  sumFmtParagraph: 'Paragraph',
  sumFmtBullets: 'Bullet points',
  sumNoWebGpu:
    'WebGPU is not available in this browser — using instant extractive mode locally with no AI model download. For abstractive AI summaries, open this page in the latest Chrome, Edge, or Safari with WebGPU enabled.',
  sumNote:
    'Runs on-device AI with WebGPU when available (~570 MB one-time download, cached in your browser), or falls back automatically to instant local extractive summarization with zero download.',
  sumExtractiveBadgePrefix: 'Generated with',
  sumExtractiveBadgeHighlight: 'fast extractive mode',
  sumExtractiveBadgeSuffix: '(WebGPU unavailable — zero model download, 100% local).',
  sumAction: 'Summarize',
};

const my: AiToolsUi = {
  ttsVoiceLabel: 'အသံ',
  ttsSpeedLabel: 'ပြောနှုန်း',
  ttsNote:
    'ပထမဆုံးအကြိမ်တွင် အသံမော်ဒယ် (~90 MB) ကို တစ်ကြိမ်တည်း ဒေါင်းလုဒ်လုပ်ပြီး ဘရောက်ဇာတွင် သိမ်းဆည်းထားပါမည် — အားလုံးသည် သင့်စက်ထဲတွင်သာ လုပ်ဆောင်သည်။',
  ttsAction: 'အသံအဖြစ် ပြောင်းလဲမည်',

  sttMicDenied: 'မိုက်ခရိုဖုန်း ခွင့်ပြုချက် ငြင်းပယ်ခံရသည် — အသံဖိုင်တင်၍ အသုံးပြုနိုင်ပါသည်။',
  sttRecordHeading: 'သင့်အသံကို အသံသွင်းပါ',
  sttStartBtn: 'အသံသွင်း စတင်မည်',
  sttDropHint: 'သို့မဟုတ် အောက်တွင် အသံဖိုင်တင်ပါ — ရလဒ်သည် အတူတူပင်ဖြစ်သည်။',
  sttStopBtn: 'ရပ်မည်',
  sttTranscribeRecBtn: 'ဤအသံဖိုင်ကို စာသားပြောင်းမည်',
  sttRecordAgainBtn: 'ပြန်လည်အသံသွင်းမည်',
  sttLangLabel: 'ဘာသာစကား',
  sttOutputLegend: 'ထွက်ရှိမည့်ဖိုင်',
  sttOutBothLabel: 'စာသားကူးပြောင်းထားသော PDF + .txt ဖိုင်',
  sttOutBothDesc: 'ပုံစံချထားသော စာရွက်စာတမ်းနှင့် တည်းဖြတ်ရလွယ်ကူသော .txt ဖိုင်',
  sttOutPdfLabel: 'PDF သာ',
  sttOutPdfDesc: 'ပုံစံချထားသော စာသားစာရွက်စာတမ်းသာ',
  sttNote:
    'ပထမဆုံးအကြိမ်တွင် အသံမှတ်ပုံတမ်းမော်ဒယ် (~40 MB) ကို တစ်ကြိမ်တည်း ဒေါင်းလုဒ်လုပ်ပြီး ဘရောက်ဇာတွင် သိမ်းဆည်းထားပါမည် — အားလုံး သင့်စက်ထဲတွင်သာ လုပ်ဆောင်သည်။',
  sttAction: 'စာသားပြောင်းမည်',

  sumLengthLabel: 'အကျဉ်းချုပ် အရှည်',
  sumLenShort: 'အတို (ဝါကျ ၂–၃ ကြောင်း)',
  sumLenMedium: 'အလယ်အလတ် (စာပိုဒ် ၁–၂ ပိုဒ်)',
  sumLenDetailed: 'အသေးစိတ် (အဓိကအချက်အားလုံး)',
  sumFormatLabel: 'ပုံစံ',
  sumFmtParagraph: 'စာပိုဒ်ပုံစံ',
  sumFmtBullets: 'အချက်လိုက် စာရင်း',
  sumNoWebGpu:
    'ဤဘရောက်ဇာတွင် WebGPU မရနိုင်ပါ — AI မော်ဒယ်ဒေါင်းလုဒ်မလုပ်ဘဲ စက်တွင်း အမြန်အနှစ်ချုပ်နည်းဖြင့် အသုံးပြုပါမည်။ AI အကျဉ်းချုပ်အတွက် WebGPU ဖွင့်ထားသော Chrome၊ Edge သို့မဟုတ် Safari နောက်ဆုံးဗားရှင်းတွင် ဖွင့်ပါ။',
  sumNote:
    'WebGPU ရရှိပါက စက်တွင်း AI (~570 MB တစ်ကြိမ်တည်း ဒေါင်းလုဒ်လုပ်၍ ဘရောက်ဇာတွင် သိမ်းထားသည်) ဖြင့် လုပ်ဆောင်ပြီး မရရှိပါက ဒေါင်းလုဒ်လုံးဝမလိုသော အမြန်အနှစ်ချုပ်နည်းသို့ အလိုအလျောက် ပြောင်းပေးသည်။',
  sumExtractiveBadgePrefix: 'ထုတ်လုပ်ပုံ —',
  sumExtractiveBadgeHighlight: 'အမြန်အနှစ်ချုပ်နည်း',
  sumExtractiveBadgeSuffix: '(WebGPU မရနိုင်သဖြင့် မော်ဒယ်ဒေါင်းလုဒ်လုံးဝမလိုဘဲ ၁၀၀% စက်တွင်းသုံး)။',
  sumAction: 'အကျဉ်းချုပ်မည်',
};

const es: AiToolsUi = {
  ttsVoiceLabel: 'Voz',
  ttsSpeedLabel: 'Velocidad de lectura',
  ttsNote:
    'La primera conversión descarga el modelo de voz una sola vez (~90 MB) — luego tu navegador lo guarda en caché y todo permanece en tu dispositivo.',
  ttsAction: 'Convertir a voz',

  sttMicDenied: 'Se denegó el acceso al micrófono — puedes subir un archivo de audio en su lugar.',
  sttRecordHeading: 'Graba tu voz',
  sttStartBtn: 'Iniciar grabación',
  sttDropHint: 'O suelta un archivo de audio abajo — el resultado es el mismo.',
  sttStopBtn: 'Detener',
  sttTranscribeRecBtn: 'Transcribir esta grabación',
  sttRecordAgainBtn: 'Grabar de nuevo',
  sttLangLabel: 'Idioma',
  sttOutputLegend: 'Salida',
  sttOutBothLabel: 'PDF de transcripción + archivo de texto',
  sttOutBothDesc: 'El documento formateado más un archivo .txt para editar fácilmente',
  sttOutPdfLabel: 'Solo PDF',
  sttOutPdfDesc: 'Solo el documento de transcripción formateado',
  sttNote:
    'La primera transcripción descarga el modelo de reconocimiento una vez (~40 MB) — luego se almacena en caché y todo ocurre en tu dispositivo.',
  sttAction: 'Transcribir',

  sumLengthLabel: 'Extensión del resumen',
  sumLenShort: 'Corto (2–3 frases)',
  sumLenMedium: 'Medio (1–2 párrafos)',
  sumLenDetailed: 'Detallado (todos los puntos clave)',
  sumFormatLabel: 'Formato',
  sumFmtParagraph: 'Párrafos',
  sumFmtBullets: 'Viñetas',
  sumNoWebGpu:
    'WebGPU no está disponible en este navegador — se usará el modo extractivo instantáneo local sin descargar ningún modelo de IA. Para resúmenes con IA abstractiva, abre esta página en la última versión de Chrome, Edge o Safari con WebGPU activado.',
  sumNote:
    'Usa IA local con WebGPU cuando está disponible (~570 MB de descarga única en caché) o cambia automáticamente al modo extractivo instantáneo sin descargas.',
  sumExtractiveBadgePrefix: 'Generado con',
  sumExtractiveBadgeHighlight: 'modo extractivo rápido',
  sumExtractiveBadgeSuffix: '(WebGPU no disponible — sin descarga de modelo, 100 % local).',
  sumAction: 'Resumir',
};

const de: AiToolsUi = {
  ttsVoiceLabel: 'Stimme',
  ttsSpeedLabel: 'Sprechgeschwindigkeit',
  ttsNote:
    'Beim ersten Mal wird das Stimmmodell einmalig (~90 MB) geladen — danach cached dein Browser es und alles bleibt auf deinem Gerät.',
  ttsAction: 'In Sprache umwandeln',

  sttMicDenied: 'Mikrofonzugriff wurde verweigert — du kannst stattdessen eine Audiodatei hochladen.',
  sttRecordHeading: 'Stimme aufnehmen',
  sttStartBtn: 'Aufnahme starten',
  sttDropHint: 'Oder unten eine Audiodatei ablegen — das Ergebnis ist identisch.',
  sttStopBtn: 'Stopp',
  sttTranscribeRecBtn: 'Diese Aufnahme transkribieren',
  sttRecordAgainBtn: 'Erneut aufnehmen',
  sttLangLabel: 'Sprache',
  sttOutputLegend: 'Ausgabe',
  sttOutBothLabel: 'Transkript-PDF + Textdatei',
  sttOutBothDesc: 'Das formatierte Dokument plus reine .txt-Datei zum einfachen Bearbeiten',
  sttOutPdfLabel: 'Nur PDF',
  sttOutPdfDesc: 'Nur das formatierte Transkript-Dokument',
  sttNote:
    'Bei der ersten Transkription wird das Modell einmalig (~40 MB) geladen — danach bleibt es im Browser-Cache auf deinem Gerät.',
  sttAction: 'Transkribieren',

  sumLengthLabel: 'Länge der Zusammenfassung',
  sumLenShort: 'Kurz (2–3 Sätze)',
  sumLenMedium: 'Mittel (1–2 Absätze)',
  sumLenDetailed: 'Ausführlich (alle Kernpunkte)',
  sumFormatLabel: 'Format',
  sumFmtParagraph: 'Fließtext',
  sumFmtBullets: 'Stichpunkte',
  sumNoWebGpu:
    'WebGPU ist in diesem Browser nicht verfügbar — es wird der schnelle lokale Extraktiv-Modus ohne KI-Download genutzt. Für abstraktive KI-Zusammenfassungen öffne diese Seite im aktuellen Chrome, Edge oder Safari mit WebGPU.',
  sumNote:
    'Nutzt lokale KI per WebGPU (~570 MB einmaliger Download, im Browser zwischengespeichert) oder wechselt automatisch zum sofortigen Extraktiv-Modus ganz ohne Download.',
  sumExtractiveBadgePrefix: 'Erstellt im',
  sumExtractiveBadgeHighlight: 'schnellen Extraktiv-Modus',
  sumExtractiveBadgeSuffix: '(WebGPU nicht verfügbar — kein Modell-Download, 100 % lokal).',
  sumAction: 'Zusammenfassen',
};

const ru: AiToolsUi = {
  ttsVoiceLabel: 'Голос',
  ttsSpeedLabel: 'Скорость речи',
  ttsNote:
    'При первом запуске голосовая модель загружается один раз (~90 МБ), затем кэшируется браузером — всё работает локально на вашем устройстве.',
  ttsAction: 'Озвучить в речь',

  sttMicDenied: 'Доступ к микрофону запрещён — вместо этого вы можете загрузить аудиофайл.',
  sttRecordHeading: 'Запишите голос',
  sttStartBtn: 'Начать запись',
  sttDropHint: 'Или перетащите аудиофайл ниже — результат будет тем же.',
  sttStopBtn: 'Стоп',
  sttTranscribeRecBtn: 'Расшифровать эту запись',
  sttRecordAgainBtn: 'Записать заново',
  sttLangLabel: 'Язык',
  sttOutputLegend: 'Результат',
  sttOutBothLabel: 'PDF с расшифровкой + текстовый файл',
  sttOutBothDesc: 'Оформленный документ плюс обычный .txt для удобного редактирования',
  sttOutPdfLabel: 'Только PDF',
  sttOutPdfDesc: 'Только оформленный PDF-документ с расшифровкой',
  sttNote:
    'При первом запуске модель распознавания загружается один раз (~40 МБ) и сохраняется в кэше браузера на вашем устройстве.',
  sttAction: 'Распознать речь',

  sumLengthLabel: 'Длина резюме',
  sumLenShort: 'Краткое (2–3 предложения)',
  sumLenMedium: 'Среднее (1–2 абзаца)',
  sumLenDetailed: 'Подробное (все основные тезисы)',
  sumFormatLabel: 'Формат',
  sumFmtParagraph: 'Абзацы',
  sumFmtBullets: 'Список пунктов',
  sumNoWebGpu:
    'WebGPU недоступен в этом браузере — используется мгновенный локальный экстрактивный режим без загрузки ИИ-модели. Для абстрактного ИИ-резюме откройте страницу в актуальных Chrome, Edge или Safari с WebGPU.',
  sumNote:
    'Использует локальный ИИ через WebGPU (~570 МБ однократной загрузки в кэш браузера), а при его отсутствии автоматически переключается на мгновенное локальное резюме без загрузок.',
  sumExtractiveBadgePrefix: 'Создано в',
  sumExtractiveBadgeHighlight: 'быстром экстрактивном режиме',
  sumExtractiveBadgeSuffix: '(WebGPU недоступен — без загрузки модели, 100% локально).',
  sumAction: 'Сделать резюме',
};

const hi: AiToolsUi = {
  ttsVoiceLabel: 'आवाज़',
  ttsSpeedLabel: 'बोलने की गति',
  ttsNote:
    'पहली बार वॉइस मॉडल (~90 MB) एक बार डाउनलोड होता है — उसके बाद ब्राउज़र इसे कैश रखता है और सब कुछ आपके डिवाइस पर ही रहता है।',
  ttsAction: 'स्पीच में बदलें',

  sttMicDenied: 'माइक्रोफ़ोन की अनुमति अस्वीकार की गई — आप इसके बजाय ऑडियो फ़ाइल अपलोड कर सकते हैं।',
  sttRecordHeading: 'अपनी आवाज़ रिकॉर्ड करें',
  sttStartBtn: 'रिकॉर्डिंग शुरू करें',
  sttDropHint: 'या नीचे ऑडियो फ़ाइल ड्रॉप करें — परिणाम समान रहेगा।',
  sttStopBtn: 'रोकें',
  sttTranscribeRecBtn: 'इस रिकॉर्डिंग को टेक्स्ट में बदलें',
  sttRecordAgainBtn: 'फिर से रिकॉर्ड करें',
  sttLangLabel: 'भाषा',
  sttOutputLegend: 'आउटपुट',
  sttOutBothLabel: 'ट्रांसक्रिप्ट PDF + टेक्स्ट फ़ाइल',
  sttOutBothDesc: 'फ़ॉर्मेटेड दस्तावेज़ के साथ आसान संपादन के लिए सादी .txt फ़ाइल',
  sttOutPdfLabel: 'केवल PDF',
  sttOutPdfDesc: 'केवल फ़ॉर्मेटेड ट्रांसक्रिप्ट दस्तावेज़',
  sttNote:
    'पहली बार पहचान मॉडल (~40 MB) एक बार डाउनलोड होता है — उसके बाद ब्राउज़र कैश में सुरक्षित रहता है।',
  sttAction: 'ट्रांसक्राइब करें',

  sumLengthLabel: 'सारांश की लंबाई',
  sumLenShort: 'संक्षिप्त (2–3 वाक्य)',
  sumLenMedium: 'मध्यम (1–2 अनुच्छेद)',
  sumLenDetailed: 'विस्तृत (सभी मुख्य बिंदु)',
  sumFormatLabel: 'फ़ॉर्मेट',
  sumFmtParagraph: 'अनुच्छेद',
  sumFmtBullets: 'बुलेट पॉइंट्स',
  sumNoWebGpu:
    'इस ब्राउज़र में WebGPU उपलब्ध नहीं है — बिना AI मॉडल डाउनलोड किए त्वरित लोकल एक्सट्रैक्टिव मोड का उपयोग होगा। AI सारांश के लिए WebGPU सक्षम नवीनतम Chrome, Edge या Safari में खोलें।',
  sumNote:
    'उपलब्ध होने पर WebGPU द्वारा ऑन-डिवाइस AI (~570 MB एक बार डाउनलोड, ब्राउज़र में कैश) चलता है, अन्यथा बिना किसी डाउनलोड के तुरंत लोकल सारांश मोड अपने आप चलता है।',
  sumExtractiveBadgePrefix: 'तैयार किया गया:',
  sumExtractiveBadgeHighlight: 'तेज़ एक्सट्रैक्टिव मोड',
  sumExtractiveBadgeSuffix: '(WebGPU अनुपलब्ध — शून्य मॉडल डाउनलोड, 100% लोकल)।',
  sumAction: 'सारांश बनाएँ',
};

const zh: AiToolsUi = {
  ttsVoiceLabel: '朗读声音',
  ttsSpeedLabel: '语速',
  ttsNote: '首次转换会一次性下载语音模型（约 90 MB），之后浏览器会自动缓存，所有处理均在你的设备本地完成。',
  ttsAction: '转换为语音',

  sttMicDenied: '麦克风权限被拒绝 — 你可以改为直接上传音频文件。',
  sttRecordHeading: '录制你的语音',
  sttStartBtn: '开始录音',
  sttDropHint: '或在下方拖放音频文件 — 效果完全一致。',
  sttStopBtn: '停止',
  sttTranscribeRecBtn: '转写这段录音',
  sttRecordAgainBtn: '重新录制',
  sttLangLabel: '识别语言',
  sttOutputLegend: '输出格式',
  sttOutBothLabel: '转写 PDF + 纯文本文件 (.txt)',
  sttOutBothDesc: '排版后的文档加上方便编辑的纯文本 .txt',
  sttOutPdfLabel: '仅 PDF',
  sttOutPdfDesc: '仅导出排版后的转写 PDF 文档',
  sttNote: '首次转写会一次性下载语音识别模型（约 40 MB），之后由浏览器缓存，所有音频不离开你的设备。',
  sttAction: '开始转写',

  sumLengthLabel: '摘要长度',
  sumLenShort: '简短（2–3 句话）',
  sumLenMedium: '适中（1–2 个段落）',
  sumLenDetailed: '详细（涵盖全部要点）',
  sumFormatLabel: '格式',
  sumFmtParagraph: '段落形式',
  sumFmtBullets: '要点列表',
  sumNoWebGpu:
    '当前浏览器不支持 WebGPU — 将直接使用本地快速提取模式，无需下载 AI 模型。如需生成式 AI 摘要，请在支持 WebGPU 的最新版 Chrome、Edge 或 Safari 中打开此页面。',
  sumNote:
    '支持 WebGPU 时运行设备端本地 AI（约 570 MB 一次性下载并缓存），否则自动切换为零下载的本地即时提取摘要。',
  sumExtractiveBadgePrefix: '已通过',
  sumExtractiveBadgeHighlight: '快速提取模式',
  sumExtractiveBadgeSuffix: '生成（WebGPU 不可用 — 零模型下载，100% 本地运行）。',
  sumAction: '生成摘要',
};

const ja: AiToolsUi = {
  ttsVoiceLabel: '音声',
  ttsSpeedLabel: '再生速度',
  ttsNote:
    '初回変換時に音声モデル（約 90 MB）を一度だけダウンロードします。以降はブラウザにキャッシュされ、すべて端末内で完結します。',
  ttsAction: '音声に変換',

  sttMicDenied: 'マイクへのアクセスが拒否されました — 代わりに音声ファイルをアップロードできます。',
  sttRecordHeading: '音声を録音',
  sttStartBtn: '録音を開始',
  sttDropHint: 'または下に音声ファイルをドロップしても同じ結果になります。',
  sttStopBtn: '停止',
  sttTranscribeRecBtn: 'この録音を文字起こし',
  sttRecordAgainBtn: '録音し直す',
  sttLangLabel: '言語',
  sttOutputLegend: '出力形式',
  sttOutBothLabel: '文字起こし PDF + テキスト (.txt)',
  sttOutBothDesc: '整形済みドキュメントに加え、編集しやすい .txt ファイルも出力',
  sttOutPdfLabel: 'PDF のみ',
  sttOutPdfDesc: '整形済みの文字起こし PDF のみ',
  sttNote:
    '初回文字起こし時に認識モデル（約 40 MB）を一度だけダウンロードします。以降はブラウザにキャッシュされ、すべて端末内で完結します。',
  sttAction: '文字起こしを開始',

  sumLengthLabel: '要約の長さ',
  sumLenShort: '短め（2〜3 文）',
  sumLenMedium: '標準（1〜2 段落）',
  sumLenDetailed: '詳細（主要ポイントすべて）',
  sumFormatLabel: '形式',
  sumFmtParagraph: '段落形式',
  sumFmtBullets: '箇条書き',
  sumNoWebGpu:
    'このブラウザでは WebGPU が利用できません — AI モデルをダウンロードせず、即時ローカル抽出モードで要約します。生成 AI 要約を使うには WebGPU 対応の最新 Chrome・Edge・Safari で開いてください。',
  sumNote:
    'WebGPU 対応時はオンデバイス AI（約 570 MB を初回のみダウンロード・キャッシュ）を使用し、非対応時はダウンロード不要のローカル抽出要約に自動で切り替わります。',
  sumExtractiveBadgePrefix: '生成方式:',
  sumExtractiveBadgeHighlight: '高速ローカル抽出モード',
  sumExtractiveBadgeSuffix: '（WebGPU 非対応 — モデルダウンロード不要、100% ローカル処理）。',
  sumAction: '要約する',
};

export const AI_TOOLS_UI: Record<Locale, AiToolsUi> = {
  en,
  my,
  es,
  de,
  ru,
  hi,
  zh,
  ja,
};
