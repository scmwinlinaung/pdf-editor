/**
 * Japanese (日本語) chrome strings. Typed as DeepPartial<Dictionary> — any
 * key omitted here falls back to English at merge time. Machine-assisted
 * translation; refinable without breaking the build. Technical terms (PDF,
 * OCR, AI, MP3, ZIP) stay in Latin script per common usage.
 */
import type { Dictionary } from './en';

type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends string ? string : DeepPartial<T[K]>;
};

export const ja: DeepPartial<Dictionary> = {
  common: {
    tryAgain: '再試行',
    cancel: 'キャンセル',
    download: 'ダウンロード',
    downloadAllZip: 'すべてダウンロード (.zip)',
    zipping: 'ZIP 作成中…',
    processAnother: '別のファイルを処理',
    workingOnFile: 'ファイルを処理しています…',
    done: '完了！',
    process: '処理開始',
    copy: 'コピー',
    resultMeta: '{count} ファイル · 合計 {size}',
    processedOnDevice: 'デバイス上で処理されました — アップロードは一切ありません。',
    notes: 'ノート',
    about: '概要',
    guides: 'ガイド',
  },
  header: {
    privacyBadge: '100% プライベート — ファイルはデバイスから出ません',
  },
  menu: {
    allTools: 'すべてのツール',
    openMenu: 'メニューを開く',
    closeMenu: 'メニューを閉じる',
    about: '概要',
    privacy: 'プライバシー',
    filesNeverLeave: 'ファイルはデバイスから一切出ません',
  },
  categories: {
    organize: '分割・結合',
    convert: '変換',
    optimize: '最適化',
    edit: '編集・署名',
    secure: 'セキュリティ',
  },
  footer: {
    browserPromise: 'すべてのツールはブラウザ内で 100% 動作 — ファイルはアップロードされません。',
    handwrittenNotes: '手書きノート',
    company: '会社情報',
    contact: 'お問い合わせ',
    privacyPolicy: 'プライバシーポリシー',
    termsOfService: '利用規約',
    freeForever: 'ずっと無料。登録不要。アップロード不要。',
    tagline: '必要な PDF ツールをすべて網羅 — 100% 無料・完全プライベート、ブラウザ内だけで完結。',
    guides: 'PDF ガイド',
    changelog: '更新履歴',
  },
  home: {
    heroBadge: 'ファイルはデバイスから一切出ません',
    heroTitle: '100% 無料・プライベート・AI 搭載の PDF エディタ —',
    heroTitleHighlight: 'PDF を簡単・高速・安全に編集',
    heroSubtitle:
      '{count} 個の無料ツールで PDF の結合・分割・圧縮・変換・OCR・署名・編集・保護が可能 — AI 読み上げと音声コマンドを内蔵。すべてブラウザ内で 100% 動作するため、ファイルはプライベートなままです。',
    toolsHeading: 'すべての PDF ツール',
    toolsSub: 'どのツールも無料・無制限・プライベート — 必要なものをお選びください。',
    voiceHeading: 'PDF から音声、音声から PDF',
    voiceSub:
      'このレベルのプライバシーで他にはない 2 つのツール — どちらもブラウザ内で 100% 動作します。',
    voiceTtsTitle: 'PDF を音声に変換',
    voiceTtsText:
      'あらゆる文書を自然な音声に変換。6 つの AI ボイス、調整可能な速度、ダウンロード可能な MP3 — すべてデバイス上で生成。',
    voiceSttTitle: '音声を PDF に変換',
    voiceSttText:
      '声を録音するか音声ファイルをドロップすると、整った文字起こし PDF が得られます — 音声認識は完全にデバイス上で実行。',
    howHeading: '使い方',
    whyHeading: 'PDF Editor Asia が選ばれる理由',
    faqTitle: 'よくある質問',
    steps: [
      {
        title: '1. ファイルをドロップ',
        text: 'PDF をツールにドラッグするか、デバイスから選択。アップロードは一切なく、ファイルはブラウザ内で直接開きます。',
      },
      {
        title: '2. 編集・加工',
        text: '結合、分割、圧縮、署名、編集、保護 — ツールを選び、目的に合わせてオプションを調整。',
      },
      {
        title: '3. すぐダウンロード',
        text: '完成したファイルはデバイス上で生成され、すぐに保存されます。待ち行列もメールリンクもなし。',
      },
    ],
    why: [
      {
        title: '設計から安全・プライベート',
        text: 'ファイルはデバイス上で処理 — アップロード先のサーバーが存在しません。機密文書でも安全な PDF 編集。',
      },
      {
        title: 'ずっと無料',
        text: '全 {count} ツール、無制限利用、フルクオリティ出力。必要な機能を隠すプレミアム枠はありません。',
      },
      {
        title: '登録不要',
        text: 'アカウント不要、メール不要、インストール不要。ツールを開いてすぐ作業開始。',
      },
      {
        title: '高速',
        text: 'アップロード待ちなし。ファイルをドロップした瞬間に処理が始まり、デバイスの速度で実行されます。',
      },
      {
        title: 'どこでも動作',
        text: '最新のブラウザならどこでも動作 — デスクトップ、タブレット、スマートフォン。ページを読み込めば、不安定な回線でも作業は中断されません。',
      },
    ],
    faqs: [
      {
        q: 'PDF Editor Asia は本当に無料ですか？',
        a: 'はい — すべてのツールが無料です。ページ数制限なし、透かしなし、登録不要。サイトは控えめな広告で運営されています。',
      },
      {
        q: 'ファイルはサーバーにアップロードされますか？',
        a: 'いいえ。ほとんどのオンライン PDF ツールと違い、ここではすべてブラウザ内でローカルに動作します。文書はご自身のデバイス上で処理され、転送・保存・第三者による閲覧は一切ありません。',
      },
      {
        q: 'アカウントが必要ですか？',
        a: 'アカウント不要、メール不要、インストール不要。ツールを開き、ファイルをドロップし、結果をダウンロードするだけです。',
      },
      {
        q: 'PDF Editor Asia でできることは？',
        a: 'ページの結合・分割・整理、ファイルサイズの圧縮、PDF と Word・Excel・画像の相互変換、パスワードの追加・解除、ポスト量子暗号によるファイル暗号化、文書への署名、テキストや画像の編集、透かしの追加、ページ番号の挿入、OCR によるスキャン PDF の検索可能化、AI 読み上げによる PDF・テキストの音声変換、音声録音の PDF 文字起こし — 全 {count} ツール。',
      },
      {
        q: '機密文書でも安全ですか？',
        a: 'はい。処理はすべてデバイス上で行われるため、契約書、医療記録、財務文書が PC の外に出ることはありません。デスクトップでファイルを開くのと同じくらいプライベートです。',
      },
      {
        q: 'モバイルでも使えますか？',
        a: 'はい。Android、iPhone、iPad、デスクトップの最新ブラウザで動作します。',
      },
    ],
    guidesHeading: '詳しい PDF 技術ガイド',
    guidesSub: 'ブラウザ内プライバシー保護、フォント維持、暗号化、OCR、PDF フォームに関するオリジナル解説記事。',
    guidesAllLink: 'すべてのガイドを見る →',
  },
  homeDropzone: {
    aria: 'PDF ファイルをドロップまたはクリックして選択',
    title: 'PDF をここにドロップするか、クリックして選択',
    meta: '1 ファイル最大 100 MB · デバイス上で処理',
    notPdf: 'PDF ファイルを選択してください。画像は JPG to PDF ツールをご利用ください。',
    chooseTool: 'ツールを選択',
    close: '閉じる',
    chooseWhat: 'やりたいことを選択',
    staysOnDevice: 'ファイルはこの端末内にとどまります — アップロードは一切ありません。',
    combinePrompt: '複数のファイルを結合しますか？',
    goToMerge: 'PDF 結合へ移動',
  },
  dropzone: {
    aria: 'ファイルをドロップまたはクリックして選択',
    titleSingle: 'ファイルをここにドロップするか、クリックして選択',
    titleMultiple: 'ファイルをここにドロップするか、クリックして選択',
    meta: '{exts} · 1 ファイル最大 {size}',
    metaMultiple: '{exts} · 1 ファイル最大 {size} · 複数選択可',
  },
  errors: {
    selectAtLeast: 'まず {count} 個以上のファイルを選択してください',
    tooManyFiles: 'ここで処理できるのは最大 {count} ファイルです',
    pdfEncrypted:
      'この PDF はパスワードで保護されています。先にパスワードを解除してください — 1 秒でできます。',
    wrongPassword: 'パスワードが違います',
    generic: 'ファイルの処理中に問題が発生しました。',
  },
  consent: {
    dialogLabel: 'Cookie 同意',
    title: 'このサイトの Cookie について',
    body: 'ファイルがデバイスから出ることはありません。匿名の利用分析（Google Analytics）と広告（Google AdSense）に Cookie を使用しています。すべて受け入れる、拒否する、個別に選ぶことができます。',
    privacyPolicy: 'プライバシーポリシー',
    acceptAll: 'すべて受け入れる',
    rejectNonEssential: '必須以外を拒否',
    manage: '管理',
    saveChoices: '選択を保存',
    manageIntro:
      '文書は常にデバイス上で処理されます — Cookie は広告と匿名の利用分析にのみ使われます。許可する範囲を選択してください：',
    essential: '必須',
    essentialDesc: '常にオン — ツールの動作に必要',
    required: '必須',
    analytics: '利用分析',
    analyticsDesc: 'ツール改善に役立つ匿名の Google Analytics 統計',
    personalizedAds: 'パーソナライズ広告',
    personalizedAdsDesc: 'Google がより関連性の高い広告を表示できるようにします',
  },
  privacyNote:
    '100% プライベート：このツールは完全にブラウザ内で動作します。ファイルがサーバーにアップロードされることはありません。',
  language: {
    label: '言語',
  },
  fileList: {
    addMore: 'ファイルを追加',
    clearAll: 'すべてクリア',
    moveUp: '上へ移動',
    moveDown: '下へ移動',
    remove: '削除',
    filesCount: '{count} ファイル',
    pagesCount: '{count} ページ',
    dropPrompt: 'ファイルをここにドロップまたはクリックして選択',
    reorderHint: 'ドラッグまたは矢印ボタンで順番を変更できます。',
    selectedAria: '選択済みファイル',
    willBeFirst: '先頭になります',
    removeFile: '{name} を削除',
  },
  pageThumbs: {
    selectAll: 'すべて選択',
    deselectAll: '選択解除',
    rotateLeft: '左に 90° 回転',
    rotateRight: '右に 90° 回転',
    moveLeft: '左へ移動',
    moveRight: '右へ移動',
    duplicate: '複製',
    delete: '削除',
    restore: '元に戻す',
    pageLabel: '{num} ページ',
    selectedCount: '{count} 件選択中',
    loadingPages: 'ページプレビューを生成中…',
    previewFailed: 'プレビューを表示できません',
    openError: 'この PDF を開けませんでした',
    pageCountOne: '{count} ページ · ドラッグ、矢印ボタン、または Alt+←/→ で並べ替え',
    pageCountMany: '{count} ページ · ドラッグ、矢印ボタン、または Alt+←/→ で並べ替え',
    undo: '元に戻す',
    pagesAria: 'ページ',
    pageAlt: '{n} ページ',
    moveLeftAria: '{n} ページを左へ移動',
    moveLeftTitle: '左へ移動 (Alt+←)',
    moveRightAria: '{n} ページを右へ移動',
    moveRightTitle: '右へ移動 (Alt+→)',
    rotateAria: '{n} ページを回転',
    deleteAria: '{n} ページを削除',
    hint: 'ページをドラッグするか矢印ボタンまたは Alt+←/→ で並べ替え · ホバーで回転と削除',
  },
  toolShell: {
    compatibilityLabel: '互換性と出力：',
    relatedGuides: '関連 PDF ガイド',
    allGuides: 'すべてのガイド →',
  },
};
