/**
 * German (Deutsch) chrome strings. Typed as DeepPartial<Dictionary> — any
 * key omitted here falls back to English at merge time. Machine-assisted
 * translation; refinable without breaking the build.
 */
import type { Dictionary } from './en';

type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends string ? string : DeepPartial<T[K]>;
};

export const de: DeepPartial<Dictionary> = {
  common: {
    tryAgain: 'Erneut versuchen',
    cancel: 'Abbrechen',
    download: 'Herunterladen',
    downloadAllZip: 'Alles herunterladen (.zip)',
    zipping: 'Zippen…',
    processAnother: 'Weitere Datei verarbeiten',
    workingOnFile: 'Deine Datei wird verarbeitet…',
    done: 'Fertig!',
    process: 'Verarbeiten',
    copy: 'Kopieren',
    resultMeta: '{count} Datei(en) · {size} gesamt',
    processedOnDevice: 'Auf deinem Gerät verarbeitet — nichts wurde hochgeladen.',
    notes: 'Notizen',
    about: 'Über',
    guides: 'Ratgeber',
  },
  header: {
    privacyBadge: '100% privat — Dateien bleiben auf deinem Gerät',
  },
  menu: {
    allTools: 'Alle Tools',
    openMenu: 'Menü öffnen',
    closeMenu: 'Menü schließen',
    about: 'Über',
    privacy: 'Datenschutz',
    filesNeverLeave: 'Dateien verlassen dein Gerät nie',
  },
  categories: {
    organize: 'Teilen & Zusammenfügen',
    convert: 'Konvertieren',
    optimize: 'Optimieren',
    edit: 'Bearbeiten & Signieren',
    secure: 'Sicherheit',
  },
  footer: {
    browserPromise: 'Jedes Tool läuft zu 100% in deinem Browser — deine Dateien werden nie hochgeladen.',
    handwrittenNotes: 'Handschriftliche Notizen',
    company: 'Unternehmen',
    contact: 'Kontakt',
    privacyPolicy: 'Datenschutzerklärung',
    termsOfService: 'Nutzungsbedingungen',
    freeForever: 'Für immer kostenlos. Keine Anmeldung. Keine Uploads.',
    tagline: 'Alle PDF-Tools, die du brauchst — 100 % kostenlos, 100 % privat, direkt im Browser.',
    guides: 'PDF-Ratgeber',
    changelog: 'Änderungsprotokoll',
  },
  home: {
    heroBadge: 'Deine Dateien verlassen dein Gerät nie',
    heroTitle: '100% kostenlos, privat, KI-gestützter PDF-Editor —',
    heroTitleHighlight: 'deine PDFs einfach, schnell und sicher bearbeiten und meistern',
    heroSubtitle:
      '{count} kostenlose Tools zum Zusammenfügen, Teilen, Komprimieren, Konvertieren, OCR, Signieren, Bearbeiten und Schützen von PDFs — mit KI-Narration und Sprachbefehlen. Alles läuft zu 100% in deinem Browser, deine Dateien bleiben privat.',
    toolsHeading: 'Alle PDF-Tools',
    toolsSub: 'Jedes Tool ist kostenlos, unbegrenzt und privat — wähle, was du brauchst.',
    voiceHeading: 'PDF zu Sprache, Sprache zu PDF',
    voiceSub:
      'Zwei Tools, die es nirgendwo sonst mit diesem Maß an Privatsphäre gibt — beide laufen zu 100% in deinem Browser.',
    voiceTtsTitle: 'PDF in Sprache umwandeln',
    voiceTtsText:
      'Verwandle jedes Dokument in natürlich gesprochenes Audio. Sechs KI-Stimmen, einstellbare Geschwindigkeit und ein MP3-Download — auf deinem Gerät erzeugt.',
    voiceSttTitle: 'Sprache in PDF umwandeln',
    voiceSttText:
      'Nimm deine Stimme auf oder lass eine Audiodatei fallen und erhalte ein ordentliches Transkript-PDF — die Spracherkennung läuft vollständig auf deinem Gerät.',
    howHeading: 'So funktioniert es',
    whyHeading: 'Warum PDF Editor Asia wählen',
    faqTitle: 'Häufige Fragen',
    steps: [
      {
        title: '1. Datei ablegen',
        text: 'Ziehe ein PDF in ein Tool oder wähle eines von deinem Gerät. Nichts wird hochgeladen — die Datei öffnet sich direkt in deinem Browser.',
      },
      {
        title: '2. Bearbeiten & meistern',
        text: 'Zusammenfügen, teilen, komprimieren, signieren, bearbeiten, schützen — wähle dein Tool und passe die Optionen an.',
      },
      {
        title: '3. Sofort herunterladen',
        text: 'Deine fertige Datei wird auf deinem Gerät erzeugt und sofort gespeichert. Keine Warteschlange, keine E-Mail-Links.',
      },
    ],
    why: [
      {
        title: 'Sicher & privat von Grund auf',
        text: 'Dateien werden auf deinem Gerät verarbeitet — es gibt keinen Server zum Hochladen. Sichere PDF-Bearbeitung, auch für vertrauliche Dokumente.',
      },
      {
        title: 'Für immer kostenlos',
        text: 'Alle {count} Tools, unbegrenzte Nutzung, Qualität in voller Höhe. Keine Premium-Stufe, die Funktionen versteckt.',
      },
      {
        title: 'Keine Anmeldung',
        text: 'Kein Konto, keine E-Mail, keine Installation. Tool öffnen und sofort loslegen.',
      },
      {
        title: 'Schnell',
        text: 'Keine Upload-Wartezeit. Die Verarbeitung beginnt, sobald du die Datei ablegst, und läuft mit der Geschwindigkeit deines Geräts.',
      },
      {
        title: 'Funktioniert überall',
        text: 'Läuft in jedem modernen Browser — Desktop, Tablet oder Handy. Sobald die Seite geladen ist, kann selbst eine instabile Verbindung deine Arbeit nicht unterbrechen.',
      },
    ],
    faqs: [
      {
        q: 'Ist PDF Editor Asia wirklich kostenlos?',
        a: 'Ja — jedes Tool ist kostenlos, ohne Seitenlimits, ohne Wasserzeichen und ohne Anmeldung. Die Seite wird durch unaufdringliche Werbung finanziert.',
      },
      {
        q: 'Werden meine Dateien auf einen Server hochgeladen?',
        a: 'Nie. Anders als bei den meisten Online-PDF-Tools läuft hier alles lokal in deinem Browser. Deine Dokumente werden auf deinem eigenen Gerät verarbeitet und niemals übertragen, gespeichert oder von jemandem eingesehen.',
      },
      {
        q: 'Brauche ich ein Konto?',
        a: 'Keine Konten, keine E-Mail, keine Installation. Tool öffnen, Datei ablegen, Ergebnis herunterladen.',
      },
      {
        q: 'Was kann ich mit PDF Editor Asia machen?',
        a: 'Seiten zusammenfügen, teilen und ordnen, Dateigrößen komprimieren, PDFs in Word und Excel oder Bilder konvertieren und zurück, Passwörter hinzufügen oder entfernen, Dateien mit Post-Quanten-Kryptografie verschlüsseln, Dokumente signieren, Text und Bilder bearbeiten, Wasserzeichen hinzufügen, Seitenzahlen einfügen, gescannte PDFs mit OCR durchsuchbar machen, PDFs und Textdateien mit KI-Narration in Sprache umwandeln und Sprachaufnahmen in PDF-Transkripte verwandeln — {count} Tools insgesamt.',
      },
      {
        q: 'Ist es sicher für vertrauliche Dokumente?',
        a: 'Ja. Da die Verarbeitung vollständig auf deinem Gerät erfolgt, verlassen Verträge, Krankenakten und Finanzdokumente deinen Computer nie. So privat, als würdest du die Datei auf deinem Desktop öffnen.',
      },
      {
        q: 'Funktioniert es auf dem Handy?',
        a: 'Ja. Die Tools funktionieren in jedem modernen Browser auf Android, iPhone, iPad und Desktop-Computern.',
      },
    ],
    guidesHeading: 'Ausführliche PDF-Ratgeber',
    guidesSub: 'Originale Fachartikel zu lokaler Browser-Privatsphäre, Schriffterhalt, Verschlüsselung, OCR und PDF-Formularen.',
    guidesAllLink: 'Alle Ratgeber ansehen →',
  },
  homeDropzone: {
    aria: 'PDF-Datei hier ablegen oder klicken zum Auswählen',
    title: 'PDF hier ablegen oder klicken zum Auswählen',
    meta: 'Bis zu 100 MB pro Datei · verarbeitet auf deinem Gerät',
    notPdf: 'Bitte wähle eine PDF-Datei. Für Bilder nutze das JPG-zu-PDF-Tool.',
    chooseTool: 'Tool wählen',
    close: 'Schließen',
    chooseWhat: 'Wähle, was du tun möchtest',
    staysOnDevice: 'Deine Datei bleibt auf diesem Gerät — es wird nichts hochgeladen.',
    combinePrompt: 'Möchtest du stattdessen Dateien zusammenführen?',
    goToMerge: 'Zu PDF zusammenführen',
  },
  dropzone: {
    aria: 'Dateien hier ablegen oder klicken zum Auswählen',
    titleSingle: 'Datei hier ablegen oder klicken zum Auswählen',
    titleMultiple: 'Dateien hier ablegen oder klicken zum Auswählen',
    meta: '{exts} · bis zu {size} pro Datei',
    metaMultiple: '{exts} · bis zu {size} pro Datei · mehrere gleichzeitig auswählen',
  },
  errors: {
    selectAtLeast: 'Wähle zuerst mindestens {count} Datei(en) aus',
    tooManyFiles: 'Du kannst hier bis zu {count} Dateien verarbeiten',
    pdfEncrypted:
      'Dieses PDF ist passwortgeschützt. Entferne zuerst das Passwort — dauert nur eine Sekunde.',
    wrongPassword: 'Falsches Passwort',
    generic: 'Beim Verarbeiten deiner Datei ist etwas schiefgelaufen.',
  },
  consent: {
    dialogLabel: 'Cookie-Einwilligung',
    title: 'Über Cookies auf dieser Seite',
    body: 'Deine Dateien verlassen dein Gerät nie. Wir verwenden Cookies für anonyme Nutzungsanalyse (Google Analytics) und Werbung (Google AdSense); du kannst sie akzeptieren, ablehnen oder einzeln auswählen.',
    privacyPolicy: 'Datenschutzerklärung',
    acceptAll: 'Alle akzeptieren',
    rejectNonEssential: 'Nicht notwendige ablehnen',
    manage: 'Verwalten',
    saveChoices: 'Auswahl speichern',
    manageIntro:
      'Deine Dokumente werden immer auf deinem Gerät verarbeitet — Cookies werden nur für Werbung und anonyme Nutzungsanalyse verwendet. Wähle, was du erlaubst:',
    essential: 'Notwendig',
    essentialDesc: 'Immer aktiv — hält die Tools funktionsfähig',
    required: 'Erforderlich',
    analytics: 'Nutzungsanalyse',
    analyticsDesc: 'Anonyme Google-Analytics-Statistiken, die uns helfen, die Tools zu verbessern',
    personalizedAds: 'Personalisierte Werbung',
    personalizedAdsDesc: 'Ermöglicht Google, relevantere Werbung anzuzeigen',
  },
  privacyNote:
    '100% privat: Dieses Tool läuft vollständig in deinem Browser. Deine Datei wird nie auf einen Server hochgeladen.',
  language: {
    label: 'Sprache',
  },
  fileList: {
    addMore: 'Weitere Dateien hinzufügen',
    clearAll: 'Alle leeren',
    moveUp: 'Nach oben',
    moveDown: 'Nach unten',
    remove: 'Entfernen',
    filesCount: '{count} Datei(en)',
    pagesCount: '{count} Seite(n)',
    dropPrompt: 'Dateien hier ablegen oder zum Auswählen klicken',
    reorderHint: 'Zum Sortieren ziehen oder die Pfeiltasten verwenden.',
    selectedAria: 'Ausgewählte Dateien',
    willBeFirst: 'kommt zuerst',
    removeFile: '{name} entfernen',
  },
  pageThumbs: {
    selectAll: 'Alle auswählen',
    deselectAll: 'Auswahl aufheben',
    rotateLeft: '90° nach links drehen',
    rotateRight: '90° nach rechts drehen',
    moveLeft: 'Nach links verschieben',
    moveRight: 'Nach rechts verschieben',
    duplicate: 'Duplizieren',
    delete: 'Löschen',
    restore: 'Wiederherstellen',
    pageLabel: 'Seite {num}',
    selectedCount: '{count} ausgewählt',
    loadingPages: 'Seitenvorschauen werden erstellt…',
    previewFailed: 'Vorschau nicht verfügbar',
    openError: 'Diese PDF konnte nicht geöffnet werden',
    pageCountOne: '{count} Seite · ziehen, Pfeile nutzen oder Alt+←/→ drücken zum Sortieren',
    pageCountMany: '{count} Seiten · ziehen, Pfeile nutzen oder Alt+←/→ drücken zum Sortieren',
    undo: 'Rückgängig',
    pagesAria: 'Seiten',
    pageAlt: 'Seite {n}',
    moveLeftAria: 'Seite {n} nach links verschieben',
    moveLeftTitle: 'Nach links (Alt+←)',
    moveRightAria: 'Seite {n} nach rechts verschieben',
    moveRightTitle: 'Nach rechts (Alt+→)',
    rotateAria: 'Seite {n} drehen',
    deleteAria: 'Seite {n} löschen',
    hint: 'Seiten ziehen, Pfeile antippen oder Seite fokussieren und Alt+←/→ drücken · Maus darüber bewegen zum Drehen und Löschen',
  },
  toolShell: {
    compatibilityLabel: 'Kompatibilität & Ausgabe:',
    relatedGuides: 'Passende PDF-Ratgeber',
    allGuides: 'Alle Ratgeber →',
  },
};
