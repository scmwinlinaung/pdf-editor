import type { LocaleInfoBundle } from './types';

export const esInfo: LocaleInfoBundle = {
  about: {
    metaTitle: 'Acerca de',
    metaDescription:
      'Acerca de PDF Editor Asia: nuestra arquitectura sin subidas en el navegador, paquetes de código abierto de PDF y criptografía poscuántica, guías prácticas y compromiso con herramientas privadas y gratuitas.',
    h1: 'Acerca de {site}',
    introCloud:
      'La mayoría de los sitios web de PDF siguen el mismo modelo en la nube: subes tu documento a un servidor remoto, esperas en una cola y confías en un aviso que promete borrar tu archivo después. Para contratos, facturas, declaraciones fiscales, documentos de identidad, historiales médicos e informes internos, subir archivos sin cifrar al servidor de terceros crea una exposición innecesaria.',
    introLocalBefore: '{site} está diseñado con una estricta ',
    introLocalBold1: 'arquitectura del lado del cliente y cero subidas',
    introLocalMid: '. Cada herramienta de este sitio funciona ',
    introLocalBold2: 'completamente dentro de tu navegador web',
    introLocalAfter:
      ' usando JavaScript moderno, WebAssembly, WebCrypto, Web Workers y WebGPU. Cuando abres un PDF aquí, los bytes permanecen en la memoria de tu dispositivo: nada se envía a un servidor backend, nada se guarda en la nube y ninguna cuenta rastrea qué documentos manejas. Puedes comprobarlo tú mismo con las DevTools del navegador o usando las herramientas sin conexión una vez cargada la página.',
    toolsHeading: 'Qué puedes hacer aquí ({count} herramientas PDF especializadas + Notas)',
    toolsIntro: '{site} cubre todo el ciclo de vida de tus documentos sin muros de pago, cuotas diarias ni marcas de agua:',
    categories: [
      {
        label: 'Organizar y optimizar:',
        items: ['{merge-pdf}, {split-pdf}, {organize-pdf} (arrastrar y soltar más reordenado con teclado) y {compress-pdf}.'],
      },
      {
        label: 'Editar, firmar y rellenar formularios:',
        items: [
          '{edit-pdf} (edición de texto en el lugar conservando fuentes incrustadas por defecto, imágenes, sellos, censura e impresión local directa), {fill-pdf-forms} (campos AcroForm nativos con acoplado opcional), {sign-pdf}, {watermark-pdf} y {page-numbers}.',
        ],
      },
      {
        label: 'Convertir y OCR:',
        items: [
          '{pdf-to-word}, {pdf-to-excel}, {pdf-to-jpg}, {jpg-to-pdf} y {ocr-pdf} con reconocimiento de texto multilingüe alojado localmente.',
        ],
      },
      {
        label: 'Voz IA y resumen en tu dispositivo:',
        items: [
          '{pdf-to-speech} (6 voces locales de Kokoro AI a MP3), {speech-to-pdf} (transcripción local con Whisper) y {summarize-pdf} (IA local Qwen3 en WebGPU con resumen extractivo instantáneo si WebGPU no está disponible).',
        ],
      },
      {
        label: 'Seguridad estándar y poscuántica:',
        items: [
          '{protect-pdf} (AES-256), {unlock-pdf} y {post-quantum-encryption} (.pqc usando ML-KEM-768, ML-KEM-1024 e híbrido X-Wing).',
        ],
      },
      {
        label: 'Notas a mano:',
        items: [
          'Una {notes} dedicada con rechazo de palma para lápiz táctil, carpetas, importación de PDF y sincronización opcional con tu propio Google Drive.',
        ],
      },
    ],
    openSourceHeading: 'Motores de código abierto y transparencia técnica',
    openSourceIntro:
      'Los motores principales que impulsan {site} se desarrollan y mantienen como bibliotecas públicas de código abierto para que desarrolladores y revisores de seguridad puedan inspeccionar el código directamente:',
    openSourceItems: [
      {
        pkg: '@winlinaung/pdf-toolkit (npm) y pdf_toolkit (pub.dev)',
        desc: 'manipulación PDF sin pérdida, inspección/rellenado/acoplado de AcroForm, preservación de fuentes originales, exportación DOCX/XLSX, flujos OCR y cifrado local.',
      },
      {
        pkg: '@winlinaung/post-quantum y post_quantum_cryptography',
        desc: 'encapsulación de claves NIST ML-KEM y X-Wing híbrido en TypeScript y Dart que impulsa nuestro formato cifrado .pqc.',
      },
      {
        pkg: '@winlinaung/ink-engine e ink_engine',
        desc: 'renderizado de tinta de baja latencia para lápiz táctil, rechazo de palma y almacenamiento de cuadernos para Notas a mano.',
      },
    ],
    editorialHeading: 'Estándares editoriales y mantenimiento continuo',
    editorialBefore: 'Junto con nuestras herramientas publicamos documentación práctica original en nuestra base de conocimiento de ',
    editorialGuidesLink: 'Guías PDF',
    editorialMid: ' y registramos cada lanzamiento públicamente en nuestro ',
    editorialChangelogLink: 'Registro de cambios',
    editorialAfter:
      '. Cada guía se redacta a partir de casos reales de la especificación PDF y se prueba directamente en nuestras herramientas web antes de publicarse.',
    freeHeading: 'Cómo se mantiene gratuito el sitio',
    freeBodyBefore:
      'Como todos los archivos son recursos estáticos alojados sin costosos servidores en la nube, nuestros costes operativos siguen siendo reducidos. La publicidad no intrusiva mantiene las {count} herramientas y guías gratuitas para siempre sin bloquear funciones esenciales tras suscripciones. Lee nuestra ',
    freePrivacyLink: 'Política de privacidad',
    freeBodyMid: ' para conocer los detalles sobre consentimiento publicitario y analítica, o ',
    freeContactLink: 'contáctanos',
    freeBodyAfter: ' para informar errores y sugerir funciones.',
    ctaTools: 'Explorar las {count} herramientas',
    ctaGuides: 'Leer guías PDF',
  },

  contact: {
    metaTitle: 'Contacto',
    metaDescription: 'Contacta con {site} para informar errores, solicitar herramientas, consultas de privacidad o comentarios de seguridad.',
    h1: 'Contáctanos',
    intro:
      'Preguntas, informes de errores, correcciones de traducción, sugerencias de nuevas herramientas o consultas de privacidad: leemos y revisamos cada mensaje directamente. Como {site} no tiene cuentas de usuario, el correo electrónico es la vía más rápida para contactar con el responsable.',
    mailSubject: 'Consulta sobre {site}',
    responseTime: 'Tiempo de respuesta habitual: 1–3 días laborables.',
    detailsHeading: 'Detalles útiles que puedes incluir',
    bugTitle: 'Informar de un error en PDF',
    bugBody:
      'Comparte la URL de la herramienta, tu navegador y sistema operativo (por ejemplo Chrome en Windows o Safari en iOS), los pasos para reproducirlo y cualquier mensaje de error mostrado en pantalla.',
    privacySecTitle: 'Consultas de privacidad y seguridad',
    privacySecBody:
      'Para divulgaciones de seguridad, preguntas sobre paquetes de código abierto o solicitudes GDPR/CCPA, escríbenos incluyendo "Security" o "Privacy" en el asunto.',
    faqHeading: 'Respuestas rápidas antes de escribir',
    faqItems: [
      {
        q: '¿Buscas ayuda paso a paso?',
        a: 'Consulta nuestras ',
        guidesLinkText: 'Guías PDF',
        afterLink: ' para ver tutoriales sobre preservación de fuentes, escaneo OCR, acoplado de formularios y cifrado.',
      },
      {
        q: '¿No encuentras un archivo que editaste?',
        a: 'Como todo el procesamiento ocurre 100% dentro de tu navegador, no almacenamos copias de los PDF subidos o exportados y no podemos recuperar archivos locales eliminados.',
      },
      {
        q: 'Por favor, no envíes PDF confidenciales por correo:',
        a: 'el correo estándar no está cifrado de extremo a extremo. Si necesitas compartir un ejemplo para reproducir un fallo, crea un pequeño PDF de prueba con texto ficticio.',
      },
    ],
    footerBefore: 'Los detalles del responsable y la arquitectura técnica están documentados en nuestra ',
    footerAboutLink: 'página Acerca de',
    footerMid: ' y en el ',
    footerChangelogLink: 'Registro de cambios.',
  },

  privacy: {
    metaTitle: 'Política de privacidad',
    metaDescription:
      'Política de privacidad de PDF Editor Asia: cómo tratamos (y no tratamos) tus archivos, la copia opcional de notas en Google Drive, cookies y datos publicitarios de Google AdSense.',
    h1: 'Política de privacidad',
    updatedLabel: 'Última actualización:',
    updatedDate: 'enero de 2027',
    shortVersion:
      'Resumen rápido: tus documentos se procesan completamente dentro de tu navegador y nunca se suben, almacenan ni son vistos por nosotros. No existe sistema de cuentas y no recopilamos tus documentos. La única excepción es la copia opcional de notas en Google Drive, que solo funciona si la conectas expresamente y guarda en tu propio Drive (ver sección 6).',
    s1Heading: '1. Quiénes somos',
    s1BodyBefore: '{site} ({domain}) es un conjunto gratuito de herramientas PDF en línea que funciona como sitio web estático. Contacto: ',
    s1BodyAfter: '.',
    s2Heading: '2. Tus archivos',
    s2Intro:
      'Todo el procesamiento — unir, dividir, organizar, comprimir, convertir, OCR, rellenar formularios, firmar, editar, imprimir, voz/resumen con IA, marcas de agua, cifrado y descifrado — ocurre localmente en tu navegador mediante JavaScript, WebAssembly, WebCrypto y WebGPU. Cuando usas herramientas de IA locales (PDF a voz, Voz a PDF o Resumir PDF con WebGPU), los pesos del modelo se descargan una sola vez desde nuestro alojamiento estático y tu navegador los guarda en caché local; el texto de tu documento nunca se envía a una API de IA. Tus archivos:',
    s2Bullets: [
      'Nunca se suben a ningún servidor (la copia opcional en Drive de la sección 6 guarda en tu propio Google Drive, no en nuestros servidores);',
      'Nunca se almacenan en nuestra infraestructura (no tenemos almacenamiento de documentos);',
      'Nunca se comparten con terceros;',
      'Permanecen únicamente en la memoria de tu navegador y se borran al cerrar o recargar la página.',
    ],
    s3Heading: '3. Información que recopilamos',
    s3Body:
      'No requerimos cuentas y no recopilamos nombres, correos ni documentos. Nuestro proveedor de alojamiento puede conservar registros técnicos temporales estándar (dirección IP, agente de usuario, URL solicitada) por seguridad y prevención de abusos, como cualquier sitio web. También recibimos estadísticas agregadas y anónimas mediante Google Analytics, como se detalla abajo.',
    s4Heading: '4. Cookies, publicidad y analítica',
    s4Intro:
      'Este sitio es gratuito y se financia mediante publicidad servida a través de Google AdSense. Proveedores externos, incluido Google, utilizan cookies para mostrar anuncios basados en tus visitas anteriores a este y otros sitios web.',
    s4Bullets: [
      {
        before: 'El uso de cookies publicitarias por parte de Google permite a Google y a sus socios mostrarte anuncios basados en tu visita a nuestro sitio y/o a otros sitios en Internet.',
        after: '',
      },
      {
        before: 'Puedes desactivar la publicidad personalizada visitando ',
        linkText: 'Google Ads Settings',
        linkHref: 'https://www.google.com/settings/ads',
        mid: ', o desactivar las cookies de proveedores externos para publicidad personalizada en ',
        link2Text: 'aboutads.info',
        link2Href: 'https://optout.aboutads.info/',
        after: '.',
      },
      {
        before: 'Cuando la ley lo exige (incluidos UE/EEE y Reino Unido), las cookies publicitarias solo se establecen tras elegir una opción en nuestro banner de consentimiento, conforme a Google Consent Mode. Si rechazas, los anuncios seguirán siendo no personalizados.',
        after: '',
      },
    ],
    s4Analytics: {
      before:
        'También usamos Google Analytics para entender el uso agregado del sitio (qué herramientas se visitan, región aproximada y tipo de dispositivo). Hasta que permitas la analítica en el banner de consentimiento, Google Analytics funciona en modo sin cookies mediante pings sin cookies. Si aceptas, Google establece cookies analíticas para distinguir visitas. Puedes desactivar Google Analytics por completo con ',
      linkText: 'el complemento de inhabilitación de Google',
      after: ', o simplemente rechazando la analítica en el banner.',
    },
    s5Heading: '5. Tus opciones de consentimiento',
    s5Paragraphs: [
      'Tu decisión de consentimiento se guarda localmente en tu navegador (localStorage), no en una cookie ni en nuestros servidores. Puedes cambiarla en cualquier momento borrando los datos del sitio en tu navegador; el banner volverá a aparecer.',
      'Cuando editas o firmas un documento, se guarda un borrador de tu sesión (el archivo y tus cambios) en tu navegador (IndexedDB) para que una recarga accidental no haga perder tu trabajo. Permanece solo en tu dispositivo y se elimina tras descargar el resultado o borrar los datos del sitio.',
    ],
    s6Heading: '6. Copia de seguridad en Google Drive (opcional, solo en Notas)',
    s6IntroBefore:
      'La función de notas incluye una copia opcional en Google Drive. Es totalmente voluntaria: nada accede a tu cuenta de Google a menos que pulses "',
    s6IntroQuote: 'Connect Google Drive',
    s6IntroAfter: '". Cuando lo haces:',
    s6Bullets: [
      {
        beforeCode: 'Inicias sesión directamente con Google (OAuth). Nunca vemos tu contraseña de Google y la aplicación no solicita datos de perfil: no conocemos tu correo ni tu nombre.',
        after: '',
      },
      {
        beforeCode: 'La aplicación solicita únicamente el permiso ',
        code: 'drive.file',
        mid: ': el permiso más limitado de Drive, que da acceso exclusivamente a los archivos creados por la propia aplicación. No puede ver, leer ni modificar ningún otro archivo de tu Drive.',
        after: '',
      },
      {
        beforeCode: 'Las copias de tus cuadernos se guardan en una carpeta ',
        mid: ' dentro de ',
        bold: 'tu propio Google Drive',
        after: ', no en nuestra infraestructura (no tenemos servidores). Siguen siendo tuyos: accesibles desde cualquier dispositivo donde inicies sesión y borrables por ti en cualquier momento.',
      },
      {
        beforeCode: 'El token de acceso a Drive se guarda solo en la memoria del navegador durante la sesión. Nunca se almacena, nunca se nos envía (esta función es 100% del lado del cliente) y se borra al desconectar o cerrar la pestaña.',
        after: '',
      },
    ],
    s6Outro: {
      before: 'Para eliminar las copias por completo, desconecta en la aplicación y borra la carpeta ',
      code: 'pdfeditor-notes',
      mid: ' en tu Google Drive. El tratamiento de tus datos de Drive por parte de Google se describe en ',
      linkText: 'la política de privacidad de Google',
      after: '.',
    },
    s7Heading: '7. Tus derechos (GDPR / CCPA)',
    s7BodyBefore:
      'Dado que no recopilamos datos personales más allá de los datos publicitarios y analíticos descritos arriba, por lo general no tenemos datos que acceder, corregir, exportar o eliminar. Para preguntas sobre el tratamiento de datos de publicidad o analítica por parte de Google, usa los enlaces anteriores o consulta su política de privacidad. Puedes escribirnos a ',
    s7BodyAfter: ' para cualquier solicitud de privacidad.',
    s8Heading: '8. Privacidad infantil',
    s8Body: 'Este sitio no está dirigido a menores de 13 años y no recopilamos conscientemente información personal de menores.',
    s9Heading: '9. Cambios en esta política',
    s9Body: 'Podemos actualizar esta política a medida que evoluciona el servicio. La fecha de "Última actualización" refleja la versión vigente.',
  },

  terms: {
    metaTitle: 'Términos de servicio',
    metaDescription: 'Términos de servicio de PDF Editor Asia: herramientas PDF gratuitas en el navegador ofrecidas tal cual.',
    h1: 'Términos de servicio',
    updatedLabel: 'Última actualización:',
    updatedDate: 'enero de 2027',
    s1Heading: '1. Aceptación',
    s1Body: 'Al usar {site} ({domain}) aceptas estos términos. Si no estás de acuerdo, por favor no utilices el sitio.',
    s2Heading: '2. El servicio',
    s2Body:
      '{site} ofrece herramientas PDF gratuitas en el navegador. Todo el procesamiento ocurre en tu propio dispositivo; nunca recibimos ni almacenamos tus documentos. El servicio es gratuito y se financia mediante publicidad.',
    s3Heading: '3. Uso aceptable',
    s3Body:
      'Aceptas usar las herramientas solo con documentos que poseas o estés autorizado a procesar. No debes usar el servicio para infringir derechos de terceros, lo que incluye eliminar contraseñas o protecciones de documentos a los que no tengas permiso de acceso.',
    s4Heading: '4. Sin garantía',
    s4Body:
      'El servicio se ofrece "tal cual" sin garantías de ningún tipo. No garantizamos que las herramientas funcionen sin interrupciones, sin errores o sean adecuadas para un propósito concreto. Conserva siempre tus archivos originales y verifica los documentos generados antes de confiar en ellos.',
    s5Heading: '5. Limitación de responsabilidad',
    s5Body:
      'En la máxima medida permitida por la ley, {site} y su responsable no son responsables de ningún daño, pérdida de datos o perjuicio indirecto derivado del uso del servicio.',
    s6Heading: '6. Firmas electrónicas',
    s6Body:
      'Las firmas electrónicas creadas con la herramienta Firmar PDF pueden tener validez legal en muchas jurisdicciones, pero los requisitos varían según el país y el tipo de documento. Eres responsable de confirmar que una firma creada aquí es válida para el uso previsto.',
    s7Heading: '7. Publicidad',
    s7Body:
      'El sitio muestra publicidad (actualmente mediante Google AdSense). El contenido de los anuncios es proporcionado por terceros; no respaldamos ni somos responsables de los productos o sitios anunciados.',
    s8Heading: '8. Guías y contenido educativo',
    s8BeforeLink: 'Las guías técnicas y documentación publicadas en nuestra sección de ',
    s8LinkText: 'Guías PDF',
    s8AfterLink:
      ' se ofrecen con fines informativos y educativos generales. Guarda siempre copias de seguridad de documentos importantes y verifica la compatibilidad con el sistema del destinatario antes de presentar trámites oficiales.',
    s9Heading: '9. Cambios',
    s9BeforeEmail: 'Podemos modificar estos términos o el servicio en cualquier momento. El uso continuado tras los cambios implica su aceptación. Contacto: ',
  },
};
