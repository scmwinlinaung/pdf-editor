import type { LocalizedToolEntry, ToolPageLabels } from '../tools';

export const deLabels: ToolPageLabels = {
  faqTitle: 'Häufig gestellte Fragen',
  relatedHeading: 'Verwandte Tools',
  homeLabel: 'Startseite',
};

export const deTools: Record<string, LocalizedToolEntry> = {
  'merge-pdf': {
    name: 'PDF zusammenfügen',
    h1: 'PDF-Dateien online kostenlos zusammenfügen',
    tagline: 'Verbinden Sie mehrere PDFs in Ihrer Wunschreihenfolge in Sekunden zu einem Dokument.',
    metaDescription:
      'PDF-Dateien kostenlos und sicher im Browser zusammenfügen — ohne Upload, ohne Anmeldung und ohne Qualitätsverlust.',
    intro: {
      heading: 'Mehrere PDFs privat im Browser zusammenführen',
      paragraphs: [
        'Verträge, Rechnungen oder Berichte zusammenzufügen sollte keinen Upload auf fremde Server erfordern. Hier werden Ihre Seiten direkt im Browser verbunden.',
        'Ziehen Sie die Dateien in die gewünschte Reihenfolge, klicken Sie auf PDF zusammenfügen und laden Sie das Ergebnis sofort herunter.',
      ],
    },
    howToTitle: 'PDF zusammenfügen in 3 Schritten',
    howTo: [
      'Wählen oder ziehen Sie zwei oder mehr PDF-Dateien in das Feld.',
      'Ordnen Sie die Dateien per Drag-and-Drop in der gewünschten Reihenfolge.',
      'Klicken Sie auf PDF zusammenfügen und laden Sie das Ergebnis herunter.',
    ],
    faqs: [
      { q: 'Wie viele PDFs kann ich gleichzeitig zusammenfügen?', a: 'Bis zu 20 PDF-Dateien (je bis zu 100 MB) in einem Durchgang.' },
      { q: 'Leidet die Qualität beim Zusammenfügen?', a: 'Nein. Seiten werden verlustfrei kopiert — Text bleibt markierbar und Bilder behalten ihre Auflösung.' },
      { q: 'Werden meine Dateien hochgeladen?', a: 'Nein. Alle ausgewählten PDFs werden ausschließlich im Arbeitsspeicher Ihres Browsers zusammengeführt und niemals hochgeladen.' },
      { q: 'Ist das Tool kostenlos?', a: 'Ja. Sie können beliebig viele PDFs kostenlos, ohne Konto, ohne Wasserzeichen und ohne Tageslimit zusammenführen.' },
    ],
  },
  'split-pdf': {
    name: 'PDF teilen',
    h1: 'PDF online kostenlos teilen',
    tagline: 'Extrahieren Sie gezielte Seitenbereiche oder teilen Sie jede Seite in eine eigene Datei.',
    metaDescription:
      'PDF online kostenlos im Browser teilen. Seitenbereiche extrahieren oder alle Seiten einzeln als ZIP speichern — ohne Upload.',
    intro: {
      heading: 'PDF-Seiten sicher ohne Upload extrahieren',
      paragraphs: [
        'Trennen Sie Kapitel, ziehen Sie einzelne Seiten heraus oder zerlegen Sie ein großes PDF lokal im Browser.',
        'Der Vorgang arbeitet verlustfrei und bündelt Einzelseiten auf Wunsch direkt als ZIP-Archiv.',
      ],
    },
    howToTitle: 'PDF teilen in 3 Schritten',
    howTo: [
      'Wählen Sie die PDF-Datei aus, die Sie teilen möchten.',
      'Wählen Sie Seitenbereich extrahieren oder alle Seiten einzeln teilen.',
      'Klicken Sie auf PDF teilen und laden Sie Ihre Dateien herunter.',
    ],
    faqs: [
      { q: 'Kann ich beliebige Seitenbereiche angeben?', a: 'Ja, z. B. 1-3, 5, 8-10 für genau die gewünschten Seiten.' },
      { q: 'Geht Qualität verloren?', a: 'Nein, die Seiten werden verlustfrei kopiert.' },
      { q: 'Bleiben meine Daten privat?', a: 'Niemals. Das Extrahieren einzelner Seiten oder Seitenbereiche läuft lokal im Browser ohne Serverübertragung.' },
      { q: 'Ist es kostenlos?', a: 'Vollständig kostenlos. Extrahieren Sie Seiten oder teilen Sie PDFs ohne Anmeldung und ohne Abo.' },
    ],
  },
  'organize-pdf': {
    name: 'PDF organisieren',
    h1: 'PDF-Seiten online sortieren und organisieren',
    tagline: 'Sortieren, drehen oder löschen Sie Seiten Ihres PDFs übersichtlich per Vorschau.',
    metaDescription:
      'PDF-Seiten kostenlos im Browser organisieren. Seiten per Drag-and-Drop oder Tastatur sortieren, drehen und löschen — ohne Upload.',
    intro: {
      heading: 'PDF-Seiten visuell neu anordnen, drehen und bereinigen',
      paragraphs: [
        'Sehen Sie alle Seiten als Vorschaubilder, korrigieren Sie falsch gedrehte Scans oder entfernen Sie leere Seiten per Maus oder Tastatur.',
        'Alles geschieht lokal in Ihrem Browser — sofort einsatzbereit ohne Wartezeit.',
      ],
    },
    howToTitle: 'PDF organisieren in 3 Schritten',
    howTo: [
      'Öffnen Sie Ihr PDF, um alle Seiten als Vorschau zu laden.',
      'Verschieben, drehen oder löschen Sie die gewünschten Seiten.',
      'Klicken Sie auf Organisieren und laden Sie das neue PDF herunter.',
    ],
    faqs: [
      { q: 'Kann ich Seiten per Tastatur verschieben?', a: 'Ja, fokussieren Sie eine Seite und drücken Sie Alt+← oder Alt+→ — oder nutzen Sie die Pfeiltasten auf jeder Karte.' },
      { q: 'Gibt es eine Rückgängig-Funktion?', a: 'Ja, über Rückgängig oder Strg+Z lassen sich Schritte vor dem Speichern zurücknehmen.' },
      { q: 'Werden Dateien hochgeladen?', a: 'Nein. Seitenvorschauen, Drehen und Sortieren werden komplett auf Ihrem Gerät berechnet – ohne Cloud-Upload.' },
      { q: 'Ist das Tool kostenlos?', a: 'Ja, 100 % kostenlos – ohne Seitenbegrenzung, ohne Registrierung und ohne Wasserzeichen.' },
    ],
  },
  'compress-pdf': {
    name: 'PDF komprimieren',
    h1: 'PDF online kostenlos komprimieren',
    tagline: 'Verkleinern Sie Ihre PDF-Dateigröße bei sauber lesbarer Qualität.',
    metaDescription:
      'PDF kostenlos im Browser komprimieren. Wählen Sie ausgewogene oder maximale Komprimierung für E-Mail-Anhänge — ohne Upload.',
    intro: {
      heading: 'PDF-Dateigröße lokal reduzieren ohne Qualitätsverlust',
      paragraphs: [
        'Zu groß für E-Mail oder Upload-Portale? Komprimieren Sie Ihr PDF direkt im Browser mit den Stufen Ausgewogen, Stark oder Maximal.',
        'Ihre Dateien verlassen dabei niemals Ihr Gerät.',
      ],
    },
    howToTitle: 'PDF komprimieren in 3 Schritten',
    howTo: [
      'Wählen Sie die PDF-Datei aus, die verkleinert werden soll.',
      'Wählen Sie die passende Komprimierungsstufe.',
      'Klicken Sie auf PDF komprimieren und laden Sie die kleinere Datei herunter.',
    ],
    faqs: [
      { q: 'Welche Stufe ist die richtige?', a: 'Ausgewogen liefert die beste Balance aus Dateigröße und Schärfe; Maximal spart am meisten Speicher.' },
      { q: 'Funktioniert es auch bei gescannten PDFs?', a: 'Ja, eingebettete Bilder werden effizient neu komprimiert.' },
      { q: 'Werden meine Dateien hochgeladen?', a: 'Niemals. Die Komprimierung von Bildern und PDF-Objekten erfolgt direkt im Browser, sodass vertrauliche Akten lokal bleiben.' },
      { q: 'Ist es kostenlos?', a: 'Ja. Komprimieren Sie Ihre PDF-Dateien gratis, ohne Anmeldung und ohne tägliche Beschränkungen.' },
    ],
  },
  'pdf-to-jpg': {
    name: 'PDF in JPG',
    h1: 'PDF in JPG online kostenlos umwandeln',
    tagline: 'Wandeln Sie jede PDF-Seite in ein scharfes JPG-Bild um oder laden Sie alle als ZIP.',
    metaDescription:
      'PDF kostenlos im Browser in JPG-Bilder umwandeln. Auflösung wählen und einzeln oder als ZIP herunterladen — ohne Upload.',
    intro: {
      heading: 'PDF-Seiten hochauflösend als JPG-Bilder exportieren',
      paragraphs: [
        'Exportieren Sie Folien, Rechnungen oder Seiten direkt als JPG-Bilder zum Teilen oder Einbetten.',
        'Sie steuern die Auflösung selbst, und das Rendering läuft vollständig auf Ihrem Gerät.',
      ],
    },
    howToTitle: 'PDF in JPG umwandeln in 3 Schritten',
    howTo: [
      'Wählen Sie Ihre PDF-Datei aus.',
      'Wählen Sie Qualität und Auflösung.',
      'Klicken Sie auf In JPG umwandeln und laden Sie die Bilder oder das ZIP herunter.',
    ],
    faqs: [
      { q: 'Kann ich alle Seiten auf einmal laden?', a: 'Ja, mehrseitige PDFs lassen sich bequem als ein ZIP-Archiv herunterladen.' },
      { q: 'Bleibt kleiner Text lesbar?', a: 'Ja, wählen Sie eine höhere Auflösung (2x oder 3x) für gestochen scharfe Details.' },
      { q: 'Bleiben Dateien lokal?', a: 'Nein. Jede Seite wird lokal per PDF.js in Ihrem Browser gerendert und als JPG gespeichert, ohne dass Dateien hochgeladen werden.' },
      { q: 'Ist es kostenlos?', a: 'Kostenlos und ohne Konto. Laden Sie einzelne JPGs oder alle Seiten als ZIP-Archiv herunter.' },
    ],
  },
  'pdf-to-word': {
    name: 'PDF in Word',
    h1: 'PDF in Word (.docx) online umwandeln',
    tagline: 'Wandeln Sie textbasierte PDFs direkt im Browser in bearbeitbare Word-Dokumente um.',
    metaDescription:
      'PDF kostenlos im Browser in Word (.docx) umwandeln. Sofort bearbeitbar, ohne Anmeldung und ohne Datei-Upload.',
    intro: {
      heading: 'PDF-Inhalte lokal in bearbeitbare DOCX-Dateien umwandeln',
      paragraphs: [
        'Übernehmen Sie Texte, Überschriften und Absätze in Word, Google Docs oder LibreOffice — ohne vertrauliche Dokumente hochzuladen.',
        'Absätze und optionale Seitenumbrüche bleiben sauber erhalten.',
      ],
    },
    howToTitle: 'PDF in Word umwandeln in 3 Schritten',
    howTo: [
      'Wählen Sie ein textbasiertes PDF aus.',
      'Legen Sie fest, ob Seitenumbrüche übernommen werden sollen.',
      'Klicken Sie auf In Word umwandeln und laden Sie die .docx-Datei herunter.',
    ],
    faqs: [
      { q: 'Funktioniert es mit gescannten PDFs?', a: 'Führen Sie bei Scans zuerst unser OCR-PDF-Tool aus, um den Text erkennbar zu machen.' },
      { q: 'Kompatibel mit Word und Google Docs?', a: 'Ja, das erzeugte .docx lässt sich in Word, Google Docs und LibreOffice öffnen.' },
      { q: 'Sind meine Dateien sicher?', a: 'Niemals. Die Textextraktion und Erstellung der .docx-Datei laufen vollständig clientseitig in Ihrem Browser.' },
      { q: 'Ist es kostenlos?', a: 'Ja. Wandeln Sie PDFs kostenlos in bearbeitbare .docx-Dateien um – ohne Wasserzeichen.' },
    ],
  },
  'pdf-to-excel': {
    name: 'PDF in Excel',
    h1: 'PDF in Excel (.xlsx) online umwandeln',
    tagline: 'Extrahieren Sie Tabellen und Zeilen aus PDFs in eine saubere Excel-Tabelle.',
    metaDescription:
      'PDF-Tabellen kostenlos im Browser in Excel (.xlsx) umwandeln — ohne Upload sensibler Finanzdaten.',
    intro: {
      heading: 'Tabellen aus PDFs lokal nach Excel übertragen',
      paragraphs: [
        'Sparen Sie sich manuelles Abtippen oder das Hochladen von Kontoauszügen. Unser Konverter erkennt Spalten und Zeilen direkt im Browser.',
        'Laden Sie eine sofort nutzbare .xlsx-Arbeitsmappe herunter.',
      ],
    },
    howToTitle: 'PDF in Excel umwandeln in 3 Schritten',
    howTo: [
      'Wählen Sie das PDF mit Tabellen oder Listen aus.',
      'Wählen Sie ein einzelnes Tabellenblatt oder ein Blatt pro Seite.',
      'Klicken Sie auf In Excel umwandeln und laden Sie die .xlsx-Datei herunter.',
    ],
    faqs: [
      { q: 'Werden Spalten automatisch erkannt?', a: 'Ja, horizontale Textabstände werden analysiert, um Spalten und Zeilen sauber zu trennen.' },
      { q: 'Geeignet für Kontoauszüge?', a: 'Ja — und da alles lokal läuft, verlassen Finanzdaten niemals Ihr Gerät.' },
      { q: 'Was ist bei gescannten Tabellen?', a: 'Nutzen Sie zuerst OCR PDF und wandeln Sie danach die durchsuchbare Datei in Excel um.' },
      { q: 'Ist es kostenlos?', a: 'Ja. Der Export von PDF-Tabellen nach .xlsx ist komplett kostenlos und ohne Registrierung nutzbar.' },
    ],
  },
  'jpg-to-pdf': {
    name: 'JPG in PDF',
    h1: 'JPG in PDF online kostenlos umwandeln',
    tagline: 'Kombinieren Sie JPG- und PNG-Bilder in einem geordneten PDF-Dokument.',
    metaDescription:
      'JPG- und PNG-Bilder kostenlos im Browser in PDF umwandeln. Reihenfolge, Seitenformat und Ränder frei wählen — ohne Upload.',
    intro: {
      heading: 'Fotos und Scans sauber als PDF speichern',
      paragraphs: [
        'Verwandeln Sie fotografierte Belege, Notizen oder Grafiken in ein einziges druckfertiges PDF.',
        'Sortieren Sie Bilder per Drag-and-Drop und wählen Sie das passende Seitenformat direkt auf Ihrem Gerät.',
      ],
    },
    howToTitle: 'JPG in PDF umwandeln in 3 Schritten',
    howTo: [
      'Wählen oder ziehen Sie ein oder mehrere JPG-/PNG-Bilder hinein.',
      'Sortieren Sie die Bilder und wählen Sie Format sowie Ausrichtung.',
      'Klicken Sie auf In PDF umwandeln und laden Sie das Dokument herunter.',
    ],
    faqs: [
      { q: 'Kann ich mehrere Bilder kombinieren?', a: 'Ja, fügen Sie beliebig viele JPG- oder PNG-Dateien hinzu und bringen Sie sie in Ihre Wunschreihenfolge.' },
      { q: 'Werden auch PNG-Dateien unterstützt?', a: 'Ja, JPG, JPEG und PNG werden vollständig unterstützt.' },
      { q: 'Werden Fotos hochgeladen?', a: 'Nein. Ihre Fotos und Scans werden lokal im Browser zu einem PDF zusammengesetzt und nie auf fremde Server übertragen.' },
      { q: 'Ist es kostenlos?', a: 'Vollständig kostenlos. Erstellen Sie saubere PDFs aus Fotos ohne Konto oder versteckte Gebühren.' },
    ],
  },
  'ocr-pdf': {
    name: 'OCR PDF',
    h1: 'PDF OCR online — gescannte PDFs durchsuchbar machen',
    tagline: 'Wandeln Sie gescannte PDFs in durchsuchbare Dokumente mit markierbarem Text um.',
    metaDescription:
      'Kostenlose PDF-Texterkennung (OCR) direkt im Browser. Machen Sie Scans durchsuchbar und kopierbar — ohne Cloud-Upload.',
    intro: {
      heading: 'Texterkennung (OCR) für gescannte PDFs lokal im Browser',
      paragraphs: [
        'Scans bestehen nur aus Bildern ohne markierbaren Text. Unsere lokale OCR-Engine erkennt den Text direkt auf Ihrem Gerät.',
        'Sie erhalten ein PDF mit unsichtbarer Textebene über dem Originalbild — bereit zum Suchen, Kopieren oder Umwandeln.',
      ],
    },
    howToTitle: 'OCR auf ein PDF anwenden in 3 Schritten',
    howTo: [
      'Wählen Sie das gescannte PDF aus.',
      'Wählen Sie die Dokumentsprache für beste Genauigkeit.',
      'Starten Sie OCR und laden Sie das durchsuchbare PDF herunter.',
    ],
    faqs: [
      { q: 'Welche Sprachen werden unterstützt?', a: 'Unter anderem Englisch, Deutsch, Birmanisch, Spanisch, Russisch, Hindi, Chinesisch und Japanisch — komplett selbst gehostet.' },
      { q: 'Bleibt das Layout erhalten?', a: 'Ja, der erkannte Text wird unsichtbar exakt über das ursprüngliche Seitenbild gelegt.' },
      { q: 'Werden Scans hochgeladen?', a: 'Nein. Die selbst gehosteten Tesseract-Sprachmodelle laufen direkt auf Ihrem Gerät – ideal für sensible Behörden- oder Geschäftsscans.' },
      { q: 'Ist OCR kostenlos?', a: 'Ja. Lokale Texterkennung ohne Seitenkontingent, ohne Wasserzeichen und ohne Anmeldung.' },
    ],
  },
  'protect-pdf': {
    name: 'PDF schützen',
    h1: 'PDF mit Passwort schützen online (AES-256)',
    tagline: 'Verschlüsseln Sie Ihr PDF mit AES-256 und optionalen Druck- oder Kopierschutz.',
    metaDescription:
      'PDF kostenlos im Browser mit AES-256 Passwort schützen. Sicher verschlüsseln ohne Upload auf fremde Server.',
    intro: {
      heading: 'Verschlüsseln Sie PDFs lokal mit AES-256',
      paragraphs: [
        'Ein PDF zum Passwortschutz hochzuladen widerspricht dem Sinn von Datenschutz. Hier erfolgt die AES-256-Verschlüsselung komplett auf Ihrem Gerät.',
        'Setzen Sie ein Öffnungspasswort und steuern Sie Druck- sowie Kopierrechte.',
      ],
    },
    howToTitle: 'PDF mit Passwort schützen in 3 Schritten',
    howTo: [
      'Wählen Sie die zu schützende PDF-Datei aus.',
      'Vergeben Sie ein starkes Passwort und legen Sie Berechtigungen fest.',
      'Klicken Sie auf PDF schützen und laden Sie die verschlüsselte Datei herunter.',
    ],
    faqs: [
      { q: 'Welche Verschlüsselung wird genutzt?', a: 'Standard-AES-256, kompatibel mit Adobe Acrobat, Chrome, Safari, Edge und mobilen Readern.' },
      { q: 'Sieht jemand mein Passwort?', a: 'Nein. Passwort und Dokument bleiben ausschließlich im Arbeitsspeicher Ihres Browsers.' },
      { q: 'Was passiert bei vergessenem Passwort?', a: 'AES-256 hat kein Hintertürchen — bewahren Sie Ihr Passwort sicher auf.' },
      { q: 'Ist der Schutz kostenlos?', a: 'Ja. AES-256-Passwortschutz und Berechtigungen stehen kostenlos und ohne Konto bereit.' },
    ],
  },
  'unlock-pdf': {
    name: 'PDF entsperren',
    h1: 'PDF-Passwort online entfernen',
    tagline: 'Entfernen Sie das Passwort eines PDFs, wenn Sie das Passwort kennen.',
    metaDescription:
      'PDF online kostenlos im Browser entsperren. Passwort eingeben und ungeschützte Kopie lokal speichern — ohne Upload.',
    intro: {
      heading: 'Entfernen Sie bekannte Passwörter privat im Browser',
      paragraphs: [
        'Wenn Sie das Passwort Ihres eigenen Dokuments kennen und eine ungesperrte Kopie zum Drucken oder Archivieren benötigen, entschlüsselt dieses Tool direkt lokal.',
        'Weder Datei noch Passwort verlassen Ihr Gerät.',
      ],
    },
    howToTitle: 'PDF entsperren in 3 Schritten',
    howTo: [
      'Wählen Sie die passwortgeschützte PDF-Datei aus.',
      'Geben Sie das bekannte Passwort ein.',
      'Klicken Sie auf PDF entsperren und laden Sie die offene Kopie herunter.',
    ],
    faqs: [
      { q: 'Kann das Tool Passwörter knacken?', a: 'Nein. Sie müssen das gültige Passwort kennen; es wird kein Passwort-Cracking durchgeführt.' },
      { q: 'Werden AES-256-Dateien unterstützt?', a: 'Ja, sowohl RC4 als auch AES-128/AES-256 werden unterstützt.' },
      { q: 'Ist der Vorgang privat?', a: 'Nein. Ihr Passwort und die Entschlüsselung bleiben vollständig im Browser und werden beim Schließen des Tabs verworfen.' },
      { q: 'Ist es kostenlos?', a: 'Vollständig kostenlos. Entsperren Sie Ihre eigenen passwortgeschützten PDFs ohne Registrierung.' },
    ],
  },
  'post-quantum-encryption': {
    name: 'Post-Quanten-Verschlüsselung',
    h1: 'PDF post-quanten-sicher verschlüsseln (.pqc)',
    tagline: 'Verschlüsseln und entschlüsseln Sie PDFs mit quantenresistenter ML-KEM-Kryptografie.',
    metaDescription:
      'PDFs kostenlos mit hybrider Post-Quanten-Kryptografie (ML-KEM / X-Wing, .pqc) im Browser verschlüsseln — 100 % lokal.',
    intro: {
      heading: 'Langfristige Sicherheit vor zukünftigen Quantencomputern',
      paragraphs: [
        'Schützt vertrauliche Dokumente mit ML-KEM / X-Wing Schlüsselaustausch und authentifizierter Verschlüsselung im modernen .pqc-Format.',
        'Schlüsselgenerierung, Verschlüsselung und Entschlüsselung laufen komplett auf Ihrem eigenen Gerät.',
      ],
    },
    howToTitle: 'Post-Quanten-Verschlüsselung in 3 Schritten',
    howTo: [
      'Wählen Sie Verschlüsseln oder Entschlüsseln und laden Sie Ihre Datei.',
      'Erzeugen Sie ein ML-KEM-Schlüsselpaar oder fügen Sie einen Schlüssel ein.',
      'Laden Sie die .pqc-Datei oder das entschlüsselte PDF sofort herunter.',
    ],
    faqs: [
      { q: 'Welche Algorithmen stehen bereit?', a: 'ML-KEM-768, ML-KEM-1024 sowie das hybride X-Wing (ML-KEM-768 + X25519).' },
      { q: 'Warum das .pqc-Format?', a: 'Klassische PDF-Viewer unterstützen ML-KEM noch nicht nativ; .pqc bietet verifizierbare Ende-zu-Ende-Sicherheit.' },
      { q: 'Verlassen meine Schlüssel das Gerät?', a: 'Niemals. Schlüsselerzeugung und ML-KEM-Verschlüsselung laufen lokal über WebCrypto – ohne Serverkontakt.' },
      { q: 'Ist es kostenlos?', a: 'Ja. ML-KEM-Schlüsselgenerierung und .pqc-Verschlüsselung sind 100 % kostenlos und frei zugänglich.' },
    ],
  },
  'sign-pdf': {
    name: 'PDF unterschreiben',
    h1: 'PDF online kostenlos unterschreiben',
    tagline: 'Zeichnen, tippen oder laden Sie Ihre Unterschrift und platzieren Sie sie auf jeder Seite.',
    metaDescription:
      'PDF kostenlos im Browser unterschreiben ohne Upload. Unterschrift zeichnen oder eintippen, platzieren und sofort herunterladen.',
    intro: {
      heading: 'Verträge und Formulare privat unterschreiben',
      paragraphs: [
        'Zeichnen Sie Ihre Unterschrift per Maus, Trackpad oder Stift, tippen Sie sie in Schreibschrift oder laden Sie ein PNG hoch.',
        'Platzieren Sie die Unterschrift auf beliebigen Seiten und speichern Sie das signierte PDF sofort.',
      ],
    },
    howToTitle: 'PDF unterschreiben in 3 Schritten',
    howTo: [
      'Öffnen Sie das zu unterschreibende PDF.',
      'Erstellen Sie Ihre Unterschrift und ziehen Sie sie an die richtige Stelle.',
      'Klicken Sie auf Fertig und laden Sie das signierte PDF herunter.',
    ],
    faqs: [
      { q: 'Kann ich auch Datum und Text ergänzen?', a: 'Ja, fügen Sie zusätzlich Textfelder und mehrere Unterschriften auf beliebigen Seiten ein.' },
      { q: 'Funktioniert es auf Smartphone und Tablet?', a: 'Ja, Sie können direkt per Finger oder Eingabestift unterschreiben.' },
      { q: 'Werden Verträge hochgeladen?', a: 'Nein. Ihre Unterschrift wird direkt im Browser in das PDF eingebettet und verlässt zu keinem Zeitpunkt Ihr Endgerät.' },
      { q: 'Ist es kostenlos?', a: 'Ja. Unterschreiben und laden Sie das fertige PDF ohne Wasserzeichen und ohne Anmeldung herunter.' },
    ],
  },
  'edit-pdf': {
    name: 'PDF bearbeiten',
    h1: 'PDF online kostenlos bearbeiten — sicher im Browser',
    tagline: 'Bearbeiten Sie vorhandenen Text mit Originalschriftart, fügen Sie Text, Bilder und Stempel hinzu und drucken oder exportieren Sie direkt.',
    metaDescription:
      'PDF kostenlos im Browser bearbeiten ohne Upload. Originalschriftarten erhalten, Text/Farbe/Stil ändern, Bilder, Unterschriften, Schwärzen & Drucken.',
    intro: {
      heading: 'Vollwertiger PDF-Editor komplett in Ihrem Browser',
      paragraphs: [
        'Klicken Sie auf vorhandenen Text, um ihn unter Beibehaltung der eingebetteten Originalschriftart zu korrigieren — oder wechseln Sie gezielt Schriftfamilie, Fett, Kursiv, Größe und Farbe.',
        'Nutzen Sie Textfelder, Bilder, Freihandzeichnen, Radierer, Stempel, Schwärzen sowie direkten Druck und Export nach PDF, Word oder Excel.',
      ],
    },
    howToTitle: 'PDF bearbeiten in 3 Schritten',
    howTo: [
      'Öffnen Sie Ihre PDF-Datei im interaktiven Editor.',
      'Bearbeiten Sie Text, fügen Sie Elemente hinzu oder schwärzen Sie vertrauliche Daten.',
      'Klicken Sie auf Fertig, Exportieren oder Drucken.',
    ],
    faqs: [
      { q: 'Bleibt die Originalschriftart beim Bearbeiten erhalten?', a: 'Ja, standardmäßig wird die eingebettete PDF-Schriftart weiterverwendet, solange Sie Familie, Stärke oder Kursiv nicht manuell ändern.' },
      { q: 'Kann ich direkt aus dem Editor drucken?', a: 'Ja, der Drucken-Button in der Symbolleiste übernimmt alle Änderungen und öffnet den lokalen Druckdialog.' },
      { q: 'Werden Dateien hochgeladen?', a: 'Niemals. Textkorrekturen, Original-Schriften, Schwärzungen und Drucken laufen komplett lokal in Ihrem Browser.' },
      { q: 'Ist der Editor kostenlos?', a: 'Ja. Textbearbeitung, Drucken und Export stehen kostenlos und ohne Abo-Grenzen zur Verfügung.' },
    ],
  },
  'fill-pdf-forms': {
    name: 'PDF-Formulare ausfüllen',
    h1: 'PDF-Formulare online kostenlos ausfüllen',
    tagline: 'Füllen Sie Textfelder, Kontrollkästchen, Optionsfelder und Dropdowns direkt im Browser aus.',
    metaDescription:
      'Interaktive PDF-Formulare (AcroForm) kostenlos und ohne Upload im Browser ausfüllen — optional mit Abflachen vor dem Download.',
    intro: {
      heading: 'PDF-Formulare privat ohne Upload ausfüllen',
      paragraphs: [
        'Steuerformulare, Anträge und Personalbögen enthalten persönliche Daten. Unser Tool erkennt alle interaktiven AcroForm-Felder lokal in Ihrem Browser.',
        'Füllen Sie alle Felder bequem aus und aktivieren Sie optional „Formular abflachen“, damit Ihre Angaben dauerhaft fixiert bleiben.',
      ],
    },
    howToTitle: 'PDF-Formular ausfüllen in 3 Schritten',
    howTo: [
      'Laden Sie Ihr interaktives PDF-Formular — alle Felder werden lokal erkannt.',
      'Füllen Sie Textfelder, Kontrollkästchen, Optionsfelder und Dropdowns aus.',
      'Klicken Sie auf PDF-Formular ausfüllen und laden Sie das fertige PDF herunter.',
    ],
    faqs: [
      { q: 'Was bewirkt „Formular abflachen“?', a: 'Ihre Eingaben werden fest in den Seiteninhalt eingebacken, sodass sie überall identisch aussehen und nicht mehr verändert werden können.' },
      { q: 'Welche Feldtypen werden unterstützt?', a: 'Ein- und mehrzeilige Textfelder, Kontrollkästchen, Optionsgruppen, Dropdown-Menüs und Auswahllisten.' },
      { q: 'Was tun, wenn ein PDF keine Formularfelder hat?', a: 'Öffnen Sie flache PDFs im PDF-bearbeiten-Tool, um Text und Unterschriften frei zu platzieren.' },
      { q: 'Werden Formulardaten hochgeladen?', a: 'Nein. AcroForm-Felder werden lokal im Browser ausgelesen und ausgefüllt – Steuer- oder Bewerbungsdaten bleiben auf Ihrem Gerät.' },
    ],
  },
  'watermark-pdf': {
    name: 'PDF Wasserzeichen',
    h1: 'Wasserzeichen in PDF einfügen online',
    tagline: 'Fügen Sie individuellen Text mit Deckkraft, Winkel und Position auf allen Seiten ein.',
    metaDescription:
      'Text-Wasserzeichen kostenlos im Browser in PDFs einfügen. Schriftgröße, Deckkraft, Drehung und Seitenbereich frei wählen — ohne Upload.',
    intro: {
      heading: 'VERTRAULICH, ENTWURF oder Ihr Markenname in Sekunden',
      paragraphs: [
        'Schützen Sie Entwürfe und interne Dokumente mit diagonalen oder zentrierten Text-Wasserzeichen.',
        'Alles wird lokal in Ihrem Browser gestempelt — für alle oder ausgewählte Seiten.',
      ],
    },
    howToTitle: 'Wasserzeichen einfügen in 3 Schritten',
    howTo: [
      'Wählen Sie Ihr PDF aus.',
      'Geben Sie den Text ein und passen Sie Deckkraft, Größe und Winkel an.',
      'Klicken Sie auf Wasserzeichen hinzufügen und laden Sie das PDF herunter.',
    ],
    faqs: [
      { q: 'Kann ich nur bestimmte Seiten markieren?', a: 'Ja, Sie können einen Seitenbereich festlegen oder alle Seiten stempeln.' },
      { q: 'Werden Umlaute und Sonderzeichen unterstützt?', a: 'Ja, bei Nicht-Latin-1-Zeichen wird automatisch die integrierte Noto-Schrift verwendet.' },
      { q: 'Bleiben meine Dateien privat?', a: 'Niemals. Text- und Bildwasserzeichen werden lokal in die PDF-Seiten gerendert, ganz ohne Datei-Upload.' },
      { q: 'Ist es kostenlos?', a: 'Ja. Fügen Sie unbegrenzt Wasserzeichen in jeder unterstützten Schrift kostenlos hinzu.' },
    ],
  },
  'page-numbers': {
    name: 'Seitenzahlen PDF',
    h1: 'Seitenzahlen in PDF einfügen online',
    tagline: 'Nummerieren Sie PDF-Seiten mit eigenem Format, Position und Seitenbereich.',
    metaDescription:
      'Seitenzahlen kostenlos im Browser in PDFs einfügen. Position, Format und Startseite frei wählen — ohne Upload.',
    intro: {
      heading: 'PDF-Dokumente sauber und flexibel nummerieren',
      paragraphs: [
        'Fügen Sie professionelle Seitenzahlen („1“, „Seite 1“, „Seite 1 von 10“ oder „1 / 10“) oben oder unten ein.',
        'Deckblätter lassen sich problemlos überspringen und Startnummern frei festlegen.',
      ],
    },
    howToTitle: 'Seitenzahlen einfügen in 3 Schritten',
    howTo: [
      'Wählen Sie das gewünschte PDF aus.',
      'Stellen Sie Position, Format und Seitenbereich ein.',
      'Klicken Sie auf Seitenzahlen einfügen und laden Sie das Ergebnis herunter.',
    ],
    faqs: [
      { q: 'Kann ich das Deckblatt überspringen?', a: 'Ja, geben Sie z. B. Seite 2 bis Ende an und legen Sie die gewünschte Startnummer fest.' },
      { q: 'Welche Zahlenformate gibt es?', a: '„1“, „Seite 1“, „Seite 1 von N“ sowie „1 / N“.' },
      { q: 'Werden Dateien hochgeladen?', a: 'Nein. Seitenzahlen werden direkt im Browser in das PDF geschrieben und lokal als neue Datei gespeichert.' },
      { q: 'Ist es kostenlos?', a: 'Vollständig kostenlos. Nummerieren Sie Ihre Berichte ohne Konto und ohne fremde Wasserzeichen.' },
    ],
  },
  'pdf-to-speech': {
    name: 'PDF in Sprache',
    h1: 'PDF in Sprache (MP3) mit lokaler KI umwandeln',
    tagline: 'Lassen Sie sich PDFs mit 6 natürlichen KI-Stimmen vorlesen und als MP3 speichern.',
    metaDescription:
      'PDF kostenlos im Browser in MP3-Sprache umwandeln mit lokaler Kokoro-KI. 6 natürliche Stimmen, Tempo wählbar, 100 % privat.',
    intro: {
      heading: 'Dokumente lokal in natürliche Hörbeiträge verwandeln',
      paragraphs: [
        'Hören Sie sich Berichte, Lernmaterial oder Artikel unterwegs an. Die neuronale Kokoro-Sprachsynthese läuft direkt in Ihrem Browser — ganz ohne Cloud-Upload.',
        'Wählen Sie aus 6 Stimmen, passen Sie das Tempo an und exportieren Sie eine fertige MP3-Datei.',
      ],
    },
    howToTitle: 'PDF in Sprache umwandeln in 3 Schritten',
    howTo: [
      'Wählen Sie ein textbasiertes PDF oder eine .txt-Datei.',
      'Wählen Sie eine der 6 KI-Stimmen und die Sprechgeschwindigkeit.',
      'Starten Sie die Umwandlung und laden Sie Ihre MP3-Datei herunter.',
    ],
    faqs: [
      { q: 'Wird mein Text an einen Sprachserver gesendet?', a: 'Nein. Die lokale Kokoro-Sprachsynthese läuft vollständig im Browser – Ihr Text verlässt Ihr Gerät nie.' },
      { q: 'Kann ich das Ergebnis als MP3 speichern?', a: 'Ja, die Ausgabe wird lokal als MP3 kodiert und kann offline abgespielt werden.' },
      { q: 'Funktioniert es bei gescannten PDFs?', a: 'Wandeln Sie Scans zuerst mit OCR PDF in Text um.' },
      { q: 'Ist es kostenlos?', a: 'Ja. Alle 6 lokalen Kokoro-Stimmen und der MP3-Export sind kostenlos und ohne Konto nutzbar.' },
    ],
  },
  'speech-to-pdf': {
    name: 'Sprache in PDF',
    h1: 'Sprache und Audio in PDF transkribieren (lokale KI)',
    tagline: 'Nehmen Sie Sprache auf oder laden Sie Audio hoch und erhalten Sie ein sauberes Transkript-PDF.',
    metaDescription:
      'Sprache und Audio kostenlos im Browser per lokalem Whisper in PDF transkribieren — ohne Cloud-Upload.',
    intro: {
      heading: 'Diktieren oder Audio lokal in ein Text-PDF umwandeln',
      paragraphs: [
        'Sprechen Sie direkt ins Mikrofon oder laden Sie eine Audioaufnahme hoch. Die Whisper-Spracherkennung läuft lokal im Browser.',
        'Prüfen Sie das Transkript und speichern Sie es sofort als sauberes PDF-Dokument.',
      ],
    },
    howToTitle: 'Sprache in PDF umwandeln in 3 Schritten',
    howTo: [
      'Nehmen Sie über das Mikrofon auf oder wählen Sie eine Audiodatei.',
      'Wählen Sie die Sprache und starten Sie die Transkription.',
      'Prüfen Sie den Text und laden Sie das fertige PDF herunter.',
    ],
    faqs: [
      { q: 'Werden meine Audioaufnahmen hochgeladen?', a: 'Nein. Mikrofonaufnahme und Whisper-Transkription laufen direkt im Browser – Ihre Audiodaten bleiben privat.' },
      { q: 'Welche Audioformate werden unterstützt?', a: 'Mikrofonaufnahme sowie gängige Formate wie MP3, WAV, M4A und WebM.' },
      { q: 'Warum dauert der erste Start etwas länger?', a: 'Das Whisper-Modell wird einmalig lokal im Browser zwischengespeichert.' },
      { q: 'Ist es kostenlos?', a: 'Ja. Diktieren und Transkribieren per lokalem Whisper ist gratis und ohne Registrierung.' },
    ],
  },
  'summarize-pdf': {
    name: 'PDF zusammenfassen',
    h1: 'PDF online mit lokaler KI zusammenfassen',
    tagline: 'Prägnante Zusammenfassung Ihres Dokuments direkt im Browser — ohne Upload.',
    metaDescription:
      'PDF kostenlos im Browser in über 100 Sprachen zusammenfassen — per WebGPU-KI oder sofortigem lokalem Extraktiv-Modus ohne Download.',
    intro: {
      heading: 'Lange Berichte privat im Browser zusammenfassen',
      paragraphs: [
        'Extrahieren Sie die Kernaussagen aus Verträgen, Studien oder Berichten direkt auf Ihrem Gerät. Browser mit WebGPU nutzen das lokale Qwen3-Modell; andere Browser wechseln automatisch auf sofortige extraktive Zusammenfassung ohne Modell-Download.',
        'Wählen Sie kurz, mittel oder ausführlich sowie Fließtext oder Stichpunkte.',
      ],
    },
    howToTitle: 'PDF zusammenfassen in 3 Schritten',
    howTo: [
      'Wählen Sie das textbasierte PDF oder die .txt-Datei aus.',
      'Wählen Sie Länge (kurz, mittel, ausführlich) und Format (Absatz oder Stichpunkte).',
      'Klicken Sie auf Zusammenfassen und kopieren oder laden Sie das Ergebnis herunter.',
    ],
    faqs: [
      { q: 'Funktioniert es auch ohne WebGPU?', a: 'Ja. Ohne WebGPU erstellt das Tool automatisch sofort eine lokale extraktive Zusammenfassung ohne Modell-Download.' },
      { q: 'Welche Sprachen werden unterstützt?', a: 'Mehrsprachig — fasst Dokumente in ihrer Originalsprache zusammen, u. a. Deutsch, Englisch, Birmanisch, Spanisch, Russisch, Hindi, Chinesisch und Japanisch.' },
      { q: 'Werden Dokumente hochgeladen?', a: 'Niemals. Sowohl WebGPU-Qwen3 als auch der sofortige Extraktionsmodus verarbeiten den Text ausschließlich auf Ihrem Gerät.' },
      { q: 'Funktioniert es mit Scans?', a: 'Führen Sie bei Scans zuerst OCR PDF aus, damit Text vorhanden ist.' },
    ],
  },
};
