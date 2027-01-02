/**
 * Spanish (Español) chrome strings. Typed as DeepPartial<Dictionary> — any
 * key omitted here falls back to English at merge time. Machine-assisted
 * translation; refinable without breaking the build.
 */
import type { Dictionary } from './en';

type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends string ? string : DeepPartial<T[K]>;
};

export const es: DeepPartial<Dictionary> = {
  common: {
    tryAgain: 'Intentar de nuevo',
    cancel: 'Cancelar',
    download: 'Descargar',
    downloadAllZip: 'Descargar todo (.zip)',
    zipping: 'Comprimiendo…',
    processAnother: 'Procesar otro archivo',
    workingOnFile: 'Procesando tu archivo…',
    done: '¡Listo!',
    process: 'Procesar',
    copy: 'Copiar',
    resultMeta: '{count} archivo(s) · {size} en total',
    processedOnDevice: 'Procesado en tu dispositivo — no se subió nada.',
    notes: 'Notas',
    about: 'Acerca de',
    guides: 'Guías',
  },
  header: {
    privacyBadge: '100% privado — los archivos permanecen en tu dispositivo',
  },
  menu: {
    allTools: 'Todas las herramientas',
    openMenu: 'Abrir menú',
    closeMenu: 'Cerrar menú',
    about: 'Acerca de',
    privacy: 'Privacidad',
    filesNeverLeave: 'Tus archivos nunca salen de tu dispositivo',
  },
  categories: {
    organize: 'Dividir y combinar',
    convert: 'Convertir',
    optimize: 'Optimizar',
    edit: 'Editar y firmar',
    secure: 'Seguridad',
  },
  footer: {
    browserPromise: 'Cada herramienta funciona 100% en tu navegador — tus archivos nunca se suben.',
    handwrittenNotes: 'Notas manuscritas',
    company: 'Empresa',
    contact: 'Contacto',
    privacyPolicy: 'Política de privacidad',
    termsOfService: 'Términos del servicio',
    freeForever: 'Gratis para siempre. Sin registro. Sin subidas.',
    tagline: 'Todas las herramientas PDF que necesitas — 100% gratis, 100% privado, directamente en tu navegador.',
    guides: 'Guías PDF',
    changelog: 'Registro de cambios',
  },
  home: {
    heroBadge: 'Tus archivos nunca salen de tu dispositivo',
    heroTitle: 'Editor de PDF gratuito, privado y con IA —',
    heroTitleHighlight: 'edita y domina tus PDF de forma fácil, rápida y segura',
    heroSubtitle:
      '{count} herramientas gratuitas para combinar, dividir, comprimir, convertir, aplicar OCR, firmar, editar y proteger documentos PDF — con narración por IA y comandos de voz integrados. Todo funciona 100% en tu navegador, así que tus archivos permanecen privados.',
    toolsHeading: 'Todas las herramientas PDF',
    toolsSub: 'Cada herramienta es gratuita, ilimitada y privada — elige la que necesites.',
    voiceHeading: 'De PDF a voz, de voz a PDF',
    voiceSub:
      'Dos herramientas que no encontrarás en ningún otro sitio con este nivel de privacidad — ambas funcionan 100% en tu navegador.',
    voiceTtsTitle: 'Convertir PDF a voz',
    voiceTtsText:
      'Convierte cualquier documento en audio hablado natural. Seis voces de IA, velocidad ajustable y un MP3 descargable — generado en tu dispositivo.',
    voiceSttTitle: 'Convertir voz en PDF',
    voiceSttText:
      'Graba tu voz o suelta un archivo de audio y obtén un PDF de transcripción ordenado — el reconocimiento de voz se ejecuta completamente en tu dispositivo.',
    howHeading: 'Cómo funciona',
    whyHeading: 'Por qué elegir PDF Editor Asia',
    faqTitle: 'Preguntas frecuentes',
    steps: [
      {
        title: '1. Suelta tu archivo',
        text: 'Arrastra un PDF a cualquier herramienta o elige uno de tu dispositivo. No se sube nada — el archivo se abre directamente en tu navegador.',
      },
      {
        title: '2. Edítalo y domínalo',
        text: 'Combina, divide, comprime, firma, edita, protege — elige tu herramienta y ajusta las opciones según lo que necesites.',
      },
      {
        title: '3. Descarga al instante',
        text: 'Tu archivo terminado se genera en tu dispositivo y se guarda de inmediato. Sin colas de espera, sin enlaces por correo.',
      },
    ],
    why: [
      {
        title: 'Seguro y privado por diseño',
        text: 'Los archivos se procesan en tu dispositivo — no hay servidor al que subir nada. Edición de PDF segura, incluso para documentos confidenciales.',
      },
      {
        title: 'Gratis para siempre',
        text: 'Las {count} herramientas, uso ilimitado, salida de máxima calidad. Sin nivel premium que esconda lo que necesitas.',
      },
      {
        title: 'Sin registro',
        text: 'Sin cuenta, sin correo, sin instalación. Abre una herramienta y empieza a trabajar de inmediato.',
      },
      {
        title: 'Rápido',
        text: 'Sin esperas de subida. El procesamiento empieza en cuanto sueltas tu archivo y va a la velocidad de tu dispositivo.',
      },
      {
        title: 'Funciona en cualquier lugar',
        text: 'Funciona en todos los navegadores modernos — escritorio, tablet o teléfono. Una vez cargada la página, ni una conexión inestable interrumpe tu trabajo.',
      },
    ],
    faqs: [
      {
        q: '¿PDF Editor Asia es realmente gratuito?',
        a: 'Sí — todas las herramientas son gratuitas, sin límites de páginas, sin marcas de agua en tus resultados y sin registro. El sitio se mantiene con publicidad no intrusiva.',
      },
      {
        q: '¿Mis archivos se suben a un servidor?',
        a: 'Nunca. A diferencia de la mayoría de herramientas PDF en línea, todo aquí funciona localmente en tu navegador. Tus documentos se procesan en tu propio dispositivo y nunca se transmiten, almacenan ni ven por nadie más.',
      },
      {
        q: '¿Necesito crear una cuenta?',
        a: 'Sin cuentas, sin correo electrónico, sin instalación. Abre una herramienta, suelta tu archivo y descarga el resultado.',
      },
      {
        q: '¿Qué puedo hacer con PDF Editor Asia?',
        a: 'Combinar, dividir y organizar páginas, comprimir archivos, convertir PDF a Word y Excel o a imágenes y viceversa, añadir o quitar contraseñas, cifrar archivos con criptografía post-cuántica, firmar documentos, editar texto e imágenes, añadir marcas de agua, insertar números de página, hacer buscables los PDF escaneados con OCR, convertir PDF y archivos de texto en voz con narración por IA, y convertir grabaciones de voz en transcripciones PDF — {count} herramientas en total.',
      },
      {
        q: '¿Es seguro para documentos confidenciales?',
        a: 'Sí. Como el procesamiento ocurre completamente en tu dispositivo, los contratos, historiales médicos y documentos financieros nunca salen de tu ordenador. Es tan privado como abrir el archivo en tu escritorio.',
      },
      {
        q: '¿Funciona en el móvil?',
        a: 'Sí. Las herramientas funcionan en cualquier navegador moderno de Android, iPhone, iPad y ordenadores de escritorio.',
      },
    ],
    guidesHeading: 'Guías detalladas de PDF',
    guidesSub: 'Artículos técnicos originales sobre privacidad local en el navegador, preservación tipográfica, cifrado, OCR y formularios PDF.',
    guidesAllLink: 'Ver todas las guías →',
  },
  homeDropzone: {
    aria: 'Suelta un archivo PDF o haz clic para explorar',
    title: 'Suelta tu PDF aquí o haz clic para explorar',
    meta: 'Hasta 100 MB por archivo · procesado en tu dispositivo',
    notPdf: 'Elige un archivo PDF. Para imágenes, usa la herramienta JPG a PDF.',
    chooseTool: 'Elige una herramienta',
    close: 'Cerrar',
    chooseWhat: 'Elige lo que quieres hacer',
    staysOnDevice: 'Tu archivo permanece en este dispositivo — no se sube nada.',
    combinePrompt: '¿Prefieres combinar varios archivos?',
    goToMerge: 'Ir a Unir PDF',
  },
  dropzone: {
    aria: 'Suelta archivos aquí o haz clic para explorar',
    titleSingle: 'Suelta un archivo aquí o haz clic para explorar',
    titleMultiple: 'Suelta archivos aquí o haz clic para explorar',
    meta: '{exts} · hasta {size} por archivo',
    metaMultiple: '{exts} · hasta {size} por archivo · selecciona varios a la vez',
  },
  errors: {
    selectAtLeast: 'Selecciona al menos {count} archivo(s) primero',
    tooManyFiles: 'Puedes procesar hasta {count} archivos aquí',
    pdfEncrypted:
      'Este PDF está protegido con contraseña. Quita la contraseña primero — solo toma un segundo.',
    wrongPassword: 'Contraseña incorrecta',
    generic: 'Algo salió mal al procesar tu archivo.',
  },
  consent: {
    dialogLabel: 'Consentimiento de cookies',
    title: 'Sobre las cookies en este sitio',
    body: 'Tus archivos nunca salen de tu dispositivo. Usamos cookies para análisis de uso anónimo (Google Analytics) y publicidad (Google AdSense); puedes aceptarlas, rechazarlas o elegirlas individualmente.',
    privacyPolicy: 'Política de privacidad',
    acceptAll: 'Aceptar todo',
    rejectNonEssential: 'Rechazar las no esenciales',
    manage: 'Administrar',
    saveChoices: 'Guardar preferencias',
    manageIntro:
      'Tus documentos siempre se procesan en tu dispositivo — las cookies solo se usan para publicidad y análisis de uso anónimo. Elige qué permites:',
    essential: 'Esenciales',
    essentialDesc: 'Siempre activas — mantienen las herramientas funcionando',
    required: 'Obligatorio',
    analytics: 'Análisis de uso',
    analyticsDesc: 'Estadísticas anónimas de Google Analytics que nos ayudan a mejorar las herramientas',
    personalizedAds: 'Publicidad personalizada',
    personalizedAdsDesc: 'Permite a Google mostrar publicidad más relevante',
  },
  privacyNote:
    '100% privado: esta herramienta funciona completamente en tu navegador. Tu archivo nunca se sube a ningún servidor.',
  language: {
    label: 'Idioma',
  },
  fileList: {
    addMore: 'Añadir más archivos',
    clearAll: 'Limpiar todo',
    moveUp: 'Subir',
    moveDown: 'Bajar',
    remove: 'Eliminar',
    filesCount: '{count} archivo(s)',
    pagesCount: '{count} página(s)',
    dropPrompt: 'Suelta archivos aquí o haz clic para elegir',
    reorderHint: 'Arrastra para reordenar o usa los botones de flecha.',
    selectedAria: 'Archivos seleccionados',
    willBeFirst: 'será el primero',
    removeFile: 'Quitar {name}',
  },
  pageThumbs: {
    selectAll: 'Seleccionar todo',
    deselectAll: 'Deseleccionar todo',
    rotateLeft: 'Girar 90° a la izquierda',
    rotateRight: 'Girar 90° a la derecha',
    moveLeft: 'Mover a la izquierda',
    moveRight: 'Mover a la derecha',
    duplicate: 'Duplicar',
    delete: 'Eliminar',
    restore: 'Restaurar',
    pageLabel: 'Página {num}',
    selectedCount: '{count} seleccionada(s)',
    loadingPages: 'Generando vistas previas…',
    previewFailed: 'Vista previa no disponible',
    openError: 'No se pudo abrir este PDF',
    pageCountOne: '{count} página · arrastra, usa las flechas o pulsa Alt+←/→ para reordenar',
    pageCountMany: '{count} páginas · arrastra, usa las flechas o pulsa Alt+←/→ para reordenar',
    undo: 'Deshacer',
    pagesAria: 'Páginas',
    pageAlt: 'Página {n}',
    moveLeftAria: 'Mover página {n} a la izquierda',
    moveLeftTitle: 'Mover a la izquierda (Alt+←)',
    moveRightAria: 'Mover página {n} a la derecha',
    moveRightTitle: 'Mover a la derecha (Alt+→)',
    rotateAria: 'Rotar página {n}',
    deleteAria: 'Eliminar página {n}',
    hint: 'Arrastra páginas, toca las flechas o enfoca una página y pulsa Alt+←/→ para reordenar · pasa el cursor para rotar y eliminar',
  },
  toolShell: {
    compatibilityLabel: 'Compatibilidad y salida:',
    relatedGuides: 'Guías PDF relacionadas',
    allGuides: 'Todas las guías →',
  },
};
