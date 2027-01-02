import type { LocalizedToolEntry, ToolPageLabels } from '../tools';

export const esLabels: ToolPageLabels = {
  faqTitle: 'Preguntas frecuentes',
  relatedHeading: 'Herramientas relacionadas',
  homeLabel: 'Inicio',
};

export const esTools: Record<string, LocalizedToolEntry> = {
  'merge-pdf': {
    name: 'Combinar PDF',
    h1: 'Combinar archivos PDF online gratis',
    tagline: 'Une varios documentos PDF en uno solo — en el orden que elijas y en segundos.',
    metaDescription:
      'Combina archivos PDF online gratis y de forma segura en tu navegador. Sin subir archivos a servidores, sin registro y sin pérdida de calidad.',
    intro: {
      heading: 'Une varios PDF en un solo archivo de forma privada',
      paragraphs: [
        'Combinar contratos, facturas o informes no debería obligarte a subir documentos confidenciales a un servidor externo. Esta herramienta une tus páginas directamente en tu navegador.',
        'Arrastra los archivos para ordenarlos, haz clic en Combinar PDF y descarga el documento final con texto seleccionable y calidad original.',
      ],
    },
    howToTitle: 'Cómo combinar archivos PDF en 3 pasos',
    howTo: [
      'Selecciona o arrastra dos o más archivos PDF a la zona de carga.',
      'Arrastra los archivos para ordenarlos como quieras unirlos.',
      'Haz clic en Combinar PDF y descarga tu documento unido.',
    ],
    faqs: [
      { q: '¿Cuántos archivos PDF puedo unir a la vez?', a: 'Puedes combinar hasta 20 archivos PDF en una sola operación, hasta 100 MB cada uno.' },
      { q: '¿Se reduce la calidad del PDF al combinarlo?', a: 'No. Las páginas se copian sin pérdida, conservando el texto seleccionable, las imágenes y los enlaces.' },
      { q: '¿Se suben mis documentos a un servidor?', a: 'No. Los archivos seleccionados se combinan en memoria dentro de tu navegador; ningún contrato ni factura sale de tu equipo.' },
      { q: '¿Es gratis y requiere registro?', a: 'Sí. Puedes unir tantos documentos PDF como necesites sin crear cuenta, sin marcas de agua y sin cuotas diarias.' },
    ],
  },
  'split-pdf': {
    name: 'Dividir PDF',
    h1: 'Dividir un PDF online gratis',
    tagline: 'Extrae páginas concretas o divide un PDF en archivos individuales.',
    metaDescription:
      'Divide archivos PDF online gratis en tu navegador. Extrae rangos de páginas o separa cada página en un ZIP sin subir nada.',
    intro: {
      heading: 'Extrae páginas de un PDF sin subirlo a internet',
      paragraphs: [
        'Separa capítulos, extrae páginas específicas o divide un PDF grande en archivos individuales de una página directamente en tu dispositivo.',
        'La división se realiza sin pérdida de calidad y puedes descargar todas las páginas juntas en un archivo ZIP.',
      ],
    },
    howToTitle: 'Cómo dividir un PDF en 3 pasos',
    howTo: [
      'Selecciona el archivo PDF que deseas dividir.',
      'Elige extraer un rango de páginas o dividir todas las páginas.',
      'Haz clic en Dividir PDF y descarga los archivos resultantes.',
    ],
    faqs: [
      { q: '¿Puedo extraer páginas no consecutivas?', a: 'Sí, escribe rangos y números separados por comas como 1-3, 5, 8-10.' },
      { q: '¿Pierde calidad el archivo al dividirlo?', a: 'No, las páginas se copian tal cual sin volver a comprimir imágenes ni fuentes.' },
      { q: '¿Mis archivos salen de mi dispositivo?', a: 'Jamás. El recorte de rangos de páginas se ejecuta con JavaScript local y el PDF resultante se genera directamente en tu dispositivo.' },
      { q: 'Tiene algún coste dividir un PDF?', a: 'Totalmente gratis. Extrae páginas o divide archivos completos sin registrarte ni pagar suscripciones.' },
    ],
  },
  'organize-pdf': {
    name: 'Organizar PDF',
    h1: 'Organizar páginas PDF online',
    tagline: 'Reordena, rota o elimina páginas de tu PDF visualmente.',
    metaDescription:
      'Organiza páginas PDF gratis en tu navegador. Arrastra para reordenar, rota o elimina páginas sin subir tus documentos.',
    intro: {
      heading: 'Reordena, rota y limpia las páginas de tu PDF',
      paragraphs: [
        'Consulta las miniaturas de cada página, corrige documentos escaneados al revés, elimina páginas en blanco o reordena secciones con el ratón o el teclado.',
        'Todo se procesa en tu navegador para mantener tus documentos privados y descargar el PDF limpio al instante.',
      ],
    },
    howToTitle: 'Cómo organizar un PDF en 3 pasos',
    howTo: [
      'Abre el PDF para ver las miniaturas de todas sus páginas.',
      'Arrastra, rota o elimina las páginas que quieras ajustar.',
      'Haz clic en Organizar PDF y descarga el documento actualizado.',
    ],
    faqs: [
      { q: '¿Puedo reordenar páginas con el teclado?', a: 'Sí, enfoca una página y pulsa Alt+← o Alt+→, o usa los botones de flecha en cada miniatura.' },
      { q: '¿Se puede deshacer un cambio antes de guardar?', a: 'Sí, el botón Deshacer (o Ctrl+Z) revierte los cambios de orden, rotación o eliminación.' },
      { q: '¿Se suben mis archivos?', a: 'No se sube nada. Las miniaturas y el reordenamiento de páginas se calculan en tu propio navegador sin enviar copias a la nube.' },
      { q: '¿Es gratuito?', a: 'Sí, es 100 % gratuito y sin límites de páginas ni marcas de agua añadidas al guardar.' },
    ],
  },
  'compress-pdf': {
    name: 'Comprimir PDF',
    h1: 'Comprimir PDF online gratis',
    tagline: 'Reduce el tamaño de tus archivos PDF manteniendo una calidad nítida.',
    metaDescription:
      'Comprime archivos PDF online gratis desde tu navegador. Elige compresión equilibrada o máxima para correo electrónico sin subir tus documentos.',
    intro: {
      heading: 'Reduce el peso de tus PDF sin perder legibilidad',
      paragraphs: [
        '¿Tu PDF supera el límite de correo electrónico o de un portal web? Optimiza el tamaño directamente en tu dispositivo eligiendo entre niveles equilibrado, fuerte o extremo.',
        'Tus documentos permanecen privados en todo momento porque la compresión se ejecuta localmente en tu navegador.',
      ],
    },
    howToTitle: 'Cómo comprimir un PDF en 3 pasos',
    howTo: [
      'Selecciona el archivo PDF que deseas reducir.',
      'Elige el nivel de compresión según la calidad y el tamaño deseado.',
      'Haz clic en Comprimir PDF y descarga el archivo optimizado.',
    ],
    faqs: [
      { q: '¿Qué nivel de compresión debo elegir?', a: 'Equilibrado ofrece la mejor relación entre tamaño y nitidez; Extremo reduce al máximo para envíos con límite estricto.' },
      { q: '¿Funciona con documentos escaneados?', a: 'Sí, los modos Fuerte y Extremo recomprimen las imágenes incrustadas para ahorrar el máximo espacio.' },
      { q: '¿Se sube mi PDF a la nube?', a: 'Nunca. La optimización de imágenes y metadatos corre localmente en tu navegador, ideal para expedientes confidenciales.' },
      { q: '¿Es gratis comprimir PDF?', a: 'Sí. Puedes reducir el tamaño de tus PDF gratis, sin registro y sin restricciones de uso diario.' },
    ],
  },
  'pdf-to-jpg': {
    name: 'PDF a JPG',
    h1: 'Convertir PDF a JPG online',
    tagline: 'Convierte cada página de tu PDF en una imagen JPG nítida o extráelas todas en ZIP.',
    metaDescription:
      'Convierte PDF a imágenes JPG gratis en tu navegador. Elige la resolución y descarga cada página o un archivo ZIP sin subir documentos.',
    intro: {
      heading: 'Exporta páginas PDF como imágenes JPG de alta resolución',
      paragraphs: [
        'Convierte presentaciones, facturas o escaneos PDF en imágenes JPG listas para compartir en redes sociales, presentaciones o mensajería.',
        'El renderizado se realiza en tu dispositivo con control total sobre la resolución de salida.',
      ],
    },
    howToTitle: 'Cómo convertir PDF a JPG en 3 pasos',
    howTo: [
      'Selecciona el archivo PDF que quieres convertir.',
      'Elige la calidad y resolución de las imágenes JPG.',
      'Haz clic en Convertir a JPG y descarga las imágenes o el ZIP.',
    ],
    faqs: [
      { q: '¿Puedo descargar todas las páginas a la vez?', a: 'Sí, al convertir un PDF multipágina puedes descargar un archivo ZIP con todas las imágenes numeradas.' },
      { q: '¿Se ven nítidos los textos pequeños?', a: 'Sí, puedes elegir alta resolución (2x o 3x) para textos pequeños y gráficos detallados.' },
      { q: '¿Se suben mis archivos?', a: 'No. El motor PDF.js renderiza cada página como imagen JPG en tu navegador sin transferir el documento original a ningún servidor.' },
      { q: '¿Es gratis?', a: 'Gratis al 100 %. Convierte y descarga todas las páginas en JPG o ZIP sin registrarte.' },
    ],
  },
  'pdf-to-word': {
    name: 'PDF a Word',
    h1: 'Convertir PDF a Word (.docx) online',
    tagline: 'Convierte cualquier PDF de texto en un documento Word (.docx) editable.',
    metaDescription:
      'Convierte archivos PDF a Word (.docx) gratis en tu navegador. Documentos editables al instante sin subir tus archivos a ningún servidor.',
    intro: {
      heading: 'Transforma tu PDF en un documento Word editable localmente',
      paragraphs: [
        'Reutiliza texto, títulos y párrafos de cualquier PDF en Microsoft Word, Google Docs o LibreOffice sin registrarte ni subir archivos confidenciales.',
        'La conversión conserva los saltos de párrafo y la estructura de lectura directamente en tu navegador.',
      ],
    },
    howToTitle: 'Cómo convertir PDF a Word en 3 pasos',
    howTo: [
      'Selecciona un PDF que contenga texto seleccionable.',
      'Elige si deseas mantener los saltos de página.',
      'Haz clic en Convertir a Word y descarga el archivo .docx.',
    ],
    faqs: [
      { q: '¿Funciona con PDF escaneados?', a: 'Si tu PDF es una imagen escaneada sin texto seleccionable, pásalo primero por nuestro herramienta OCR PDF.' },
      { q: '¿Puedo abrir el .docx en Google Docs y Word?', a: 'Sí, el archivo generado sigue el formato estándar .docx compatible con Word, Google Docs y LibreOffice.' },
      { q: '¿Es privado?', a: 'Nunca. El texto y los párrafos se extraen en tu navegador para construir el archivo .docx de forma totalmente privada.' },
      { q: '¿Tiene algún coste?', a: 'Sí. Convierte tus PDF a documentos Word (.docx) editables de forma gratuita y sin marcas de agua.' },
    ],
  },
  'pdf-to-excel': {
    name: 'PDF a Excel',
    h1: 'Convertir PDF a Excel (.xlsx) online',
    tagline: 'Extrae tablas y filas de tu PDF a una hoja de cálculo Excel (.xlsx) limpia.',
    metaDescription:
      'Convierte tablas PDF a Excel (.xlsx) gratis en tu navegador. Extrae filas y columnas localmente sin subir tus datos financieros.',
    intro: {
      heading: 'Extrae tablas de estados de cuenta y reportes PDF a Excel',
      paragraphs: [
        'Evita copiar y pegar filas a mano o subir extractos bancarios a servidores de terceros. Nuestro conversor detecta columnas y tablas localmente en tu navegador.',
        'Descarga una hoja de cálculo .xlsx lista para fórmulas, filtros y análisis.',
      ],
    },
    howToTitle: 'Cómo convertir PDF a Excel en 3 pasos',
    howTo: [
      'Selecciona el PDF con tablas o datos estructurados.',
      'Elige entre una sola hoja o una hoja por página.',
      'Haz clic en Convertir a Excel y descarga el archivo .xlsx.',
    ],
    faqs: [
      { q: '¿Detecta columnas automáticamente?', a: 'Sí, analiza la alineación horizontal del texto para reconstruir columnas y filas en formato .xlsx.' },
      { q: '¿Funciona con estados de cuenta bancarios?', a: 'Sí, y como todo ocurre en tu dispositivo, tus datos financieros nunca salen de tu equipo.' },
      { q: '¿Qué pasa si el PDF está escaneado?', a: 'Usa primero OCR PDF para convertir la imagen en texto seleccionable y luego conviértelo a Excel.' },
      { q: '¿Es gratuito?', a: 'Sí. Exporta tablas PDF a hojas de cálculo .xlsx gratis, sin cuentas ni límites por día.' },
    ],
  },
  'jpg-to-pdf': {
    name: 'JPG a PDF',
    h1: 'Convertir JPG a PDF online gratis',
    tagline: 'Combina imágenes JPG y PNG en un solo documento PDF ordenado.',
    metaDescription:
      'Convierte imágenes JPG o PNG a PDF gratis en tu navegador. Reordena fotos, elige tamaño de página y descarga al instante sin subidas.',
    intro: {
      heading: 'Une tus fotos y escaneos en un PDF limpio',
      paragraphs: [
        'Convierte recibos fotografiados, notas o imágenes JPG/PNG en un único PDF listo para imprimir o enviar por correo.',
        'Puedes reordenar las imágenes, ajustar márgenes y elegir el tamaño de página directamente desde tu dispositivo.',
      ],
    },
    howToTitle: 'Cómo convertir JPG a PDF en 3 pasos',
    howTo: [
      'Selecciona o arrastra una o varias imágenes JPG o PNG.',
      'Ordena las imágenes y elige el tamaño de página y orientación.',
      'Haz clic en Convertir a PDF y descarga tu documento.',
    ],
    faqs: [
      { q: '¿Puedo combinar varias imágenes en un solo PDF?', a: 'Sí, puedes añadir múltiples archivos JPG y PNG y ordenarlos antes de crear el PDF.' },
      { q: '¿Acepta imágenes PNG además de JPG?', a: 'Sí, admite JPG, JPEG y PNG sin pérdida de orientación.' },
      { q: '¿Se suben mis fotos?', a: 'No. Tus fotografías y recibos se ensamblan en un PDF dentro de tu navegador y nunca se almacenan en servidores externos.' },
      { q: '¿Es gratis?', a: 'Totalmente gratis. Genera PDF limpios a partir de tus imágenes sin registro ni costes ocultos.' },
    ],
  },
  'ocr-pdf': {
    name: 'OCR PDF',
    h1: 'Reconocimiento de texto OCR para PDF online',
    tagline: 'Convierte PDF escaneados en documentos con texto buscable y seleccionable.',
    metaDescription:
      'Aplica OCR a PDF escaneados gratis en tu navegador. Convierte imágenes en texto seleccionable y buscable sin subir archivos.',
    intro: {
      heading: 'Haz que cualquier PDF escaneado sea buscable y seleccionable',
      paragraphs: [
        'Los escáneres y fotos guardan páginas como imágenes que no permiten buscar ni copiar texto. Nuestro motor OCR ejecuta reconocimiento de texto localmente en tu navegador.',
        'Descarga un PDF con capa de texto invisible sobre la página original para buscar, copiar o convertir a Word y resumir.',
      ],
    },
    howToTitle: 'Cómo aplicar OCR a un PDF en 3 pasos',
    howTo: [
      'Selecciona el PDF escaneado o basado en imágenes.',
      'Elige el idioma del documento para mayor precisión.',
      'Haz clic en Ejecutar OCR y descarga tu PDF con texto seleccionable.',
    ],
    faqs: [
      { q: '¿Qué idiomas admite el OCR?', a: 'Admite inglés, birmano, español, alemán, ruso, hindi, chino, japonés y muchos más, sin descargar archivos desde servidores externos.' },
      { q: '¿Mantiene el aspecto visual original?', a: 'Sí, coloca una capa de texto invisible alineada sobre la imagen original.' },
      { q: '¿Se suben mis documentos?', a: 'No. Los modelos de reconocimiento Tesseract se ejecutan en tu propio equipo, por lo que tus documentos escaneados permanecen privados.' },
      { q: '¿Es gratis?', a: 'Sí. El reconocimiento óptico local es completamente gratuito, sin créditos por página ni registro.' },
    ],
  },
  'protect-pdf': {
    name: 'Proteger PDF',
    h1: 'Proteger PDF con contraseña online',
    tagline: 'Cifra tu PDF con contraseña AES-256 y permisos de impresión o copia.',
    metaDescription:
      'Protege archivos PDF con contraseña AES-256 gratis en tu navegador. Añade cifrado seguro sin subir tus documentos a la nube.',
    intro: {
      heading: 'Cifra tus PDF con AES-256 directamente en tu navegador',
      paragraphs: [
        'Proteger un PDF con contraseña en un sitio web tradicional tiene una contradicción: tendrías que enviarles el documento sin cifrar primero. Aquí el cifrado AES-256 ocurre 100 % en tu dispositivo.',
        'Configura contraseña de apertura y restringe impresión o copia según tus necesidades.',
      ],
    },
    howToTitle: 'Cómo proteger un PDF con contraseña en 3 pasos',
    howTo: [
      'Selecciona el PDF que deseas cifrar.',
      'Introduce una contraseña segura y ajusta los permisos.',
      'Haz clic en Proteger PDF y descarga el archivo cifrado.',
    ],
    faqs: [
      { q: '¿Qué tipo de cifrado utiliza?', a: 'Utiliza cifrado estándar AES-256 compatible con Adobe Acrobat, Chrome, Safari, Edge y lectores móviles.' },
      { q: '¿Pueden ver mi contraseña?', a: 'No. La contraseña y el documento solo existen en la memoria de tu navegador.' },
      { q: '¿Qué pasa si olvido la contraseña?', a: 'El cifrado AES-256 no tiene puerta trasera; guarda tu contraseña en un lugar seguro.' },
      { q: '¿Es gratuito?', a: 'Sí. Protege tus PDF con cifrado AES-256 gratis y sin crear una cuenta.' },
    ],
  },
  'unlock-pdf': {
    name: 'Desbloquear PDF',
    h1: 'Quitar contraseña a un PDF online',
    tagline: 'Elimina la contraseña de un PDF cuando ya conoces la clave.',
    metaDescription:
      'Desbloquea archivos PDF online gratis introduciendo su contraseña en tu navegador. Elimina restricciones sin subir tus archivos.',
    intro: {
      heading: 'Elimina la contraseña de tus propios PDF de forma privada',
      paragraphs: [
        'Si tienes la contraseña de un documento y quieres guardar una copia sin bloqueo para imprimir o archivar más cómodamente, esta herramienta la quita localmente en tu navegador.',
        'Tu archivo y tu contraseña nunca se envían a través de internet.',
      ],
    },
    howToTitle: 'Cómo desbloquear un PDF en 3 pasos',
    howTo: [
      'Selecciona el archivo PDF protegido.',
      'Introduce la contraseña actual del documento.',
      'Haz clic en Desbloquear PDF y descarga la copia sin contraseña.',
    ],
    faqs: [
      { q: '¿Puede descifrar un PDF sin conocer la contraseña?', a: 'No. Debes introducir la contraseña válida del documento; la herramienta no realiza ataques de fuerza bruta.' },
      { q: '¿Funciona con archivos cifrados con AES-256?', a: 'Sí, admite cifrado RC4 y AES de 128 y 256 bits.' },
      { q: '¿Es seguro para documentos confidenciales?', a: 'No. La contraseña que escribes y el proceso de descifrado se ejecutan solo en tu navegador y se descartan al cerrar la pestaña.' },
      { q: '¿Es gratuito?', a: 'Totalmente gratis. Desbloquea tus propios PDF con contraseña sin cuotas ni registro.' },
    ],
  },
  'post-quantum-encryption': {
    name: 'Cifrado Post-Cuántico',
    h1: 'Cifrado PDF post-cuántico (.pqc)',
    tagline: 'Cifra y descifra documentos PDF con criptografía resistente a ordenadores cuánticos.',
    metaDescription:
      'Cifra archivos PDF con criptografía post-cuántica ML-KEM híbrida (.pqc) en tu navegador. Seguridad de grado futuro 100 % local.',
    intro: {
      heading: 'Protege documentos a largo plazo frente a amenazas cuánticas',
      paragraphs: [
        'Utiliza encapsulamiento de claves post-cuántico ML-KEM / X-Wing combinado con cifrado autenticado para crear archivos .pqc que solo pueden abrirse con tu clave privada.',
        'Ideal para archivos sensibles que deben seguir siendo confidenciales durante décadas, sin subir nada a servidores externos.',
      ],
    },
    howToTitle: 'Cómo cifrar un PDF con criptografía post-cuántica en 3 pasos',
    howTo: [
      'Selecciona el modo Cifrar o Descifrar y carga tu archivo.',
      'Genera un par de claves ML-KEM o pega la clave pública/privada del destinatario.',
      'Descarga el archivo cifrado .pqc o el PDF descifrado al instante.',
    ],
    faqs: [
      { q: '¿Qué algoritmos post-cuánticos soporta?', a: 'Soporta ML-KEM-768, ML-KEM-1024 y el híbrido X-Wing (ML-KEM-768 + X25519) con cifrado autenticado.' },
      { q: '¿Por qué genera un archivo .pqc?', a: 'Los lectores PDF clásicos aún no implementan ML-KEM de forma nativa; el sobre .pqc garantiza interoperabilidad segura y verificable.' },
      { q: '¿Se envían mis claves a algún servidor?', a: 'Nunca. Tus claves ML-KEM y el cifrado del sobre .pqc se calculan con WebCrypto local; nada sale de tu dispositivo.' },
      { q: '¿Es gratuito?', a: 'Sí. La generación de claves ML-KEM y el cifrado .pqc son 100 % gratuitos y sin registro.' },
    ],
  },
  'sign-pdf': {
    name: 'Firmar PDF',
    h1: 'Firmar PDF online gratis',
    tagline: 'Dibuja, escribe o sube tu firma y colócala en cualquier página del PDF.',
    metaDescription:
      'Firma documentos PDF online gratis en tu navegador. Dibuja o escribe tu firma, colócala y descarga sin subir contratos a servidores.',
    intro: {
      heading: 'Firma contratos y formularios sin subirlos a terceros',
      paragraphs: [
        'Dibuja tu firma manuscrita con ratón o pantalla táctil, escríbela con tipografía caligráfica o sube una imagen PNG transparente.',
        'Colócala en cualquier página, ajáldala de tamaño y descarga tu PDF firmado al instante.',
      ],
    },
    howToTitle: 'Cómo firmar un PDF en 3 pasos',
    howTo: [
      'Abre el documento PDF que necesitas firmar.',
      'Crea tu firma (dibujar, escribir o subir imagen) y colócala en la página.',
      'Haz clic en Listo y descarga tu PDF firmado.',
    ],
    faqs: [
      { q: '¿Puedo añadir también la fecha o mi nombre?', a: 'Sí, puedes añadir cajas de texto y firmas tantas veces como necesites en cualquier página.' },
      { q: '¿Funciona en móvil y tablet?', a: 'Sí, puedes dibujar tu firma directamente con el dedo o un lápiz táctil.' },
      { q: '¿Se sube mi contrato?', a: 'No. Tu firma dibujada o imagen PNG se incrusta localmente en el PDF dentro del navegador sin subir documentos legales a terceros.' },
      { q: '¿Es gratuito?', a: 'Sí. Dibuja, escribe o sube tu firma y descarga el PDF firmado gratis y sin marcas de agua.' },
    ],
  },
  'edit-pdf': {
    name: 'Editar PDF',
    h1: 'Editor PDF online gratis y seguro',
    tagline: 'Edita texto existente conservando la fuente original, añade texto, imágenes, firmas y exporta a PDF, Word o Excel.',
    metaDescription:
      'Edita archivos PDF online gratis sin subirlos. Modifica texto conservando fuentes, añade imágenes, sellos, censura datos e imprime directamente.',
    intro: {
      heading: 'Un editor PDF completo que funciona 100 % en tu navegador',
      paragraphs: [
        'Haz clic sobre cualquier texto existente para corregirlo manteniendo la fuente original del documento — o cambia la tipografía, negrita, cursiva, tamaño y color cuando lo necesites.',
        'Añade cajas de texto, imágenes, dibujo libre, borrador, sellos, firmas, censura permanente e imprime o exporta a PDF, Word o Excel desde la barra superior.',
      ],
    },
    howToTitle: 'Cómo editar un PDF en 3 pasos',
    howTo: [
      'Abre tu archivo PDF en el editor interactivo.',
      'Edita texto existente, añade anotaciones, imágenes, firmas o censura información.',
      'Haz clic en Listo, Exportar o Imprimir para guardar tu documento.',
    ],
    faqs: [
      { q: '¿Conserva la fuente original al editar texto?', a: 'Sí. Por defecto reutiliza la fuente incrustada en el PDF, y solo cambia de fuente si tú eliges modificar la familia, peso o estilo.' },
      { q: '¿Puedo imprimir directamente después de editar?', a: 'Sí, el botón Imprimir de la barra aplica tus edites y abre el diálogo de impresión del navegador localmente.' },
      { q: '¿Se suben mis documentos?', a: 'Nunca. La edición de texto, fuentes incrustadas, imágenes, censura e impresión se procesan íntegramente en tu navegador.' },
      { q: '¿Es gratis?', a: 'Sí. Edita texto, imágenes, imprime y exporta sin suscripciones ni marcas de agua.' },
    ],
  },
  'fill-pdf-forms': {
    name: 'Rellenar Formularios PDF',
    h1: 'Rellenar formularios PDF online gratis',
    tagline: 'Completa campos de texto, casillas, botones de opción y listas desplegables directamente en tu navegador.',
    metaDescription:
      'Rellena formularios PDF interactivos (AcroForm) gratis y sin subir archivos. Aplana el formulario antes de descargar para hacerlo no editable.',
    intro: {
      heading: 'Completa formularios PDF sin exponer tus datos personales',
      paragraphs: [
        'Formularios fiscales, visados, contratos y fichas médicas contienen información privada. Nuestra herramienta detecta automáticamente todos los campos AcroForm en tu navegador.',
        'Rellena texto, marca casillas, elige opciones y activa Aplanar formulario si quieres fijar las respuestas de forma permanente.',
      ],
    },
    howToTitle: 'Cómo rellenar un formulario PDF en 3 pasos',
    howTo: [
      'Carga tu formulario PDF interactivo para detectar todos sus campos.',
      'Completa los campos de texto, casillas y selectores en pantalla.',
      'Haz clic en Rellenar Formulario PDF y descarga el documento completo.',
    ],
    faqs: [
      { q: '¿Qué hace la opción Aplanar formulario?', a: 'Integra tus respuestas en el contenido fijo de la página para que se vean igual en cualquier visor y no puedan editarse después.' },
      { q: '¿Qué tipos de campos admite?', a: 'Campos de texto de una y varias líneas, casillas de verificación, grupos de radio y menús desplegables.' },
      { q: '¿Qué pasa si mi PDF no tiene campos interactivos?', a: 'Puedes abrirlo en nuestro Editor PDF para añadir texto y firmas libremente sobre cualquier línea.' },
      { q: '¿Mis datos personales se suben a internet?', a: 'No. Los campos AcroForm se leen y rellenan en memoria local, por lo que tus datos fiscales o personales nunca salen de tu equipo.' },
    ],
  },
  'watermark-pdf': {
    name: 'Marca de Agua PDF',
    h1: 'Añadir marca de agua a un PDF online',
    tagline: 'Estampa texto personalizado con opacidad, ángulo y posición en todas tus páginas.',
    metaDescription:
      'Añade marcas de agua de texto a archivos PDF gratis en tu navegador. Personaliza fuente, tamaño, rotación y opacidad sin subir archivos.',
    intro: {
      heading: 'Estampa CONFIDENCIAL, BORRADOR o tu marca en segundos',
      paragraphs: [
        'Protege borradores y documentos internos con marcas de agua diagonales o centradas con control exacto de opacidad, tamaño y color.',
        'Todo se genera localmente en tu dispositivo y se aplica a todas las páginas o al rango que elijas.',
      ],
    },
    howToTitle: 'Cómo añadir marca de agua a un PDF en 3 pasos',
    howTo: [
      'Selecciona el archivo PDF al que quieres añadir la marca de agua.',
      'Escribe el texto y ajusta la opacidad, el tamaño y el ángulo.',
      'Haz clic en Añadir marca de agua y descarga tu PDF.',
    ],
    faqs: [
      { q: '¿Puedo elegir solo algunas páginas?', a: 'Sí, puedes aplicarla a todo el documento o a un rango de páginas concreto.' },
      { q: '¿Admite caracteres Unicode y acentos?', a: 'Sí, cambia automáticamente a la fuente Noto integrada cuando el texto contiene caracteres fuera de Latin-1.' },
      { q: '¿Se sube mi documento?', a: 'Nunca. La marca de agua vectorial se estampa sobre cada página en tu navegador sin enviar el archivo a ningún servidor.' },
      { q: '¿Es gratis?', a: 'Sí. Añade marcas de agua personalizadas en cualquier idioma gratis y sin crear cuenta.' },
    ],
  },
  'page-numbers': {
    name: 'Números de Página',
    h1: 'Añadir números de página a un PDF online',
    tagline: 'Numera tus páginas PDF con formato personalizado, posición y rango.',
    metaDescription:
      'Añade números de página a archivos PDF gratis en tu navegador. Elige posición, formato, página inicial y márgenes sin subir nada.',
    intro: {
      heading: 'Numera tus documentos PDF con precisión',
      paragraphs: [
        'Añade numeración limpia (“Página 1 de 10”, “1 / 10” o números simples) en la esquina o centro superior e inferior de tus páginas.',
        'Puedes omitir portadas o elegir el número inicial para que encaje con tu índice.',
      ],
    },
    howToTitle: 'Cómo añadir números de página en 3 pasos',
    howTo: [
      'Selecciona el documento PDF que deseas numerar.',
      'Elige la posición, el formato y el rango de páginas.',
      'Haz clic en Añadir números y descarga el PDF numerado.',
    ],
    faqs: [
      { q: '¿Puedo empezar a numerar desde la página 2 o 3?', a: 'Sí, especifica el rango de páginas y el número inicial para saltar portadas o índices.' },
      { q: 'Qué formatos de numeración hay?', a: 'Puedes elegir “1”, “Página 1”, “Página 1 de N” o “1 / N”.' },
      { q: '¿Se suben mis archivos?', a: 'No. La numeración se dibuja localmente sobre el PDF en tu navegador y el archivo final se descarga directo a tu disco.' },
      { q: '¿Es gratuito?', a: 'Totalmente gratis. Numera tus documentos sin marcas de agua ni registro previo.' },
    ],
  },
  'pdf-to-speech': {
    name: 'PDF a Voz',
    h1: 'Convertir PDF a audio MP3 con IA local',
    tagline: 'Escucha cualquier documento PDF con 6 voces de IA naturales y descárgalo en MP3.',
    metaDescription:
      'Convierte PDF a voz MP3 gratis en tu navegador con IA Kokoro local. 6 voces naturales, velocidad ajustable y 100 % privado.',
    intro: {
      heading: 'Convierte tus documentos en audiolibros naturales en tu navegador',
      paragraphs: [
        'Escucha artículos, apuntes o informes mientras viajas o descansas la vista. La síntesis de voz neuronal Kokoro se ejecuta localmente en tu dispositivo sin enviar tu texto a ninguna nube.',
        'Elige entre 6 voces, ajusta la velocidad y descarga el audio completo en formato MP3.',
      ],
    },
    howToTitle: 'Cómo convertir PDF a voz en 3 pasos',
    howTo: [
      'Selecciona un PDF o archivo .txt con texto legible.',
      'Elige una de las 6 voces de IA y ajusta la velocidad.',
      'Haz clic en Convertir a voz y descarga tu archivo MP3.',
    ],
    faqs: [
      { q: '¿El audio se genera en un servidor externo?', a: 'No, el modelo de voz se ejecuta en tu propio navegador; nada sale de tu dispositivo.' },
      { q: '¿Puedo descargar el resultado como MP3?', a: 'Sí, el audio se codifica localmente en MP3 para escucharlo sin conexión en cualquier dispositivo.' },
      { q: '¿Funciona con PDF escaneados?', a: 'Primero convierte el escaneo en texto seleccionable con OCR PDF y luego abre el resultado aquí para generar el audio.' },
      { q: '¿Es gratis?', a: 'Sí. Las 6 voces neuronales Kokoro locales y la descarga en MP3 son gratuitas y sin registro.' },
    ],
  },
  'speech-to-pdf': {
    name: 'Voz a PDF',
    h1: 'Convertir voz y audio a PDF con IA local',
    tagline: 'Graba tu voz o sube un archivo de audio y obtén un PDF limpio con la transcripción.',
    metaDescription:
      'Transcribe voz o audio a PDF gratis en tu navegador con reconocimiento Whisper local. Sin subir grabaciones a ningún servidor.',
    intro: {
      heading: 'Dicta notas o transcribe grabaciones directamente a PDF',
      paragraphs: [
        'Habla desde tu micrófono o sube una grabación de reunión o entrevista. El motor de reconocimiento de voz Whisper corre en tu navegador para mantener tus audios privados.',
        'Revisa el texto transcrito y descárgalo al instante como un documento PDF ordenado.',
      ],
    },
    howToTitle: 'Cómo convertir voz a PDF en 3 pasos',
    howTo: [
      'Graba desde el micrófono o selecciona un archivo de audio.',
      'Elige el idioma y pulsa Transcribir y crear PDF.',
      'Revisa la transcripción y descarga tu documento PDF.',
    ],
    faqs: [
      { q: '¿Se suben mis grabaciones de audio?', a: 'No. La grabación de micrófono y el modelo Whisper corren localmente en tu navegador; tu voz nunca se envía a una nube.' },
      { q: '¿Qué formatos de audio admite?', a: 'Admite grabación directa con micrófono y archivos comunes como MP3, WAV, M4A y WebM.' },
      { q: '¿Por qué tarda un poco la primera vez?', a: 'El modelo Whisper se descarga una sola vez en tu navegador y queda en caché para usos posteriores.' },
      { q: '¿Es gratis?', a: 'Sí. Dicta o transcribe notas de voz a PDF gratis, sin cuentas ni límites de uso.' },
    ],
  },
  'summarize-pdf': {
    name: 'Resumir PDF',
    h1: 'Resumir PDF online con IA local',
    tagline: 'Obtén un resumen claro de tu documento en tu navegador — sin subir nada.',
    metaDescription:
      'Resume archivos PDF online gratis en más de 100 idiomas. IA local con WebGPU o modo extractivo instantáneo sin descargar modelos.',
    intro: {
      heading: 'Resume informes y artículos sin subir tu documento',
      paragraphs: [
        'Extrae las ideas clave de contratos, papers o reportes largos directamente en tu dispositivo. En navegadores con WebGPU ejecuta el modelo Qwen3 en local; en el resto usa resumen extractivo instantáneo sin descargas pesadas.',
        'Elige resumen corto, medio o detallado, en párrafo o viñetas, y descárgalo como archivo de texto.',
      ],
    },
    howToTitle: 'Cómo resumir un PDF en 3 pasos',
    howTo: [
      'Selecciona el PDF o archivo .txt que quieres resumir.',
      'Elige la longitud (corto, medio, detallado) y el formato (párrafo o viñetas).',
      'Haz clic en Resumir y copia o descarga tu resumen.',
    ],
    faqs: [
      { q: '¿Funciona si mi navegador no tiene WebGPU?', a: 'Sí. Cambia automáticamente a modo extractivo instantáneo en tu navegador sin descargar el modelo de IA.' },
      { q: '¿Qué idiomas soporta?', a: 'Es multilingüe: resume en el idioma original del documento (español, inglés, birmano, chino, japonés, alemán, ruso, hindi y muchos más).' },
      { q: '¿Se sube mi documento?', a: 'Nunca. Tanto el modelo Qwen3 en WebGPU como el resumen extractivo instantáneo procesan el texto únicamente en tu dispositivo.' },
      { q: '¿Funciona con PDF escaneados?', a: 'No directamente; pasa el escaneo primero por OCR PDF para obtener texto seleccionable.' },
    ],
  },
};
