import type { Locale } from '../index';

export interface SharedToolUi {
  documentPreview: string;
  pagePreview: string;
  previewUnavailable: string;
  previewFailed: string;
  prevPage: string;
  nextPage: string;
  pwWeak: string;
  pwFair: string;
  pwStrong: string;
  pwSuffix: string;
  pwMismatch: string;
  unsavedSessionPrefix: string;
  savedMinAgo: string;
  resumeSession: string;
  discard: string;
  exit: string;
  done: string;
}

const en: SharedToolUi = {
  documentPreview: 'Document preview',
  pagePreview: 'Page preview',
  previewUnavailable: 'Preview unavailable',
  previewFailed: 'Preview failed',
  prevPage: 'Previous page',
  nextPage: 'Next page',
  pwWeak: 'Weak',
  pwFair: 'Fair',
  pwStrong: 'Strong',
  pwSuffix: 'password',
  pwMismatch: 'Passwords do not match',
  unsavedSessionPrefix: 'You have an unsaved session —',
  savedMinAgo: 'saved {min} min ago',
  resumeSession: 'Resume session',
  discard: 'Discard',
  exit: '✕ Exit',
  done: 'Done',
};

const my: SharedToolUi = {
  documentPreview: 'စာရွက်စာတမ်း အစမ်းကြည့်ရန်',
  pagePreview: 'စာမျက်နှာ အစမ်းကြည့်ရန်',
  previewUnavailable: 'အစမ်းကြည့်၍ မရပါ',
  previewFailed: 'အစမ်းကြည့်ခြင်း မအောင်မြင်ပါ',
  prevPage: 'ယခင်စာမျက်နှာ',
  nextPage: 'နောက်စာမျက်နှာ',
  pwWeak: 'အားနည်းသော',
  pwFair: 'အလယ်အလတ်',
  pwStrong: 'ခိုင်မာသော',
  pwSuffix: 'စကားဝှက်',
  pwMismatch: 'စကားဝှက်နှစ်ခု မတူညီပါ',
  unsavedSessionPrefix: 'သိမ်းဆည်းမထားသော လုပ်ငန်းစဉ် ရှိပါသည် —',
  savedMinAgo: '{min} မိနစ်အကြာ သိမ်းဆည်းခဲ့သည်',
  resumeSession: 'ဆက်လုပ်ရန်',
  discard: 'ဖျက်ပစ်ရန်',
  exit: '✕ ထွက်ရန်',
  done: 'ပြီးပါပြီ',
};

const es: SharedToolUi = {
  documentPreview: 'Vista previa del documento',
  pagePreview: 'Vista previa de la página',
  previewUnavailable: 'Vista previa no disponible',
  previewFailed: 'Error al cargar la vista previa',
  prevPage: 'Página anterior',
  nextPage: 'Página siguiente',
  pwWeak: 'Débil',
  pwFair: 'Aceptable',
  pwStrong: 'Fuerte',
  pwSuffix: 'contraseña',
  pwMismatch: 'Las contraseñas no coinciden',
  unsavedSessionPrefix: 'Tienes una sesión sin guardar —',
  savedMinAgo: 'guardada hace {min} min',
  resumeSession: 'Reanudar sesión',
  discard: 'Descartar',
  exit: '✕ Salir',
  done: 'Listo',
};

const de: SharedToolUi = {
  documentPreview: 'Dokumentvorschau',
  pagePreview: 'Seitenvorschau',
  previewUnavailable: 'Vorschau nicht verfügbar',
  previewFailed: 'Vorschau fehlgeschlagen',
  prevPage: 'Vorherige Seite',
  nextPage: 'Nächste Seite',
  pwWeak: 'Schwach',
  pwFair: 'Mittel',
  pwStrong: 'Stark',
  pwSuffix: 'Passwort',
  pwMismatch: 'Passwörter stimmen nicht überein',
  unsavedSessionPrefix: 'Du hast eine ungespeicherte Sitzung —',
  savedMinAgo: 'vor {min} Min. gespeichert',
  resumeSession: 'Sitzung fortsetzen',
  discard: 'Verwerfen',
  exit: '✕ Beenden',
  done: 'Fertig',
};

const ru: SharedToolUi = {
  documentPreview: 'Предпросмотр документа',
  pagePreview: 'Предпросмотр страницы',
  previewUnavailable: 'Предпросмотр недоступен',
  previewFailed: 'Ошибка предпросмотра',
  prevPage: 'Предыдущая страница',
  nextPage: 'Следующая страница',
  pwWeak: 'Слабый',
  pwFair: 'Средний',
  pwStrong: 'Надёжный',
  pwSuffix: 'пароль',
  pwMismatch: 'Пароли не совпадают',
  unsavedSessionPrefix: 'У вас есть несохранённая сессия —',
  savedMinAgo: 'сохранено {min} мин. назад',
  resumeSession: 'Продолжить',
  discard: 'Отменить',
  exit: '✕ Выйти',
  done: 'Готово',
};

const hi: SharedToolUi = {
  documentPreview: 'दस्तावेज़ पूर्वावलोकन',
  pagePreview: 'पेज पूर्वावलोकन',
  previewUnavailable: 'पूर्वावलोकन उपलब्ध नहीं है',
  previewFailed: 'पूर्वावलोकन विफल',
  prevPage: 'पिछला पेज',
  nextPage: 'अगला पेज',
  pwWeak: 'कमज़ोर',
  pwFair: 'ठीक-ठाक',
  pwStrong: 'मज़बूत',
  pwSuffix: 'पासवर्ड',
  pwMismatch: 'पासवर्ड मेल नहीं खाते',
  unsavedSessionPrefix: 'आपका एक सत्र सहेजा नहीं गया है —',
  savedMinAgo: '{min} मिनट पहले सहेजा गया',
  resumeSession: 'सत्र जारी रखें',
  discard: 'हटाएँ',
  exit: '✕ बाहर निकलें',
  done: 'पूर्ण',
};

const zh: SharedToolUi = {
  documentPreview: '文档预览',
  pagePreview: '页面预览',
  previewUnavailable: '无法预览',
  previewFailed: '预览失败',
  prevPage: '上一页',
  nextPage: '下一页',
  pwWeak: '弱',
  pwFair: '中等',
  pwStrong: '强',
  pwSuffix: '密码',
  pwMismatch: '两次输入的密码不一致',
  unsavedSessionPrefix: '你有一个未保存的编辑会话 —',
  savedMinAgo: '{min} 分钟前保存',
  resumeSession: '继续编辑',
  discard: '放弃',
  exit: '✕ 退出',
  done: '完成',
};

const ja: SharedToolUi = {
  documentPreview: 'ドキュメントプレビュー',
  pagePreview: 'ページプレビュー',
  previewUnavailable: 'プレビューを表示できません',
  previewFailed: 'プレビューに失敗しました',
  prevPage: '前のページ',
  nextPage: '次のページ',
  pwWeak: '弱い',
  pwFair: '普通',
  pwStrong: '強い',
  pwSuffix: 'パスワード',
  pwMismatch: 'パスワードが一致しません',
  unsavedSessionPrefix: '未保存のセッションがあります —',
  savedMinAgo: '{min}分前に保存',
  resumeSession: '再開する',
  discard: '破棄',
  exit: '✕ 終了',
  done: '完了',
};

export const SHARED_TOOL_UI: Record<Locale, SharedToolUi> = {
  en,
  my,
  es,
  de,
  ru,
  hi,
  zh,
  ja,
};
