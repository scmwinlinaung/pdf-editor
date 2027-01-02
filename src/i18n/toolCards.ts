// Client-safe localized tool names & taglines (kept tiny so full SEO
// toolLocales stay server-only). Generated from src/i18n/toolLocales/*.ts.
import type { Locale } from "./index";

export interface ToolCardText {
  name: string;
  tagline: string;
}

export const TOOL_CARDS: Record<Locale, Record<string, ToolCardText>> = {
  en: {
    "merge-pdf": {
      "name": "Merge PDF",
      "tagline": "Combine multiple PDFs into one document — in your order, in seconds."
    },
    "split-pdf": {
      "name": "Split PDF",
      "tagline": "Extract specific pages or split a PDF into single pages."
    },
    "organize-pdf": {
      "name": "Organize PDF",
      "tagline": "Reorder, rotate, and delete pages with a visual page overview."
    },
    "compress-pdf": {
      "name": "Compress PDF",
      "tagline": "Shrink PDF file size while keeping documents sharp and readable."
    },
    "pdf-to-jpg": {
      "name": "PDF to JPG",
      "tagline": "Turn every PDF page into a high-quality JPG image."
    },
    "pdf-to-word": {
      "name": "PDF to Word",
      "tagline": "Turn your PDF into an editable Word document — headings, paragraphs, and lists preserved."
    },
    "pdf-to-excel": {
      "name": "PDF to Excel",
      "tagline": "Extract rows, columns, and tables from your PDF into a clean spreadsheet."
    },
    "pdf-to-speech": {
      "name": "PDF to Speech",
      "tagline": "Natural AI voices read your documents aloud — generated right in your browser."
    },
    "speech-to-pdf": {
      "name": "Speech to PDF",
      "tagline": "Record your voice or upload audio — get a tidy transcript PDF, generated on your device."
    },
    "jpg-to-pdf": {
      "name": "JPG to PDF",
      "tagline": "Combine JPG and PNG images into a single, tidy PDF document."
    },
    "ocr-pdf": {
      "name": "OCR PDF",
      "tagline": "Recognize text in scanned PDFs right in your browser — searchable, selectable, copyable."
    },
    "protect-pdf": {
      "name": "Protect PDF",
      "tagline": "Add a password and permissions to keep your document private."
    },
    "unlock-pdf": {
      "name": "Unlock PDF",
      "tagline": "Unlock PDFs you own — the password never leaves your device."
    },
    "post-quantum-encryption": {
      "name": "Post-Quantum Encrypt",
      "tagline": "Quantum-safe encryption with a password or your own ML-KEM key — everything stays in your browser."
    },
    "sign-pdf": {
      "name": "Sign PDF",
      "tagline": "Draw or type a signature and place it anywhere on the document."
    },
    "edit-pdf": {
      "name": "Edit PDF",
      "tagline": "Add text and images, fix existing content — secure PDF editing right in your browser."
    },
    "watermark-pdf": {
      "name": "Watermark PDF",
      "tagline": "Stamp text across your pages — diagonal, transparent, and unmistakably yours."
    },
    "page-numbers": {
      "name": "Add Page Numbers",
      "tagline": "Insert page numbers with custom format, position, and range."
    },
    "summarize-pdf": {
      "name": "Summarize PDF",
      "tagline": "A concise AI summary of your document, generated entirely in your browser."
    },
    "fill-pdf-forms": {
      "name": "Fill PDF Forms",
      "tagline": "Fill interactive PDF text fields, checkboxes, radio buttons, and dropdowns right in your browser."
    }
  },
  my: {
    "merge-pdf": {
      "name": "PDF ပေါင်းရန်",
      "tagline": "PDF ဖိုင်များစွာကို သင်လိုချင်သောအစီအစဉ်အတိုင်း တစ်ဖိုင်တည်းအဖြစ် စက္ကန့်ပိုင်းအတွင်း ပေါင်းပါ။"
    },
    "split-pdf": {
      "name": "PDF ခွဲရန်",
      "tagline": "လိုချင်သောစာမျက်နှာများကို သီးသန့်ထုတ်ယူပါ သို့မဟုတ် တစ်မျက်နှာချင်း ဖိုင်ခွဲပါ။"
    },
    "organize-pdf": {
      "name": "PDF စီစဉ်ရန်",
      "tagline": "စာမျက်နှာများကို အစီအစဉ်ပြောင်းခြင်း၊ လှည့်ခြင်းနှင့် ဖျက်ခြင်းများ ပြုလုပ်ပါ။"
    },
    "compress-pdf": {
      "name": "PDF ဖိုင်သေးရန်",
      "tagline": "စာသားနှင့်ပုံများ ကြည်လင်မှုမကျဘဲ PDF ဖိုင်အရွယ်အစားကို သေးငယ်အောင် လျှော့ချပါ။"
    },
    "pdf-to-jpg": {
      "name": "PDF မှ JPG",
      "tagline": "PDF စာမျက်နှာတိုင်းကို ကြည်လင်သော JPG ပုံများအဖြစ် ပြောင်းပါ သို့မဟုတ် ZIP ဖြင့် ဒေါင်းလုဒ်လုပ်ပါ။"
    },
    "pdf-to-word": {
      "name": "PDF မှ Word",
      "tagline": "စာသားပါသော PDF ဖိုင်ကို ပြင်ဆင်နိုင်သော Word (.docx) ဖိုင်အဖြစ် ပြောင်းလဲပါ။"
    },
    "pdf-to-excel": {
      "name": "PDF မှ Excel",
      "tagline": "PDF အတွင်းမှ ဇယားများနှင့် အတန်းများကို Excel (.xlsx) ဖိုင်အဖြစ် သပ်ရပ်စွာ ထုတ်ယူပါ။"
    },
    "pdf-to-speech": {
      "name": "PDF မှ အသံ (MP3)",
      "tagline": "ကိုယ်ပိုင်စက်ထဲမှ AI အသံ ၆ မျိုးဖြင့် PDF ကို ဖတ်ပြပြီး MP3 ဒေါင်းလုဒ်လုပ်ပါ။"
    },
    "speech-to-pdf": {
      "name": "အသံမှ PDF",
      "tagline": "မိုက်ခရိုဖုန်းဖြင့် ပြောဆိုခြင်း သို့မဟုတ် အောဒီယိုဖိုင်ထည့်၍ သပ်ရပ်သော PDF မှတ်တမ်း ရယူပါ။"
    },
    "jpg-to-pdf": {
      "name": "JPG မှ PDF",
      "tagline": "JPG နှင့် PNG ပုံများကို တစ်ဖိုင်တည်းသော PDF စာရွက်စာတမ်းအဖြစ် စုစည်းပါ။"
    },
    "ocr-pdf": {
      "name": "OCR PDF",
      "tagline": "စကင်လုပ်ထားသော PDF များကို ရှာဖွေနိုင်ပြီး ကူးယူနိုင်သော စာသားပါသည့် PDF အဖြစ် ပြောင်းပါ။"
    },
    "protect-pdf": {
      "name": "PDF စကားဝှက်ထည့်ရန်",
      "tagline": "AES-256 ဖြင့် PDF ကိုလုံခြုံစွာ ဝှက်စာပြောင်းပြီး ပရင့်နှင့်ကူးယူခွင့်များကို ထိန်းချုပ်ပါ။"
    },
    "unlock-pdf": {
      "name": "PDF စကားဝှက်ဖြုတ်ရန်",
      "tagline": "စကားဝှက်သိထားသော ကိုယ်ပိုင် PDF ဖိုင်မှ စကားဝှက်ကန့်သတ်ချက်ကို ဖယ်ရှားပါ။"
    },
    "post-quantum-encryption": {
      "name": "Post-Quantum ဝှက်စာစနစ်",
      "tagline": "ML-KEM / X-Wing ကွမ်တမ်ခုခံ ဝှက်စာစနစ်ဖြင့် PDF ဖိုင်များကို ဝှက်ပြီး ပြန်ဖွင့်ပါ။"
    },
    "sign-pdf": {
      "name": "PDF လက်မှတ်ထိုးရန်",
      "tagline": "လက်မှတ်ကို ရေးဆွဲခြင်း၊ စာရိုက်ခြင်း သို့မဟုတ် ပုံတင်ခြင်းဖြင့် မည်သည့်စာမျက်နှာတွင်မဆို ထည့်ပါ။"
    },
    "edit-pdf": {
      "name": "PDF တည်းဖြတ်ရန်",
      "tagline": "မူလဖောင့်အတိုင်း စာသားပြင်ဆင်ပါ၊ စာသား/ပုံ/လက်မှတ်/တံဆိပ်တော် ထည့်ပြီး တိုက်ရိုက်ပရင့်ထုတ်ပါ သို့မဟုတ် Word/Excel ထုတ်ပါ။"
    },
    "watermark-pdf": {
      "name": "PDF ရေစာထည့်ရန်",
      "tagline": "စာသား၊ မှိန်ဖျော့မှု၊ ထောင့်ချိုးနှင့် နေရာကို စိတ်ကြိုက်ချိန်ညှိပြီး စာမျက်နှာများပေါ် ရေစာတင်ပါ။"
    },
    "page-numbers": {
      "name": "စာမျက်နှာနံပါတ်ထည့်ရန်",
      "tagline": "ပုံစံ၊ နေရာနှင့် စာမျက်နှာအပိုင်းအခြား စိတ်ကြိုက်ရွေးပြီး စာမျက်နှာနံပါတ် တပ်ပါ။"
    },
    "summarize-pdf": {
      "name": "PDF အကျဉ်းချုပ်",
      "tagline": "ဖိုင်မတင်ဘဲ သင့်ဘရောက်ဇာထဲတွင်သာ စာရွက်စာတမ်း၏ အကျဉ်းချုပ်ကို ရယူပါ။"
    },
    "fill-pdf-forms": {
      "name": "PDF ဖောင်ဖြည့်ရန်",
      "tagline": "စာသားအကွက်၊ ချက်ဘောက်စ်၊ ရေဒီယိုခလုတ်နှင့် ရွေးချယ်စရာများကို ဘရောက်ဇာထဲတွင်သာ ဖြည့်စွက်ပါ။"
    }
  },
  es: {
    "merge-pdf": {
      "name": "Combinar PDF",
      "tagline": "Une varios documentos PDF en uno solo — en el orden que elijas y en segundos."
    },
    "split-pdf": {
      "name": "Dividir PDF",
      "tagline": "Extrae páginas concretas o divide un PDF en archivos individuales."
    },
    "organize-pdf": {
      "name": "Organizar PDF",
      "tagline": "Reordena, rota o elimina páginas de tu PDF visualmente."
    },
    "compress-pdf": {
      "name": "Comprimir PDF",
      "tagline": "Reduce el tamaño de tus archivos PDF manteniendo una calidad nítida."
    },
    "pdf-to-jpg": {
      "name": "PDF a JPG",
      "tagline": "Convierte cada página de tu PDF en una imagen JPG nítida o extráelas todas en ZIP."
    },
    "pdf-to-word": {
      "name": "PDF a Word",
      "tagline": "Convierte cualquier PDF de texto en un documento Word (.docx) editable."
    },
    "pdf-to-excel": {
      "name": "PDF a Excel",
      "tagline": "Extrae tablas y filas de tu PDF a una hoja de cálculo Excel (.xlsx) limpia."
    },
    "pdf-to-speech": {
      "name": "PDF a Voz",
      "tagline": "Escucha cualquier documento PDF con 6 voces de IA naturales y descárgalo en MP3."
    },
    "speech-to-pdf": {
      "name": "Voz a PDF",
      "tagline": "Graba tu voz o sube un archivo de audio y obtén un PDF limpio con la transcripción."
    },
    "jpg-to-pdf": {
      "name": "JPG a PDF",
      "tagline": "Combina imágenes JPG y PNG en un solo documento PDF ordenado."
    },
    "ocr-pdf": {
      "name": "OCR PDF",
      "tagline": "Convierte PDF escaneados en documentos con texto buscable y seleccionable."
    },
    "protect-pdf": {
      "name": "Proteger PDF",
      "tagline": "Cifra tu PDF con contraseña AES-256 y permisos de impresión o copia."
    },
    "unlock-pdf": {
      "name": "Desbloquear PDF",
      "tagline": "Elimina la contraseña de un PDF cuando ya conoces la clave."
    },
    "post-quantum-encryption": {
      "name": "Cifrado Post-Cuántico",
      "tagline": "Cifra y descifra documentos PDF con criptografía resistente a ordenadores cuánticos."
    },
    "sign-pdf": {
      "name": "Firmar PDF",
      "tagline": "Dibuja, escribe o sube tu firma y colócala en cualquier página del PDF."
    },
    "edit-pdf": {
      "name": "Editar PDF",
      "tagline": "Edita texto existente conservando la fuente original, añade texto, imágenes, firmas y exporta a PDF, Word o Excel."
    },
    "watermark-pdf": {
      "name": "Marca de Agua PDF",
      "tagline": "Estampa texto personalizado con opacidad, ángulo y posición en todas tus páginas."
    },
    "page-numbers": {
      "name": "Números de Página",
      "tagline": "Numera tus páginas PDF con formato personalizado, posición y rango."
    },
    "summarize-pdf": {
      "name": "Resumir PDF",
      "tagline": "Obtén un resumen claro de tu documento en tu navegador — sin subir nada."
    },
    "fill-pdf-forms": {
      "name": "Rellenar Formularios PDF",
      "tagline": "Completa campos de texto, casillas, botones de opción y listas desplegables directamente en tu navegador."
    }
  },
  de: {
    "merge-pdf": {
      "name": "PDF zusammenfügen",
      "tagline": "Verbinden Sie mehrere PDFs in Ihrer Wunschreihenfolge in Sekunden zu einem Dokument."
    },
    "split-pdf": {
      "name": "PDF teilen",
      "tagline": "Extrahieren Sie gezielte Seitenbereiche oder teilen Sie jede Seite in eine eigene Datei."
    },
    "organize-pdf": {
      "name": "PDF organisieren",
      "tagline": "Sortieren, drehen oder löschen Sie Seiten Ihres PDFs übersichtlich per Vorschau."
    },
    "compress-pdf": {
      "name": "PDF komprimieren",
      "tagline": "Verkleinern Sie Ihre PDF-Dateigröße bei sauber lesbarer Qualität."
    },
    "pdf-to-jpg": {
      "name": "PDF in JPG",
      "tagline": "Wandeln Sie jede PDF-Seite in ein scharfes JPG-Bild um oder laden Sie alle als ZIP."
    },
    "pdf-to-word": {
      "name": "PDF in Word",
      "tagline": "Wandeln Sie textbasierte PDFs direkt im Browser in bearbeitbare Word-Dokumente um."
    },
    "pdf-to-excel": {
      "name": "PDF in Excel",
      "tagline": "Extrahieren Sie Tabellen und Zeilen aus PDFs in eine saubere Excel-Tabelle."
    },
    "pdf-to-speech": {
      "name": "PDF in Sprache",
      "tagline": "Lassen Sie sich PDFs mit 6 natürlichen KI-Stimmen vorlesen und als MP3 speichern."
    },
    "speech-to-pdf": {
      "name": "Sprache in PDF",
      "tagline": "Nehmen Sie Sprache auf oder laden Sie Audio hoch und erhalten Sie ein sauberes Transkript-PDF."
    },
    "jpg-to-pdf": {
      "name": "JPG in PDF",
      "tagline": "Kombinieren Sie JPG- und PNG-Bilder in einem geordneten PDF-Dokument."
    },
    "ocr-pdf": {
      "name": "OCR PDF",
      "tagline": "Wandeln Sie gescannte PDFs in durchsuchbare Dokumente mit markierbarem Text um."
    },
    "protect-pdf": {
      "name": "PDF schützen",
      "tagline": "Verschlüsseln Sie Ihr PDF mit AES-256 und optionalen Druck- oder Kopierschutz."
    },
    "unlock-pdf": {
      "name": "PDF entsperren",
      "tagline": "Entfernen Sie das Passwort eines PDFs, wenn Sie das Passwort kennen."
    },
    "post-quantum-encryption": {
      "name": "Post-Quanten-Verschlüsselung",
      "tagline": "Verschlüsseln und entschlüsseln Sie PDFs mit quantenresistenter ML-KEM-Kryptografie."
    },
    "sign-pdf": {
      "name": "PDF unterschreiben",
      "tagline": "Zeichnen, tippen oder laden Sie Ihre Unterschrift und platzieren Sie sie auf jeder Seite."
    },
    "edit-pdf": {
      "name": "PDF bearbeiten",
      "tagline": "Bearbeiten Sie vorhandenen Text mit Originalschriftart, fügen Sie Text, Bilder und Stempel hinzu und drucken oder exportieren Sie direkt."
    },
    "watermark-pdf": {
      "name": "PDF Wasserzeichen",
      "tagline": "Fügen Sie individuellen Text mit Deckkraft, Winkel und Position auf allen Seiten ein."
    },
    "page-numbers": {
      "name": "Seitenzahlen PDF",
      "tagline": "Nummerieren Sie PDF-Seiten mit eigenem Format, Position und Seitenbereich."
    },
    "summarize-pdf": {
      "name": "PDF zusammenfassen",
      "tagline": "Prägnante Zusammenfassung Ihres Dokuments direkt im Browser — ohne Upload."
    },
    "fill-pdf-forms": {
      "name": "PDF-Formulare ausfüllen",
      "tagline": "Füllen Sie Textfelder, Kontrollkästchen, Optionsfelder und Dropdowns direkt im Browser aus."
    }
  },
  ru: {
    "merge-pdf": {
      "name": "Объединить PDF",
      "tagline": "Соедините несколько PDF-документов в один в нужном порядке за секунды."
    },
    "split-pdf": {
      "name": "Разделить PDF",
      "tagline": "Извлеките нужные страницы или разбейте PDF на отдельные файлы."
    },
    "organize-pdf": {
      "name": "Упорядочить PDF",
      "tagline": "Меняйте порядок страниц, поворачивайте и удаляйте лишние листы визуально."
    },
    "compress-pdf": {
      "name": "Сжать PDF",
      "tagline": "Уменьшите размер PDF-файла при сохранении чёткого текста и изображений."
    },
    "pdf-to-jpg": {
      "name": "PDF в JPG",
      "tagline": "Сохраните каждую страницу PDF как чёткое JPG-изображение или скачайте всё в ZIP."
    },
    "pdf-to-word": {
      "name": "PDF в Word",
      "tagline": "Преобразуйте текстовый PDF в редактируемый документ Word (.docx) локально."
    },
    "pdf-to-excel": {
      "name": "PDF в Excel",
      "tagline": "Извлекайте таблицы и строки из PDF в чистую книгу Excel (.xlsx)."
    },
    "pdf-to-speech": {
      "name": "PDF в речь (MP3)",
      "tagline": "Слушайте любые PDF-документы с 6 естественными голосами ИИ и сохраняйте MP3."
    },
    "speech-to-pdf": {
      "name": "Речь в PDF",
      "tagline": "Надиктуйте голосом или загрузите аудиозапись и получите аккуратный PDF с расшифровкой."
    },
    "jpg-to-pdf": {
      "name": "JPG в PDF",
      "tagline": "Соберите JPG и PNG изображения в один аккуратный PDF-документ."
    },
    "ocr-pdf": {
      "name": "OCR PDF",
      "tagline": "Сделайте сканированный PDF доступным для поиска и копирования текста."
    },
    "protect-pdf": {
      "name": "Защитить PDF",
      "tagline": "Зашифруйте PDF по стандарту AES-256 и настройте запрет печати или копирования."
    },
    "unlock-pdf": {
      "name": "Снять пароль PDF",
      "tagline": "Удалите пароль с вашего PDF-документа, если вы знаете текущий пароль."
    },
    "post-quantum-encryption": {
      "name": "Постквантовое шифрование",
      "tagline": "Шифруйте и расшифровывайте PDF с помощью квантово-устойчивой криптографии ML-KEM."
    },
    "sign-pdf": {
      "name": "Подписать PDF",
      "tagline": "Нарисуйте, напечатайте или загрузите подпись и поставьте её на любую страницу."
    },
    "edit-pdf": {
      "name": "Редактировать PDF",
      "tagline": "Редактируйте текст с сохранением исходного шрифта, добавляйте текст, картинки, подписи и сразу печатайте или экспортируйте."
    },
    "watermark-pdf": {
      "name": "Водяной знак PDF",
      "tagline": "Наложите текст с нужной прозрачностью, углом и позицией на все или выбранные страницы."
    },
    "page-numbers": {
      "name": "Нумерация страниц PDF",
      "tagline": "Пронумеруйте страницы PDF с выбором формата, позиции и диапазона."
    },
    "summarize-pdf": {
      "name": "Краткое содержание PDF",
      "tagline": "Получите сжатый пересказ документа прямо в браузере — без загрузки файлов."
    },
    "fill-pdf-forms": {
      "name": "Заполнить PDF-форму",
      "tagline": "Заполняйте текстовые поля, флажки, переключатели и выпадающие списки прямо в браузере."
    }
  },
  hi: {
    "merge-pdf": {
      "name": "PDF मर्ज करें",
      "tagline": "कई PDF दस्तावेज़ों को अपनी पसंद के क्रम में सेकंडों में एक फ़ाइल में मिलाएँ।"
    },
    "split-pdf": {
      "name": "PDF विभाजित करें",
      "tagline": "चुनिंदा पेज निकालें या हर पेज को अलग PDF फ़ाइल में बाँटें।"
    },
    "organize-pdf": {
      "name": "PDF व्यवस्थित करें",
      "tagline": "पेजों का क्रम बदलें, घुमाएँ या अनावश्यक पेज हटाएँ।"
    },
    "compress-pdf": {
      "name": "PDF साइज कम करें",
      "tagline": "साफ़ पठनीयता बनाए रखते हुए PDF फ़ाइल का आकार छोटा करें।"
    },
    "pdf-to-jpg": {
      "name": "PDF से JPG",
      "tagline": "हर PDF पेज को शार्प JPG तस्वीर में बदलें या सभी को ZIP में डाउनलोड करें।"
    },
    "pdf-to-word": {
      "name": "PDF से Word",
      "tagline": "टेक्स्ट वाली PDF को संपादन योग्य Word (.docx) दस्तावेज़ में बदलें।"
    },
    "pdf-to-excel": {
      "name": "PDF से Excel",
      "tagline": "PDF की तालिकाओं और पंक्तियों को साफ़ Excel (.xlsx) शीट में निकालें।"
    },
    "pdf-to-speech": {
      "name": "PDF से आवाज़ (MP3)",
      "tagline": "6 प्राकृतिक AI आवाज़ों में कोई भी PDF सुनें और MP3 डाउनलोड करें।"
    },
    "speech-to-pdf": {
      "name": "आवाज़ से PDF",
      "tagline": "माइक से बोलें या ऑडियो फ़ाइल चुनें और साफ़ ट्रांसक्रिप्ट PDF पाएँ।"
    },
    "jpg-to-pdf": {
      "name": "JPG से PDF",
      "tagline": "JPG और PNG इमेज को क्रम में सजाकर एक साफ़ PDF फ़ाइल बनाएँ।"
    },
    "ocr-pdf": {
      "name": "OCR PDF",
      "tagline": "स्कैन किए गए PDF में टेक्स्ट खोजने और कॉपी करने योग्य लेयर जोड़ें।"
    },
    "protect-pdf": {
      "name": "PDF पासवर्ड लगाएँ",
      "tagline": "AES-256 एन्क्रिप्शन और प्रिंट या कॉपी नियंत्रण के साथ PDF लॉक करें।"
    },
    "unlock-pdf": {
      "name": "PDF पासवर्ड हटाएँ",
      "tagline": "जब आपको पासवर्ड पता हो, तो PDF से पासवर्ड लॉक हटाकर खुली कॉपी बनाएँ।"
    },
    "post-quantum-encryption": {
      "name": "पोस्ट-क्वांटम एन्क्रिप्शन",
      "tagline": "क्वांटम-रोधी ML-KEM / X-Wing क्रिप्टोग्राफ़ी से PDF को एन्क्रिप्ट और डिक्रिप्ट करें।"
    },
    "sign-pdf": {
      "name": "PDF साइन करें",
      "tagline": "अपने हस्ताक्षर बनाएँ, टाइप करें या इमेज अपलोड करें और किसी भी पेज पर रखें।"
    },
    "edit-pdf": {
      "name": "PDF एडिट करें",
      "tagline": "मूल फ़ॉन्ट बनाए रखते हुए टेक्स्ट एडिट करें, टेक्स्ट/इमेज/हस्ताक्षर जोड़ें और सीधे प्रिंट या Word/Excel में निर्यात करें।"
    },
    "watermark-pdf": {
      "name": "PDF वॉटरमार्क",
      "tagline": "कस्टम टेक्स्ट, पारदर्शिता, कोण और स्थिति के साथ हर पेज पर वॉटरमार्क लगाएँ।"
    },
    "page-numbers": {
      "name": "पेज नंबर जोड़ें",
      "tagline": "अपनी पसंद के फ़ॉर्मैट, स्थान और पेज रेंज के साथ PDF पेजों को नंबर दें।"
    },
    "summarize-pdf": {
      "name": "PDF सारांश",
      "tagline": "बिना फ़ाइल अपलोड किए अपने ब्राउज़र में ही दस्तावेज़ का सटीक सारांश पाएँ।"
    },
    "fill-pdf-forms": {
      "name": "PDF फ़ॉर्म भरें",
      "tagline": "टेक्स्ट फ़ील्ड, चेकबॉक्स, रेडियो बटन और ड्रॉपडाउन सीधे अपने ब्राउज़र में भरें।"
    }
  },
  zh: {
    "merge-pdf": {
      "name": "合并 PDF",
      "tagline": "按您指定的顺序在几秒内将多个 PDF 合并为一个文件。"
    },
    "split-pdf": {
      "name": "拆分 PDF",
      "tagline": "提取指定页码范围，或将每页拆分为单独的 PDF 文件。"
    },
    "organize-pdf": {
      "name": "整理 PDF",
      "tagline": "通过缩略图轻松调整顺序、旋转页面或删除多余页面。"
    },
    "compress-pdf": {
      "name": "压缩 PDF",
      "tagline": "在保持文字与图像清晰可读的同时显著减小 PDF 体积。"
    },
    "pdf-to-jpg": {
      "name": "PDF 转 JPG",
      "tagline": "将每页 PDF 渲染为高清 JPG 图片，支持单页下载或打包 ZIP。"
    },
    "pdf-to-word": {
      "name": "PDF 转 Word",
      "tagline": "在浏览器本地将文字版 PDF 转为可编辑的 Word (.docx) 文档。"
    },
    "pdf-to-excel": {
      "name": "PDF 转 Excel",
      "tagline": "精准提取 PDF 中的表格与数据行，生成整洁的 Excel (.xlsx) 工作簿。"
    },
    "pdf-to-speech": {
      "name": "PDF 转语音 (MP3)",
      "tagline": "6 种自然 AI 语音朗读任意 PDF 文档，并支持导出 MP3 音频。"
    },
    "speech-to-pdf": {
      "name": "语音转 PDF",
      "tagline": "麦克风口述或上传录音文件，自动整理为排版清晰的 PDF 文字稿。"
    },
    "jpg-to-pdf": {
      "name": "JPG 转 PDF",
      "tagline": "将多张 JPG 和 PNG 图片按顺序合成为一个整洁的 PDF 文档。"
    },
    "ocr-pdf": {
      "name": "PDF OCR 识别",
      "tagline": "将扫描版 PDF 转换为可搜索、可复制文字的文档。"
    },
    "protect-pdf": {
      "name": "加密保护 PDF",
      "tagline": "使用 AES-256 加密 PDF，并可设置禁止打印或复制权限。"
    },
    "unlock-pdf": {
      "name": "PDF 解除密码",
      "tagline": "在已知密码的前提下，生成一份无密码的 PDF 副本方便打印或存档。"
    },
    "post-quantum-encryption": {
      "name": "后量子加密",
      "tagline": "采用抗量子 ML-KEM / X-Wing 算法在浏览器本地加密与解密 PDF。"
    },
    "sign-pdf": {
      "name": "PDF 电子签名",
      "tagline": "手绘、输入或上传您的签名，自由放置到 PDF 任意页面。"
    },
    "edit-pdf": {
      "name": "编辑 PDF",
      "tagline": "默认保留原始字体修改文本，添加文字、图片、印章、签名、涂黑，并支持一键打印或导出 Word/Excel。"
    },
    "watermark-pdf": {
      "name": "PDF 加水印",
      "tagline": "自定义水印文字、透明度、旋转角度与位置，一键批量加盖。"
    },
    "page-numbers": {
      "name": "PDF 加页码",
      "tagline": "自由选择页码格式、位置、页码范围与起始页。"
    },
    "summarize-pdf": {
      "name": "PDF 智能摘要",
      "tagline": "无需上传文件，直接在浏览器中快速生成清晰的文档摘要。"
    },
    "fill-pdf-forms": {
      "name": "填写 PDF 表单",
      "tagline": "直接在浏览器中填写文本框、复选框、单选按钮和下拉菜单，支持下载前扁平化锁定。"
    }
  },
  ja: {
    "merge-pdf": {
      "name": "PDF 結合",
      "tagline": "複数のPDFファイルを好きな順番に並べて数秒で1つに結合します。"
    },
    "split-pdf": {
      "name": "PDF 分割",
      "tagline": "必要なページ範囲だけ抽出、または全ページを1ページずつ分割します。"
    },
    "organize-pdf": {
      "name": "PDF ページ整理",
      "tagline": "サムネイルを見ながらページの並び替え・回転・削除が直感的にできます。"
    },
    "compress-pdf": {
      "name": "PDF 圧縮",
      "tagline": "文字や図表の読みやすさを保ちながらPDFファイルサイズを軽量化します。"
    },
    "pdf-to-jpg": {
      "name": "PDF JPG変換",
      "tagline": "各ページを鮮明なJPG画像へ変換。全ページまとめてZIP保存も可能です。"
    },
    "pdf-to-word": {
      "name": "PDF Word変換",
      "tagline": "テキスト付きPDFを編集可能なWord (.docx) 文書へブラウザ内で変換します。"
    },
    "pdf-to-excel": {
      "name": "PDF Excel変換",
      "tagline": "PDF内の表や明細行を抽出し、扱いやすいExcel (.xlsx) シートへ変換します。"
    },
    "pdf-to-speech": {
      "name": "PDF 音声読み上げ",
      "tagline": "6種類の自然なAI音声でPDFを朗読し、MP3音声として保存できます。"
    },
    "speech-to-pdf": {
      "name": "音声 PDF変換",
      "tagline": "マイク音声や音声ファイルを読み込み、読みやすいPDF文字起こし文書を作成します。"
    },
    "jpg-to-pdf": {
      "name": "JPG PDF変換",
      "tagline": "複数のJPG・PNG画像を好きな順番で1つのPDFファイルにまとめます。"
    },
    "ocr-pdf": {
      "name": "PDF OCR",
      "tagline": "画像だけのスキャンPDFに透明テキスト層を追加し、検索・コピー可能にします。"
    },
    "protect-pdf": {
      "name": "PDF パスワード保護",
      "tagline": "AES-256暗号化と印刷・コピー制限でPDFを安全に保護します。"
    },
    "unlock-pdf": {
      "name": "PDF パスワード解除",
      "tagline": "パスワードが分かっている自分のPDFからロックを外し、扱いやすいコピーを作成します。"
    },
    "post-quantum-encryption": {
      "name": "耐量子暗号化",
      "tagline": "ML-KEM / X-Wing 耐量子暗号方式でPDFを安全に暗号化・復号します。"
    },
    "sign-pdf": {
      "name": "PDF 署名",
      "tagline": "手書き・入力・画像アップロードで署名を作成し、任意のページに配置できます。"
    },
    "edit-pdf": {
      "name": "PDF 編集",
      "tagline": "元のフォントを保ったまま文字修正、テキスト・画像・スタンプ・署名追加、直接印刷やWord/Excel出力にも対応。"
    },
    "watermark-pdf": {
      "name": "PDF 透かし",
      "tagline": "文字・透明度・角度・配置を自由に設定し、全ページまたは指定ページに透かしを入れます。"
    },
    "page-numbers": {
      "name": "PDF ページ番号",
      "tagline": "書式・位置・開始番号・対象ページ範囲を自由に指定してページ番号を挿入します。"
    },
    "summarize-pdf": {
      "name": "PDF 要約",
      "tagline": "ファイルをアップロードせず、ブラウザ内だけで文書の要点をわかりやすく要約します。"
    },
    "fill-pdf-forms": {
      "name": "PDF フォーム記入",
      "tagline": "テキスト欄・チェックボックス・ラジオボタン・プルダウンをブラウザ内だけで安全に記入できます。"
    }
  },
};

export function getToolCardText(slug: string, locale: Locale, fallback: ToolCardText): ToolCardText {
  if (locale === "en") return fallback;
  return TOOL_CARDS[locale]?.[slug] ?? fallback;
}

export function clientLocalePath(path: string, locale: Locale): string {
  if (locale === "en") return path;
  const clean = path.replace(/^\/+|\/+$/g, "");
  const LOCALIZED_SEGMENTS = new Set(["about", "contact", "privacy", "terms"]);
  if (LOCALIZED_SEGMENTS.has(clean) || TOOLS_SET.has(clean)) {
    return `/${locale}/${clean}/`;
  }
  return path;
}

const TOOLS_SET = new Set(["merge-pdf","split-pdf","organize-pdf","compress-pdf","pdf-to-jpg","pdf-to-word","pdf-to-excel","pdf-to-speech","speech-to-pdf","jpg-to-pdf","ocr-pdf","protect-pdf","unlock-pdf","post-quantum-encryption","sign-pdf","edit-pdf","watermark-pdf","page-numbers","summarize-pdf","fill-pdf-forms"]);
