import type { LocaleInfoBundle } from './types';

export const jaInfo: LocaleInfoBundle = {
  about: {
    metaTitle: 'このサイトについて',
    metaDescription:
      'PDF Editor Asia について — ゼロアップロードのブラウザ完結アーキテクチャ、オープンソースの PDF・耐量子暗号パッケージ、実践ガイド、無料プライバシー重視ツールへの取り組み。',
    h1: '{site} について',
    introCloud:
      '多くのオンライン PDF サイトは同じクラウド型モデルを採用しています。リモートサーバーへ文書をアップロードし、処理待ちを行い、後で削除するという案内文を信頼する仕組みです。日常の契約書、請求書、確定申告書類、身分証、医療記録、社内レポートにとって、暗号化されていないファイルを第三者のサーバーへ送信することは不要なリスクを生じさせます。',
    introLocalBefore: '{site} は厳格な',
    introLocalBold1: 'クライアントサイド・ゼロアップロード設計',
    introLocalMid: 'で構築されています。本サイトのすべてのツールは最新の JavaScript、WebAssembly、WebCrypto、Web Workers、WebGPU を活用し、',
    introLocalBold2: 'ブラウザ内で 100% 完結',
    introLocalAfter:
      'します。ここで PDF を開くとデータは端末メモリ内にとどまり、バックエンドサーバーへ送信されることも、クラウドストレージに保存されることも、アカウントで操作履歴を追跡されることもありません。ブラウザの DevTools で確認したり、ページ読み込み後にオフラインで試したりしてご自身で検証できます。',
    toolsHeading: 'このサイトでできること（{count} 種類の PDF ツール + 手書きノート）',
    toolsIntro: '{site} は課金壁・1 日回数制限・透かしなしでドキュメント作業の全体をカバーします：',
    categories: [
      {
        label: '整理・最適化：',
        items: ['{merge-pdf}、{split-pdf}、{organize-pdf}（ドラッグ＆ドロップおよびキーボード並び替え）、{compress-pdf}。'],
      },
      {
        label: '編集・署名・フォーム入力：',
        items: [
          '{edit-pdf}（埋め込み PDF フォントを既定で保持するインプレース文字編集、画像、スタンプ、墨消し、ローカル直接印刷）、{fill-pdf-forms}（ネイティブ AcroForm フィールド入力と任意フラット化）、{sign-pdf}、{watermark-pdf}、{page-numbers}。',
        ],
      },
      {
        label: '変換・OCR：',
        items: [
          '{pdf-to-word}、{pdf-to-excel}、{pdf-to-jpg}、{jpg-to-pdf}、多言語セルフホスト OCR 搭載の {ocr-pdf}。',
        ],
      },
      {
        label: 'オンデバイス AI 音声・要約：',
        items: [
          '{pdf-to-speech}（6 種類のローカル Kokoro AI 音声で MP3 変換）、{speech-to-pdf}（ローカル Whisper 文字起こし）、{summarize-pdf}（ローカル WebGPU Qwen3 AI と非 WebGPU 環境向け即時抽出フォールバック）。',
        ],
      },
      {
        label: '標準・耐量子セキュリティ：',
        items: [
          '{protect-pdf}（AES-256）、{unlock-pdf}、{post-quantum-encryption}（ML-KEM-768・ML-KEM-1024・ハイブリッド X-Wing による .pqc 形式）。',
        ],
      },
      {
        label: '手書きノート：',
        items: [
          'スタイラスのパームリジェクション、フォルダ整理、PDF 挿入、任意の Google Drive 同期に対応した専用 {notes} アプリ。',
        ],
      },
    ],
    openSourceHeading: 'オープンソースエンジンと技術的透明性',
    openSourceIntro:
      '{site} を支えるコアエンジンは公開オープンソースライブラリとして開発・保守されており、開発者やセキュリティ監査人がコードを直接確認できます：',
    openSourceItems: [
      {
        pkg: '@winlinaung/pdf-toolkit (npm) および pdf_toolkit (pub.dev)',
        desc: 'ロスレス PDF 加工、AcroForm 検査・入力・フラット化、元フォント再埋め込み、DOCX/XLSX 出力、OCR パイプライン、ローカル暗号化。',
      },
      {
        pkg: '@winlinaung/post-quantum および post_quantum_cryptography',
        desc: '.pqc 暗号化コンテナ形式を支える純 TypeScript / Dart 実装の NIST ML-KEM およびハイブリッド X-Wing。',
      },
      {
        pkg: '@winlinaung/ink-engine および ink_engine',
        desc: '手書きノート向けの低遅延スタイラス描画、パームリジェクション、ノートブック保存。',
      },
    ],
    editorialHeading: '編集基準と継続的メンテナンス',
    editorialBefore: 'ツール群に加え、',
    editorialGuidesLink: 'PDF ガイド',
    editorialMid: ' ナレッジベースで独自の実践解説を公開し、すべてのリリースを ',
    editorialChangelogLink: '更新履歴',
    editorialAfter:
      ' で記録しています。各ガイドは実際の PDF 仕様上の課題に基づいて執筆し、公開前に本番ブラウザツールで検証しています。',
    freeHeading: '無料で提供し続けられる理由',
    freeBodyBefore:
      '高価なクラウド処理サーバーを持たず静的アセットとして配信しているため運用コストを低く抑えられます。控えめな広告によって、重要な機能をサブスクリプションに隠すことなく全 {count} ツールとガイドを無料で維持しています。広告同意と解析設定の詳細は ',
    freePrivacyLink: 'プライバシーポリシー',
    freeBodyMid: ' をご覧ください。不具合報告や機能要望は ',
    freeContactLink: 'お問い合わせ',
    freeBodyAfter: ' からお寄せください。',
    ctaTools: '全 {count} ツールを見る',
    ctaGuides: 'PDF ガイドを読む',
  },

  contact: {
    metaTitle: 'お問い合わせ',
    metaDescription: '{site} への不具合報告、ツール要望、プライバシーに関するご質問、セキュリティ報告はこちらから。',
    h1: 'お問い合わせ',
    intro:
      'ご質問、不具合報告、翻訳修正、新ツールのご提案、プライバシーに関するお問い合わせは、すべて直接確認しています。{site} にはユーザーアカウントがないため、メールが管理者へ連絡する最短の方法です。',
    mailSubject: '{site} へのお問い合わせ',
    responseTime: '通常の返信目安：1〜3 営業日。',
    detailsHeading: '記載いただくと役立つ情報',
    bugTitle: 'PDF の不具合報告',
    bugBody:
      'ツールの URL、ご利用のブラウザと OS（例：Windows の Chrome、iOS の Safari）、再現手順、画面に表示されたエラーメッセージをお知らせください。',
    privacySecTitle: 'プライバシー・セキュリティに関するご連絡',
    privacySecBody:
      'セキュリティ報告、オープンソースパッケージに関する質問、GDPR/CCPA 関連のご要望は、件名に「Security」または「Privacy」を含めて直接メールでお送りください。',
    faqHeading: 'お問い合わせ前のクイック回答',
    faqItems: [
      {
        q: '使い方ガイドをお探しですか？',
        a: 'フォント保持、OCR スキャン、フォームのフラット化、暗号化の手順については ',
        guidesLinkText: 'PDF ガイド',
        afterLink: ' をご覧ください。',
      },
      {
        q: '編集したファイルが見つからない場合',
        a: 'すべての処理はブラウザ内で 100% 完結するため、アップロードや出力された PDF の控えは保存しておらず、削除されたローカルファイルを復元することはできません。',
      },
      {
        q: '機密 PDF はメールで送信しないでください：',
        a: '通常のメールはエンドツーエンド暗号化されていません。不具合再現用のサンプルが必要な場合は、ダミー文字のみの小さなテスト PDF を作成してください。',
      },
    ],
    footerBefore: '管理者情報と技術アーキテクチャの詳細は ',
    footerAboutLink: 'このサイトについて',
    footerMid: ' と ',
    footerChangelogLink: '更新履歴をご覧ください。',
  },

  privacy: {
    metaTitle: 'プライバシーポリシー',
    metaDescription:
      'PDF Editor Asia のプライバシーポリシー — ファイルの取り扱い（および非保持）、ノート用の任意 Google Drive バックアップ、Cookie、Google AdSense データについて。',
    h1: 'プライバシーポリシー',
    updatedLabel: '最終更新日：',
    updatedDate: '2027年1月',
    shortVersion:
      '要約 — お客様の文書はブラウザ内で完結して処理され、当方がアップロード・保存・閲覧することは一切ありません。アカウント機能はなく、文書を収集しません。唯一の例外は手書きノートの任意 Google Drive バックアップ機能で、明示的に接続した場合のみ動作し、お客様ご自身の Drive に保存されます（第 6 項参照）。',
    s1Heading: '1. 運営者について',
    s1BodyBefore: '{site}（{domain}）は静的ウェブサイトとして運営される無料オンライン PDF ツール集です。連絡先：',
    s1BodyAfter: '。',
    s2Heading: '2. お客様のファイル',
    s2Intro:
      '結合、分割、整理、圧縮、変換、OCR、フォーム入力、署名、編集、印刷、AI 音声・要約、透かし、暗号化、復号を含むすべての処理は、クライアントサイドの JavaScript、WebAssembly、WebCrypto、WebGPU を使用してブラウザ内でローカルに実行されます。オンデバイス AI ツール（PDF 音声読み上げ、音声から PDF、WebGPU での PDF 要約）を使用する場合、モデルの重みは静的ホストから一度だけダウンロードされブラウザにキャッシュされますが、文書テキストが外部 AI API へ送信されることは一切ありません。お客様のファイルは：',
    s2Bullets: [
      'いかなるサーバーにもアップロードされません（第 6 項の任意 Drive バックアップは当方ではなくお客様ご自身の Google Drive に保存されます）。',
      '当方のインフラストラクチャには保存されません（文書ストレージを持ちません）。',
      '第三者と共有されることはありません。',
      'ブラウザのメモリ内のみに保持され、ページを閉じるか再読み込みすると破棄されます。',
    ],
    s3Heading: '3. 収集する情報',
    s3Body:
      'アカウント登録は不要で、氏名・メールアドレス・文書は収集しません。他のウェブサイトと同様に、ホスティング事業者がセキュリティおよび不正利用防止のため標準的な短命サーバーログ（IP アドレス、ユーザーエージェント、リクエスト URL）を保持する場合があります。また、下記のとおり Google Analytics 経由で匿名の集計利用統計を受け取ります。',
    s4Heading: '4. Cookie・広告・解析',
    s4Intro:
      '本サイトは無料で提供されており、Google AdSense を通じて配信される広告によって運営されています。Google を含む第三者配信事業者は、本サイトや他サイトへの過去のアクセス情報に基づいて広告を配信するために Cookie を使用します。',
    s4Bullets: [
      {
        before: 'Google が広告 Cookie を使用することにより、Google およびそのパートナーは本サイトやインターネット上の他サイトへのアクセス状況に基づいて適切な広告を表示できます。',
        after: '',
      },
      {
        before: 'パーソナライズ広告は ',
        linkText: 'Google 広告設定',
        linkHref: 'https://www.google.com/settings/ads',
        mid: ' から無効にできるほか、第三者配信事業者の Cookie 使用は ',
        link2Text: 'aboutads.info',
        link2Href: 'https://optout.aboutads.info/',
        after: ' でオプトアウトできます。',
      },
      {
        before: '法律で義務付けられている地域（EU・EEA・英国を含む）では、Google Consent Mode に従い、同意バナーでお客様が選択した後にのみ広告 Cookie が設定されます。拒否された場合、広告はパーソナライズされません。',
        after: '',
      },
    ],
    s4Analytics: {
      before:
        'また、サイト全体の利用傾向（どのツールページが閲覧されているか、おおよその地域・端末種別）を把握するため Google Analytics を使用しています。同意バナーで解析を許可するまで、Google Analytics は Cookie を使わない ping による Cookie レスモードで動作します。許可された場合、訪問を区別するために解析 Cookie が設定されます。Google Analytics は ',
      linkText: 'Google のオプトアウト ブラウザ アドオン',
      after: ' で完全に無効化できるほか、バナーで拒否することもできます。',
    },
    s5Heading: '5. 同意設定の管理',
    s5Paragraphs: [
      'お客様の同意選択は Cookie でも当方サーバーでもなく、ブラウザ内（localStorage）にローカル保存されます。ブラウザのサイトデータを削除することでいつでも変更でき、バナーが再表示されます。',
      '文書の編集や署名を行う際、誤ってページを再読み込みしても作業が失われないよう、セッションの下書き（ファイルと編集内容）がブラウザ内（IndexedDB）に保存されます。端末内にとどまり、結果のダウンロード後またはサイトデータ消去時に削除されます。',
    ],
    s6Heading: '6. Google Drive バックアップ（任意・ノートアプリのみ）',
    s6IntroBefore: 'ノート機能には任意の Google Drive バックアップが含まれます。完全に任意であり、「',
    s6IntroQuote: 'Connect Google Drive',
    s6IntroAfter: '」をクリックしない限り Google アカウントへアクセスすることはありません。接続時：',
    s6Bullets: [
      {
        beforeCode: 'Google（OAuth）で直接サインインします。Google パスワードを当方が見ることはなく、プロフィール情報も要求しないため、メールアドレスや氏名は取得しません。',
        after: '',
      },
      {
        beforeCode: 'アプリは最小限の Drive 権限である ',
        code: 'drive.file',
        mid: ' スコープのみを要求し、本アプリ自身が作成したファイルのみにアクセスします。Drive 内の他のファイルを閲覧・読み取り・変更することはできません。',
        after: '',
      },
      {
        beforeCode: 'ノートブックのバックアップは当方インフラではなく、',
        mid: ' フォルダ内の ',
        bold: 'お客様ご自身の Google Drive',
        after: ' に保存されます。お客様の所有物であり、サインインしたどの端末からでもアクセスでき、いつでも削除できます。',
      },
      {
        beforeCode: 'Drive アクセストークンはセッション中のみブラウザメモリに保持されます。保存も当方への送信も行われず（この機能は完全クライアントサイドです）、切断またはタブを閉じると破棄されます。',
        after: '',
      },
    ],
    s6Outro: {
      before: 'バックアップを完全に削除するには、アプリ内で接続解除し、Google Drive の ',
      code: 'pdfeditor-notes',
      mid: ' フォルダを削除してください。Google による Drive データの取り扱いについては ',
      linkText: 'Google プライバシーポリシー',
      after: 'をご覧ください。',
    },
    s7Heading: '7. お客様の権利（GDPR / CCPA）',
    s7BodyBefore:
      '上記の広告・解析データ以外に個人情報を収集していないため、通常、当方側でアクセス・訂正・書き出し・削除すべきデータは保有していません。Google による広告・解析データの取り扱いについては上記のオプトアウトリンクまたは Google のプライバシーポリシーをご参照ください。プライバシーに関するご質問は ',
    s7BodyAfter: ' までご連絡ください。',
    s8Heading: '8. 児童のプライバシー',
    s8Body: '本サイトは 13 歳未満のお子様を対象としておらず、児童から故意に個人情報を収集することはありません。',
    s9Heading: '9. 本ポリシーの変更',
    s9Body: 'サービスの改善に伴い本ポリシーを更新する場合があります。上記の「最終更新日」が最新版を示します。',
  },

  terms: {
    metaTitle: '利用規約',
    metaDescription: 'PDF Editor Asia の利用規約 — 現状有姿で提供される無料ブラウザ完結型 PDF ツール。',
    h1: '利用規約',
    updatedLabel: '最終更新日：',
    updatedDate: '2027年1月',
    s1Heading: '1. 規約への同意',
    s1Body: '{site}（{domain}）をご利用になることで、本規約に同意したものとみなされます。同意されない場合は本サイトの利用をお控えください。',
    s2Heading: '2. サービス内容',
    s2Body:
      '{site} は無料のブラウザベース PDF ツールを提供します。すべての処理はお客様の端末上で行われ、当方が文書を受信・保存することはありません。本サービスは無料であり、広告によって運営されています。',
    s3Heading: '3. 適切な利用',
    s3Body:
      'お客様は、ご自身が所有または処理権限を持つ文書に対してのみツールを使用するものとします。アクセス権限のない文書のパスワードや保護を解除する行為を含め、他者の権利を侵害する目的で本サービスを利用してはなりません。',
    s4Heading: '4. 無保証',
    s4Body:
      '本サービスはいかなる保証も伴わない「現状有姿（as is）」で提供されます。中断しないこと、誤りがないこと、特定目的への適合性を保証するものではありません。重要な結果に依拠する前に、必ず元ファイルを保管し出力文書を確認してください。',
    s5Heading: '5. 責任の制限',
    s5Body:
      '法律で認められる最大限の範囲において、本サービスの利用に起因するいかなる損害、データ損失、間接損害についても、{site} およびその運営者は責任を負いません。',
    s6Heading: '6. 電子署名',
    s6Body:
      'PDF 署名ツールで作成した電子署名は多くの法域で法的効力を持つ場合がありますが、要件は法域や文書種別によって異なります。ここで作成した署名が意図する用途に対して有効であるかの確認はお客様の責任となります。',
    s7Heading: '7. 広告',
    s7Body:
      '本サイトでは広告（現在は Google AdSense 経由）を表示しています。広告内容は第三者が提供するものであり、当方は広告対象の製品やサイトを推奨せず責任も負いません。',
    s8Heading: '8. ガイドおよび教育コンテンツ',
    s8BeforeLink: '',
    s8LinkText: 'PDF ガイド',
    s8AfterLink:
      ' セクションに掲載される技術ガイドおよび解説は、一般的な情報提供および教育目的で提供されます。重要な書類のバックアップを常に保管し、正式提出前に提出先システムとの互換性をご確認ください。',
    s9Heading: '9. 変更',
    s9BeforeEmail: '当方はいつでも本規約またはサービス内容を変更することがあります。変更後の継続利用は改定後の規約への同意とみなされます。連絡先：',
  },
};
