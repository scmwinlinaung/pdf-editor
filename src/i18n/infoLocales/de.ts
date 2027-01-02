import type { LocaleInfoBundle } from './types';

export const deInfo: LocaleInfoBundle = {
  about: {
    metaTitle: 'Über uns',
    metaDescription:
      'Über PDF Editor Asia — unsere Zero-Upload-Browser-Architektur, Open-Source-Pakete für PDF und Post-Quanten-Kryptografie, redaktionelle Leitfäden und unser Engagement für kostenlose, private Werkzeuge.',
    h1: 'Über {site}',
    introCloud:
      'Die meisten Online-PDF-Websites folgen demselben Cloud-Modell: Du lädst dein Dokument auf einen fremden Server hoch, wartest in einer Warteschlange und vertraust einem Hinweis, dass die Datei später gelöscht wird. Bei Verträgen, Rechnungen, Steuererklärungen, Ausweisen, Arztbriefen und internen Berichten entsteht durch das Hochladen unverschlüsselter Dateien ein unnötiges Risiko.',
    introLocalBefore: '{site} basiert auf einer strikten ',
    introLocalBold1: 'clientseitigen Zero-Upload-Architektur',
    introLocalMid: '. Jedes Werkzeug auf dieser Website läuft ',
    introLocalBold2: 'vollständig in deinem Webbrowser',
    introLocalAfter:
      ' mit modernem JavaScript, WebAssembly, WebCrypto, Web Workers und WebGPU. Wenn du hier ein PDF öffnest, bleiben die Daten im Arbeitsspeicher deines Geräts — es wird nichts an einen Backend-Server übertragen, nichts in einem Cloud-Speicher abgelegt und kein Benutzerkonto protokolliert, welche Dokumente du bearbeitest. Du kannst dies selbst in den Browser-DevTools prüfen oder die Kernwerkzeuge nach dem Laden offline nutzen.',
    toolsHeading: 'Was du hier erledigen kannst ({count} spezialisierte PDF-Werkzeuge + Notizen)',
    toolsIntro: '{site} deckt den gesamten Dokumenten-Lebenszyklus ohne Bezahlschranken, Tageslimits oder Wasserzeichen ab:',
    categories: [
      {
        label: 'Organisieren & optimieren:',
        items: ['{merge-pdf}, {split-pdf}, {organize-pdf} (Drag-and-Drop sowie Sortieren per Tastatur) und {compress-pdf}.'],
      },
      {
        label: 'Bearbeiten, signieren & Formulare ausfüllen:',
        items: [
          '{edit-pdf} (Text direkt bearbeiten unter standardmäßigem Erhalt eingebetteter PDF-Schriften, Bilder, Stempel, Schwärzen und direkter lokaler Druck), {fill-pdf-forms} (native AcroForm-Felder mit optionalem Reduzieren), {sign-pdf}, {watermark-pdf} und {page-numbers}.',
        ],
      },
      {
        label: 'Konvertieren & OCR:',
        items: [
          '{pdf-to-word}, {pdf-to-excel}, {pdf-to-jpg}, {jpg-to-pdf} und {ocr-pdf} mit selbst gehosteter mehrsprachiger Texterkennung.',
        ],
      },
      {
        label: 'KI-Sprache & Zusammenfassung auf dem Gerät:',
        items: [
          '{pdf-to-speech} (6 lokale Kokoro-KI-Stimmen als MP3), {speech-to-pdf} (lokale Whisper-Transkription) und {summarize-pdf} (lokale WebGPU-Qwen3-KI mit sofortiger extraktiver Alternative ohne WebGPU).',
        ],
      },
      {
        label: 'Standard- & Post-Quanten-Sicherheit:',
        items: [
          '{protect-pdf} (AES-256), {unlock-pdf} und {post-quantum-encryption} (.pqc mit ML-KEM-768, ML-KEM-1024 und Hybrid X-Wing).',
        ],
      },
      {
        label: 'Handschriftliche Notizen:',
        items: [
          'Eine eigene {notes}-App mit Stift-Handballenerkennung, Ordnern, PDF-Import und optionaler Synchronisierung in dein eigenes Google Drive.',
        ],
      },
    ],
    openSourceHeading: 'Open-Source-Engines & technische Transparenz',
    openSourceIntro:
      'Die zentralen Engines hinter {site} werden als öffentliche Open-Source-Bibliotheken entwickelt, damit Entwickler und Sicherheitsprüfer den Code direkt einsehen können:',
    openSourceItems: [
      {
        pkg: '@winlinaung/pdf-toolkit (npm) und pdf_toolkit (pub.dev)',
        desc: 'verlustfreie PDF-Bearbeitung, AcroForm-Analyse/Ausfüllen/Reduzieren, Erhalt eingebetteter Originalschriften, DOCX/XLSX-Export, OCR-Pipelines und lokale Verschlüsselung.',
      },
      {
        pkg: '@winlinaung/post-quantum & post_quantum_cryptography',
        desc: 'reine TypeScript- und Dart-Implementierung von NIST ML-KEM und Hybrid X-Wing für unser .pqc-Containerformat.',
      },
      {
        pkg: '@winlinaung/ink-engine & ink_engine',
        desc: 'verzögerungsarmes Stift-Rendering, Handballenerkennung und Notizbuch-Speicherung für Handschriftliche Notizen.',
      },
    ],
    editorialHeading: 'Redaktionelle Standards & laufende Pflege',
    editorialBefore: 'Neben unseren Werkzeugen veröffentlichen wir praxisnahe Fachartikel in unserer ',
    editorialGuidesLink: 'PDF-Ratgeber',
    editorialMid: '-Wissensdatenbank und dokumentieren jedes Release öffentlich im ',
    editorialChangelogLink: 'Changelog',
    editorialAfter:
      '. Jeder Ratgeber basiert auf realen Grenzfällen der PDF-Spezifikation und wird vor der Veröffentlichung mit unseren Live-Browser-Werkzeugen getestet.',
    freeHeading: 'Wie die Website kostenlos bleibt',
    freeBodyBefore:
      'Da alle Dateien als statische Assets ohne teure Cloud-Server ausgeliefert werden, bleiben unsere Betriebskosten niedrig. Unaufdringliche Werbung hält alle {count} Werkzeuge und Ratgeber dauerhaft kostenlos, ohne wichtige Funktionen hinter Abos zu verstecken. Lies unsere ',
    freePrivacyLink: 'Datenschutzerklärung',
    freeBodyMid: ' für alle Details zu Werbeeinwilligung und Analyse oder ',
    freeContactLink: 'kontaktiere uns',
    freeBodyAfter: ' für Fehlerberichte und Funktionswünsche.',
    ctaTools: 'Alle {count} Werkzeuge entdecken',
    ctaGuides: 'PDF-Ratgeber lesen',
  },

  contact: {
    metaTitle: 'Kontakt',
    metaDescription: 'Kontaktiere {site} für Fehlerberichte, Werkzeugwünsche, Datenschutzfragen oder Sicherheitshinweise.',
    h1: 'Kontakt',
    intro:
      'Fragen, Fehlerberichte, Übersetzungskorrekturen, Vorschläge für neue Werkzeuge oder Datenschutzanfragen — wir lesen und prüfen jede Nachricht persönlich. Da {site} keine Benutzerkonten hat, ist E-Mail der schnellste Weg zum Maintainer.',
    mailSubject: '{site} Anfrage',
    responseTime: 'Typische Antwortzeit: 1–3 Werktage.',
    detailsHeading: 'Hilfreiche Angaben für deine Nachricht',
    bugTitle: 'PDF-Fehler melden',
    bugBody:
      'Nenne die Werkzeug-URL, deinen Browser und dein Betriebssystem (z. B. Chrome unter Windows oder Safari unter iOS), Schritte zur Reproduktion sowie jede angezeigte Fehlermeldung.',
    privacySecTitle: 'Datenschutz- & Sicherheitsfragen',
    privacySecBody:
      'Für Sicherheitsmeldungen, Fragen zu Open-Source-Paketen oder DSGVO/CCPA-Anfragen schreib uns bitte direkt mit „Security“ oder „Privacy“ in der Betreffzeile.',
    faqHeading: 'Schnelle Antworten vor dem Schreiben',
    faqItems: [
      {
        q: 'Suchst du eine Anleitung?',
        a: 'In unseren ',
        guidesLinkText: 'PDF-Ratgebern',
        afterLink: ' findest du Schritt-für-Schritt-Hilfe zu Schrifterhalt, OCR-Scans, Formular-Reduzierung und Verschlüsselung.',
      },
      {
        q: 'Bearbeitete Datei nicht mehr auffindbar?',
        a: 'Da die Verarbeitung zu 100 % im Browser läuft, speichern wir keine Kopien hochgeladener oder exportierter PDFs und können lokal gelöschte Dateien nicht wiederherstellen.',
      },
      {
        q: 'Bitte sende keine vertraulichen PDFs per E-Mail:',
        a: 'Standard-E-Mail ist nicht Ende-zu-Ende-verschlüsselt. Wenn du ein Beispiel für einen Fehler teilen möchtest, erstelle bitte eine kleine Test-PDF mit Platzhaltertext.',
      },
    ],
    footerBefore: 'Details zum Maintainer und zur technischen Architektur findest du auf unserer ',
    footerAboutLink: 'Über-uns-Seite',
    footerMid: ' und im ',
    footerChangelogLink: 'Changelog.',
  },

  privacy: {
    metaTitle: 'Datenschutzerklärung',
    metaDescription:
      'Datenschutzerklärung für PDF Editor Asia — wie wir deine Dateien behandeln (und nicht behandeln), optionales Google-Drive-Backup für Notizen, Cookies und Daten von Google AdSense.',
    h1: 'Datenschutzerklärung',
    updatedLabel: 'Zuletzt aktualisiert:',
    updatedDate: 'Januar 2027',
    shortVersion:
      'Kurzfassung: Deine Dokumente werden vollständig in deinem Browser verarbeitet und niemals auf unsere Server hochgeladen, gespeichert oder von uns eingesehen. Es gibt kein Kontosystem und wir sammeln keine Dokumente. Die einzige Ausnahme ist das optionale Google-Drive-Backup für Notizen, das nur aktiv ist, wenn du es ausdrücklich verbindest, und in dein eigenes Drive sichert — siehe Abschnitt 6.',
    s1Heading: '1. Wer wir sind',
    s1BodyBefore: '{site} ({domain}) ist eine kostenlose Online-PDF-Werkzeugsammlung, die als statische Website betrieben wird. Kontakt: ',
    s1BodyAfter: '.',
    s2Heading: '2. Deine Dateien',
    s2Intro:
      'Die gesamte Verarbeitung — Zusammenführen, Teilen, Organisieren, Komprimieren, Konvertieren, OCR, Formulare ausfüllen, Signieren, Bearbeiten, Drucken, KI-Sprache/Zusammenfassung, Wasserzeichen, Verschlüsselung und Entschlüsselung — läuft lokal in deinem Webbrowser mittels clientseitigem JavaScript, WebAssembly, WebCrypto und WebGPU. Bei lokalen KI-Werkzeugen (PDF zu Sprache, Sprache zu PDF oder PDF zusammenfassen mit WebGPU) werden Modellgewichte einmalig von unserem statischen Host geladen und lokal im Browser zwischengespeichert; dein Dokumenttext wird niemals an eine KI-API gesendet. Deine Dateien werden:',
    s2Bullets: [
      'niemals auf einen Server hochgeladen (das optionale Drive-Backup in Abschnitt 6 speichert in deinem eigenen Google Drive, nicht bei uns);',
      'niemals auf unserer Infrastruktur gespeichert (wir betreiben keinen Dokumentenspeicher);',
      'niemals an Dritte weitergegeben;',
      'nur im Arbeitsspeicher deines Browsers gehalten und beim Schließen oder Neuladen der Seite gelöscht.',
    ],
    s3Heading: '3. Welche Daten wir erfassen',
    s3Body:
      'Wir verlangen keine Konten und erfassen weder Namen, E-Mail-Adressen noch Dokumente. Unser Webhoster kann wie jede Website kurzlebige Standard-Serverlogs (IP-Adresse, User-Agent, angeforderte URL) zur Sicherheit und Missbrauchsabwehr vorhalten. Zudem erhalten wir anonyme, aggregierte Nutzungsstatistiken über Google Analytics, wie unten beschrieben.',
    s4Heading: '4. Cookies, Werbung und Analyse',
    s4Intro:
      'Diese Website ist kostenlos und wird durch Werbung über Google AdSense finanziert. Drittanbieter, einschließlich Google, verwenden Cookies, um Anzeigen auf Grundlage früherer Besuche auf dieser und anderen Websites zu schalten.',
    s4Bullets: [
      {
        before: 'Durch die Verwendung von Werbecookies können Google und seine Partner dir Anzeigen auf Basis deiner Besuche auf unserer Website und/oder anderen Websites im Internet anzeigen.',
        after: '',
      },
      {
        before: 'Du kannst personalisierte Werbung in den ',
        linkText: 'Google-Anzeigeneinstellungen',
        linkHref: 'https://www.google.com/settings/ads',
        mid: ' deaktivieren oder Cookies von Drittanbietern für personalisierte Werbung unter ',
        link2Text: 'aboutads.info',
        link2Href: 'https://optout.aboutads.info/',
        after: ' abwählen.',
      },
      {
        before: 'Wo gesetzlich vorgeschrieben (einschließlich EU/EWR und Vereinigtes Königreich), werden Werbecookies erst nach deiner Auswahl im Einwilligungsbanner gemäß Google Consent Mode gesetzt. Bei Ablehnung bleiben Anzeigen nicht personalisiert.',
        after: '',
      },
    ],
    s4Analytics: {
      before:
        'Außerdem nutzen wir Google Analytics, um die aggregierte Nutzung der Website zu verstehen (besuchte Werkzeugseiten, grobe Region und Gerätetyp). Bis du der Analyse im Einwilligungsbanner zustimmst, arbeitet Google Analytics im Modus ohne Cookies über cookieless Pings. Bei Zustimmung setzt Google Analyse-Cookies zur Unterscheidung von Besuchen. Du kannst Google Analytics vollständig mit dem ',
      linkText: 'Browser-Add-on zur Deaktivierung von Google Analytics',
      after: ' deaktivieren oder im Banner einfach ablehnen.',
    },
    s5Heading: '5. Deine Einwilligungsentscheidung',
    s5Paragraphs: [
      'Deine Einwilligungsentscheidung wird lokal im Browser (localStorage) gespeichert — nicht in einem Cookie und nicht auf unseren Servern. Du kannst sie jederzeit ändern, indem du die Website-Daten in deinem Browser löschst; das Banner erscheint dann erneut.',
      'Beim Bearbeiten oder Signieren eines Dokuments wird ein Entwurf deiner Sitzung (Datei und Änderungen) im Browser (IndexedDB) zwischengespeichert, damit ein versehentliches Neuladen deine Arbeit nicht verliert. Dieser bleibt nur auf deinem Gerät und wird nach dem Download oder beim Löschen der Website-Daten entfernt.',
    ],
    s6Heading: '6. Google-Drive-Backup (optional, nur Notizen-App)',
    s6IntroBefore:
      'Die Notizen-Funktion bietet ein optionales Backup in Google Drive. Es ist vollständig freiwillig: Nichts greift auf dein Google-Konto zu, solange du nicht auf „',
    s6IntroQuote: 'Connect Google Drive',
    s6IntroAfter: '“ klickst. Wenn du es verbindest:',
    s6Bullets: [
      {
        beforeCode: 'Du meldest dich direkt bei Google (OAuth) an. Wir sehen niemals dein Google-Passwort und die App fordert keine Profilinformationen an — wir erfahren weder E-Mail-Adresse noch Namen.',
        after: '',
      },
      {
        beforeCode: 'Die App fordert ausschließlich den Berechtigungsbereich ',
        code: 'drive.file',
        mid: ' an: die engste Drive-Berechtigung, die nur Zugriff auf Dateien gewährt, die die App selbst erstellt hat. Sie kann keine anderen Dateien in deinem Drive sehen, lesen oder ändern.',
        after: '',
      },
      {
        beforeCode: 'Backups deiner Notizbücher werden in einem Ordner ',
        mid: ' in ',
        bold: 'deinem eigenen Google Drive',
        after: ' gespeichert — nicht auf unserer Infrastruktur. Sie bleiben dein Eigentum: auf jedem Gerät verfügbar, auf dem du dich anmeldest, und jederzeit löschbar.',
      },
      {
        beforeCode: 'Das Drive-Zugriffstoken wird nur für die Sitzung im Arbeitsspeicher des Browsers gehalten. Es wird nie gespeichert, nie an uns übertragen (diese Funktion ist rein clientseitig) und beim Trennen oder Schließen des Tabs gelöscht.',
        after: '',
      },
    ],
    s6Outro: {
      before: 'Um Backups vollständig zu entfernen, trenne die Verbindung in der App und lösche den Ordner ',
      code: 'pdfeditor-notes',
      mid: ' in deinem Google Drive. Wie Google selbst deine Drive-Daten verarbeitet, beschreibt ',
      linkText: 'die Datenschutzerklärung von Google',
      after: '.',
    },
    s7Heading: '7. Deine Rechte (DSGVO / CCPA)',
    s7BodyBefore:
      'Da wir über die oben genannten Werbe- und Analysedaten hinaus keine personenbezogenen Daten erheben, liegen bei uns im Regelfall keine Daten vor, auf die zugegriffen, die berichtigt, exportiert oder gelöscht werden könnten. Für Fragen zur Verarbeitung von Werbe- oder Analysedaten durch Google nutze die obigen Opt-out-Links oder dessen Datenschutzerklärung. Für Datenschutzanfragen erreichst du uns unter ',
    s7BodyAfter: '.',
    s8Heading: '8. Datenschutz von Kindern',
    s8Body: 'Diese Website richtet sich nicht an Kinder unter 13 Jahren und wir erfassen wissentlich keine personenbezogenen Daten von Kindern.',
    s9Heading: '9. Änderungen dieser Erklärung',
    s9Body: 'Wir können diese Erklärung aktualisieren, wenn sich der Dienst weiterentwickelt. Das Datum „Zuletzt aktualisiert“ oben gibt die aktuelle Fassung an.',
  },

  terms: {
    metaTitle: 'Nutzungsbedingungen',
    metaDescription: 'Nutzungsbedingungen für PDF Editor Asia — kostenlose browserbasierte PDF-Werkzeuge ohne Gewähr.',
    h1: 'Nutzungsbedingungen',
    updatedLabel: 'Zuletzt aktualisiert:',
    updatedDate: 'Januar 2027',
    s1Heading: '1. Geltung',
    s1Body: 'Durch die Nutzung von {site} ({domain}) stimmst du diesen Bedingungen zu. Wenn du nicht zustimmst, nutze die Website bitte nicht.',
    s2Heading: '2. Der Dienst',
    s2Body:
      '{site} bietet kostenlose, browserbasierte PDF-Werkzeuge. Die gesamte Verarbeitung findet auf deinem eigenen Gerät statt; wir erhalten oder speichern deine Dokumente niemals. Der Dienst ist kostenlos und werbefinanziert.',
    s3Heading: '3. Zulässige Nutzung',
    s3Body:
      'Du stimmst zu, die Werkzeuge nur für Dokumente zu verwenden, an denen du Rechte hast oder zu deren Verarbeitung du berechtigt bist. Du darfst den Dienst nicht nutzen, um Rechte Dritter zu verletzen — einschließlich des Entfernens von Passwörtern oder Schutzmechanismen bei Dokumenten, auf die du keinen zugelassenen Zugriff hast.',
    s4Heading: '4. Keine Gewährleistung',
    s4Body:
      'Der Dienst wird „wie besehen“ ohne jegliche Gewährleistung bereitgestellt. Wir garantieren nicht, dass Werkzeuge ununterbrochen, fehlerfrei oder für einen bestimmten Zweck geeignet sind. Bewahre stets deine Originaldateien auf und prüfe erzeugte Dokumente, bevor du dich darauf verlässt.',
    s5Heading: '5. Haftungsbeschränkung',
    s5Body:
      'Soweit gesetzlich zulässig, haften {site} und sein Betreiber nicht für Schäden, Datenverluste oder Folgeschäden, die aus der Nutzung des Dienstes entstehen.',
    s6Heading: '6. Elektronische Signaturen',
    s6Body:
      'Mit dem Werkzeug PDF signieren erstellte elektronische Signaturen können in vielen Rechtsordnungen rechtliche Wirkung entfalten, die Anforderungen unterscheiden sich jedoch je nach Land und Dokumentart. Du bist selbst dafür verantwortlich sicherzustellen, dass eine hier erstellte Unterschrift für deinen Zweck gültig ist.',
    s7Heading: '7. Werbung',
    s7Body:
      'Die Website zeigt Werbung an (derzeit über Google AdSense). Werbeinhalte stammen von Drittanbietern; wir unterstützen beworbene Produkte oder Websites nicht und übernehmen dafür keine Verantwortung.',
    s8Heading: '8. Ratgeber & Bildungsinhalte',
    s8BeforeLink: 'Technische Anleitungen und Dokumentationen in unseren ',
    s8LinkText: 'PDF-Ratgebern',
    s8AfterLink:
      ' dienen allgemeinen Informations- und Bildungszwecken. Bewahre stets Sicherungskopien wichtiger Unterlagen auf und prüfe die Kompatibilität mit dem System des Empfängers vor offiziellen Einreichungen.',
    s9Heading: '9. Änderungen',
    s9BeforeEmail: 'Wir können diese Bedingungen oder den Dienst jederzeit ändern. Die weitere Nutzung nach Änderungen gilt als Zustimmung. Kontakt: ',
  },
};
