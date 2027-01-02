import type { LocaleInfoBundle } from './types';

export const zhInfo: LocaleInfoBundle = {
  about: {
    metaTitle: '关于我们',
    metaDescription:
      '关于 PDF Editor Asia — 我们的零上传浏览器架构、开源 PDF 与后量子加密软件包、实用指南以及对免费隐私工具的承诺。',
    h1: '关于 {site}',
    introCloud:
      '大多数在线 PDF 网站采用相同的云端模式：将文档上传到远程服务器，排队等待处理，然后寄希望于一条承诺稍后删除文件的提示。对于日常合同、发票、税表、身份证件、医疗记录和内部报告，将未加密文件上传至第三方服务器会带来不必要的暴露风险。',
    introLocalBefore: '{site} 基于严格的',
    introLocalBold1: '客户端零上传架构',
    introLocalMid: '构建。本站点的每个工具都',
    introLocalBold2: '完全在您的网页浏览器内运行',
    introLocalAfter:
      '，采用现代 JavaScript、WebAssembly、WebCrypto、Web Workers 和 WebGPU。当您在此打开 PDF 时，字节始终留在您的设备内存中——不会发送至后端服务器、不会存储在云存储桶中，也没有任何账号追踪您处理的文档。您可以通过浏览器开发者工具自行验证，或在页面加载后离线使用核心工具。',
    toolsHeading: '您可以在这里完成什么（{count} 款专用 PDF 工具 + 手写笔记）',
    toolsIntro: '{site} 覆盖完整的文档处理流程，无付费墙、无每日限额、无输出水印：',
    categories: [
      {
        label: '整理与优化：',
        items: ['{merge-pdf}、{split-pdf}、{organize-pdf}（支持拖拽与键盘重排）以及 {compress-pdf}。'],
      },
      {
        label: '编辑、签名与填写表单：',
        items: [
          '{edit-pdf}（默认保留 PDF 原嵌入字体的就地文本编辑、图片、印章、密文遮盖及本地直接打印）、{fill-pdf-forms}（原生 AcroForm 表单字段，可选扁平化）、{sign-pdf}、{watermark-pdf} 和 {page-numbers}。',
        ],
      },
      {
        label: '格式转换与 OCR：',
        items: [
          '{pdf-to-word}、{pdf-to-excel}、{pdf-to-jpg}、{jpg-to-pdf} 以及内置多语种文字识别的 {ocr-pdf}。',
        ],
      },
      {
        label: '设备端 AI 语音与摘要：',
        items: [
          '{pdf-to-speech}（6 种本地 Kokoro AI 语音导出 MP3）、{speech-to-pdf}（本地 Whisper 转录）和 {summarize-pdf}（本地 WebGPU Qwen3 AI，在无 WebGPU 时自动回退至即时提取式摘要）。',
        ],
      },
      {
        label: '传统与后量子安全：',
        items: [
          '{protect-pdf}（AES-256）、{unlock-pdf} 和 {post-quantum-encryption}（采用 ML-KEM-768、ML-KEM-1024 与混合 X-Wing 的 .pqc 格式）。',
        ],
      },
      {
        label: '手写笔记：',
        items: [
          '独立的 {notes} 应用，支持触控笔防误触、文件夹管理、PDF 插入以及可选的个人 Google Drive 同步。',
        ],
      },
    ],
    openSourceHeading: '开源引擎与技术透明度',
    openSourceIntro:
      '驱动 {site} 的核心引擎作为公开的开源库构建并维护，方便开发者与安全审查人员直接审阅代码：',
    openSourceItems: [
      {
        pkg: '@winlinaung/pdf-toolkit (npm) 与 pdf_toolkit (pub.dev)',
        desc: '无损 PDF 处理、AcroForm 检查/填写/扁平化、原嵌入字体重用、DOCX/XLSX 导出、OCR 管线与本地加密。',
      },
      {
        pkg: '@winlinaung/post-quantum 与 post_quantum_cryptography',
        desc: '纯 TypeScript 与 Dart 实现的 NIST ML-KEM 及混合 X-Wing 密钥封装，支撑我们的 .pqc 加密格式。',
      },
      {
        pkg: '@winlinaung/ink-engine 与 ink_engine',
        desc: '低延迟触控笔墨迹渲染、防手掌误触与笔记本存储，驱动手写笔记应用。',
      },
    ],
    editorialHeading: '编辑规范与持续维护',
    editorialBefore: '除工具外，我们还在 ',
    editorialGuidesLink: 'PDF 指南',
    editorialMid: ' 知识库发布原创实操教程，并在 ',
    editorialChangelogLink: '更新日志',
    editorialAfter:
      ' 中公开记录每次发布。每篇指南都基于真实 PDF 规范边界情况撰写，并在发布前通过我们的在线浏览器工具实测验证。',
    freeHeading: '网站如何保持免费',
    freeBodyBefore:
      '由于所有文件均作为静态资源托管，无需昂贵的云端计算服务器，我们的运营成本保持在较低水平。非侵入式广告让全部 {count} 款工具与指南永久免费，不将核心功能锁在订阅背后。请阅读我们的 ',
    freePrivacyLink: '隐私政策',
    freeBodyMid: ' 了解广告同意与分析控制详情，或通过 ',
    freeContactLink: '联系我们',
    freeBodyAfter: ' 反馈问题与建议功能。',
    ctaTools: '浏览全部 {count} 款工具',
    ctaGuides: '阅读 PDF 指南',
  },

  contact: {
    metaTitle: '联系我们',
    metaDescription: '联系 {site} 反馈错误、申请新工具、咨询隐私问题或提交安全反馈。',
    h1: '联系我们',
    intro:
      '无论是使用疑问、错误报告、翻译修正、新工具建议还是隐私咨询，我们都会亲自阅读并审阅每一封来信。由于 {site} 不设用户账号，电子邮件是联系维护者最快捷的方式。',
    mailSubject: '{site} 咨询',
    responseTime: '通常回复时间：1–3 个工作日。',
    detailsHeading: '建议附上的实用信息',
    bugTitle: '反馈 PDF 错误',
    bugBody:
      '请提供工具页面网址、您的浏览器和操作系统（例如 Windows 上的 Chrome 或 iOS 上的 Safari）、复现步骤以及屏幕上显示的错误提示。',
    privacySecTitle: '隐私与安全咨询',
    privacySecBody:
      '如需提交安全漏洞报告、开源软件包咨询或 GDPR/CCPA 请求，请直接发信并在邮件主题中注明“Security”或“Privacy”。',
    faqHeading: '写信前的快速解答',
    faqItems: [
      {
        q: '需要操作教程？',
        a: '请查看我们的 ',
        guidesLinkText: 'PDF 指南',
        afterLink: '，了解字体保留、OCR 扫描、表单扁平化和加密的详细步骤。',
      },
      {
        q: '找不到刚才编辑的文件？',
        a: '由于所有处理都在您的浏览器中 100% 本地完成，我们不保存上传或导出的 PDF 副本，也无法恢复已删除的本地文件。',
      },
      {
        q: '请勿通过邮件发送机密 PDF：',
        a: '普通电子邮件并非端到端加密。如需提供可复现错误的示例，请制作一份包含虚构文字的小型测试 PDF。',
      },
    ],
    footerBefore: '维护者信息与技术架构详情记录在我们的 ',
    footerAboutLink: '关于页面',
    footerMid: ' 与 ',
    footerChangelogLink: '更新日志中。',
  },

  privacy: {
    metaTitle: '隐私政策',
    metaDescription:
      'PDF Editor Asia 隐私政策 — 我们如何处理（以及不处理）您的文件、手写笔记可选的 Google Drive 备份、Cookie 以及 Google AdSense 广告数据。',
    h1: '隐私政策',
    updatedLabel: '最后更新：',
    updatedDate: '2027 年 1 月',
    shortVersion:
      '简要说明 — 您的文档完全在浏览器内处理，绝不会被我们上传、存储或查看。没有账号系统，也不收集您的文档。唯一例外是手写笔记的可选 Google Drive 备份功能，仅在您主动连接后运行，且只保存到您自己的 Drive 中 — 详见第 6 节。',
    s1Heading: '1. 我们是谁',
    s1BodyBefore: '{site} ({domain}) 是一款以静态网站形式运营的免费在线 PDF 工具集。联系方式：',
    s1BodyAfter: '。',
    s2Heading: '2. 您的文件',
    s2Intro:
      '所有处理操作——合并、拆分、整理、压缩、转换、OCR、填写表单、签名、编辑、打印、AI 语音/摘要、水印、加密与解密——均在您的网页浏览器中通过客户端 JavaScript、WebAssembly、WebCrypto 与 WebGPU 本地完成。当您使用设备端 AI 工具（PDF 转语音、语音转 PDF 或基于 WebGPU 的 PDF 摘要）时，模型权重仅首次从我们的静态托管下载并缓存至浏览器本地；您的文档文本绝不会发送至任何 AI API。您的文件：',
    s2Bullets: [
      '绝不上传至任何服务器（第 6 节所述的可选 Drive 备份保存到您自己的 Google Drive，而非我们的服务器）；',
      '绝不存储在我们的基础设施中（我们没有文档存储服务）；',
      '绝不与任何第三方共享；',
      '仅保存在浏览器内存中，关闭或刷新页面后即被清除。',
    ],
    s3Heading: '3. 我们收集的信息',
    s3Body:
      '我们无需注册账号，不收集姓名、邮箱地址或文档。与任何网站一样，我们的网络托管商可能会出于安全与防滥用目的保留短期标准服务器日志（IP 地址、User-Agent、请求的 URL）。我们还会通过 Google Analytics 获取匿名汇总的使用统计，详见下文。',
    s4Heading: '4. Cookie、广告与分析',
    s4Intro:
      '本网站免费提供，并通过 Google AdSense 投放的广告维持运营。包括 Google 在内的第三方供应商会使用 Cookie 根据您先前对本网站及其他网站的访问记录展示广告。',
    s4Bullets: [
      {
        before: 'Google 使用广告 Cookie 使其及其合作伙伴能够根据您对本网站和/或互联网上其他网站的访问向您展示广告。',
        after: '',
      },
      {
        before: '您可以访问 ',
        linkText: 'Google 广告设置',
        linkHref: 'https://www.google.com/settings/ads',
        mid: ' 选择停用个性化广告，或在 ',
        link2Text: 'aboutads.info',
        link2Href: 'https://optout.aboutads.info/',
        after: ' 停用第三方供应商用于个性化广告的 Cookie。',
      },
      {
        before: '在法律要求的地区（包括欧盟/欧洲经济区及英国），广告 Cookie 仅在您通过我们的同意横幅做出选择后依据 Google Consent Mode 设置。若您拒绝，广告将保持非个性化状态。',
        after: '',
      },
    ],
    s4Analytics: {
      before:
        '我们还使用 Google Analytics 了解网站的整体使用情况（访问了哪些工具页面、大致地区和设备类型）。在您于同意横幅中允许分析前，Google Analytics 以无 Cookie 模式通过无 Cookie 信号运行。若您允许，Google 会设置分析 Cookie 以区分访问。您可以使用 ',
      linkText: 'Google 官方停用浏览器插件',
      after: ' 完全退出 Google Analytics，或直接在横幅中拒绝分析。',
    },
    s5Heading: '5. 您的同意选择',
    s5Paragraphs: [
      '您的同意决定保存在您的浏览器本地（localStorage）中，而非 Cookie 或我们的服务器。您可以随时通过清除浏览器的站点数据来更改选择，横幅将重新显示。',
      '当您编辑或签署文档时，会话草稿（文件与更改）会保存在浏览器本地（IndexedDB），以防意外刷新导致工作丢失。它仅留在您的设备上，在您下载结果或清除站点数据时自动删除。',
    ],
    s6Heading: '6. Google Drive 备份（可选，仅限笔记应用）',
    s6IntroBefore: '笔记功能包含可选的 Google Drive 备份。该功能完全自愿：除非您点击“',
    s6IntroQuote: 'Connect Google Drive',
    s6IntroAfter: '”，否则不会有任何操作访问您的 Google 账号。连接后：',
    s6Bullets: [
      {
        beforeCode: '您直接通过 Google (OAuth) 登录。我们绝不会看到您的 Google 密码，应用也不会请求个人资料信息——我们不知道您的邮箱地址或姓名。',
        after: '',
      },
      {
        beforeCode: '应用仅请求 ',
        code: 'drive.file',
        mid: ' 权限范围：最窄的 Drive 权限，仅允许访问由本应用自行创建的文件。它无法查看、读取或修改您 Drive 中的任何其他文件。',
        after: '',
      },
      {
        beforeCode: '您的笔记本备份保存在 ',
        mid: ' 文件夹内，位于 ',
        bold: '您自己的 Google Drive',
        after: ' 中，而非我们的基础设施。它们始终属于您：可在您登录的任何设备上访问，也可随时自行删除。',
      },
      {
        beforeCode: 'Drive 访问令牌仅在当前会话期间保存在浏览器内存中。绝不持久存储，绝不发送给我们（该功能 100% 运行于客户端），断开连接或关闭标签页后立即清除。',
        after: '',
      },
    ],
    s6Outro: {
      before: '如需彻底删除备份，请在应用中断开连接并删除您 Google Drive 中的 ',
      code: 'pdfeditor-notes',
      mid: ' 文件夹。Google 自身如何处理您的 Drive 数据请参阅 ',
      linkText: 'Google 隐私政策',
      after: '。',
    },
    s7Heading: '7. 您的权利（GDPR / CCPA）',
    s7BodyBefore:
      '由于除上述广告和分析数据外我们不收集其他个人数据，我们通常不持有可供访问、更正、导出或删除的数据。有关 Google 处理广告或分析数据的问题，请使用上方退出链接或查阅其隐私政策。如有任何隐私问题，请发送邮件至 ',
    s7BodyAfter: '。',
    s8Heading: '8. 儿童隐私',
    s8Body: '本网站不面向 13 岁以下儿童，我们不会有意收集儿童的个人信息。',
    s9Heading: '9. 本政策的变更',
    s9Body: '随着服务演进，我们可能会更新本政策。上方“最后更新”日期反映当前生效版本。',
  },

  terms: {
    metaTitle: '服务条款',
    metaDescription: 'PDF Editor Asia 服务条款 — 按现状提供的免费浏览器端 PDF 工具。',
    h1: '服务条款',
    updatedLabel: '最后更新：',
    updatedDate: '2027 年 1 月',
    s1Heading: '1. 接受条款',
    s1Body: '使用 {site} ({domain}) 即表示您同意本条款。如不同意，请勿使用本网站。',
    s2Heading: '2. 服务内容',
    s2Body:
      '{site} 提供免费的浏览器端 PDF 工具。所有处理均在您自己的设备上进行；我们绝不接收或存储您的文档。本服务免费提供并由广告支持。',
    s3Heading: '3. 合理使用',
    s3Body:
      '您同意仅对本自有或获授权处理的文档使用这些工具。您不得利用本服务侵犯他人权利，包括移除您无权访问的文档的密码或保护机制。',
    s4Heading: '4. 免责声明',
    s4Body:
      '本服务按“现状”提供，不附带任何形式的保证。我们不保证工具不中断、无错误或适合特定用途。在依赖处理结果前，请始终保留原始文件并核验输出文档。',
    s5Heading: '5. 责任限制',
    s5Body:
      '在法律允许的最大范围内，{site} 及其运营者不对因使用本服务而产生的任何损害、数据丢失或间接损失承担责任。',
    s6Heading: '6. 电子签名',
    s6Body:
      '使用 PDF 签名工具创建的电子签名在许多司法管辖区可能具有法律效力，但具体要求因司法管辖区和文档类型而异。您有责任确认在此创建的签名符合您的预期用途。',
    s7Heading: '7. 广告',
    s7Body:
      '本网站展示广告（目前通过 Google AdSense）。广告内容由第三方提供；我们不背书也不对广告中的产品或网站负责。',
    s8Heading: '8. 指南与教育内容',
    s8BeforeLink: '我们在 ',
    s8LinkText: 'PDF 指南',
    s8AfterLink:
      ' 栏目发布的技术指南与文档仅供一般信息和教育参考。请始终保留重要文档的备份，并在正式提交前检查与接收方系统的兼容性。',
    s9Heading: '9. 条款变更',
    s9BeforeEmail: '我们可能随时修订本条款或服务。变更后继续使用即视为接受修订。联系方式：',
  },
};
