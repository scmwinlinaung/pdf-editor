/**
 * Simplified Chinese (简体中文) chrome strings. Typed as
 * DeepPartial<Dictionary> — any key omitted here falls back to English at
 * merge time. Machine-assisted translation; refinable without breaking the
 * build. Technical terms (PDF, OCR, AI, MP3, ZIP) stay in Latin script per
 * common usage.
 */
import type { Dictionary } from './en';

type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends string ? string : DeepPartial<T[K]>;
};

export const zh: DeepPartial<Dictionary> = {
  common: {
    tryAgain: '重试',
    cancel: '取消',
    download: '下载',
    downloadAllZip: '全部下载 (.zip)',
    zipping: '正在打包…',
    processAnother: '处理另一个文件',
    workingOnFile: '正在处理您的文件…',
    done: '完成！',
    process: '开始处理',
    copy: '复制',
    resultMeta: '{count} 个文件 · 共 {size}',
    processedOnDevice: '在您的设备上处理 — 未上传任何内容。',
    notes: '笔记',
    about: '关于',
  },
  header: {
    privacyBadge: '100% 私密 — 文件保留在您的设备上',
  },
  menu: {
    allTools: '全部工具',
    openMenu: '打开菜单',
    closeMenu: '关闭菜单',
    about: '关于',
    privacy: '隐私',
    filesNeverLeave: '文件永远不会离开您的设备',
  },
  categories: {
    organize: '拆分与合并',
    convert: '转换',
    optimize: '优化',
    edit: '编辑与签名',
    secure: '安全',
  },
  footer: {
    browserPromise: '每个工具都在您的浏览器中 100% 本地运行 — 文件从不上传。',
    handwrittenNotes: '手写笔记',
    company: '公司',
    contact: '联系我们',
    privacyPolicy: '隐私政策',
    termsOfService: '服务条款',
    freeForever: '永久免费。无需注册。无需上传。',
  },
  home: {
    heroBadge: '您的文件永远不会离开您的设备',
    heroTitle: '100% 免费、私密、AI 驱动的 PDF 编辑器 —',
    heroTitleHighlight: '轻松、快速、安全地编辑和处理您的 PDF',
    heroSubtitle:
      '{count} 款免费工具，可合并、拆分、压缩、转换、OCR、签名、编辑和保护 PDF 文档 — 内置 AI 朗读和语音命令。一切都在您的浏览器中 100% 运行，文件始终私密。',
    toolsHeading: '所有 PDF 工具',
    toolsSub: '每款工具都免费、无限量且私密 — 选择您需要的。',
    voiceHeading: 'PDF 转语音，语音转 PDF',
    voiceSub: '两款工具，同等隐私级别无处可寻 — 均在您的浏览器中 100% 运行。',
    voiceTtsTitle: 'PDF 转语音',
    voiceTtsText:
      '将任何文档转换为自然语音。六种 AI 声音、可调语速、可下载的 MP3 — 全部在您的设备上生成。',
    voiceSttTitle: '语音转 PDF',
    voiceSttText:
      '录制您的声音或拖入音频文件，获得整洁的转录 PDF — 语音识别完全在您的设备上运行。',
    howHeading: '使用方法',
    whyHeading: '为什么选择 PDF Editor Asia',
    faqTitle: '常见问题',
    steps: [
      {
        title: '1. 拖入文件',
        text: '将 PDF 拖入任意工具，或从设备中选择。不会上传任何内容 — 文件直接在浏览器中打开。',
      },
      {
        title: '2. 编辑与处理',
        text: '合并、拆分、压缩、签名、编辑、保护 — 选择工具，按需调整选项。',
      },
      {
        title: '3. 立即下载',
        text: '完成的文件在您的设备上生成并立即保存。无需排队等待，无需邮件链接。',
      },
    ],
    why: [
      {
        title: '设计与安全兼备',
        text: '文件在您的设备上处理 — 没有上传服务器。即使处理机密文档也很安全。',
      },
      {
        title: '永久免费',
        text: '全部 {count} 款工具，无限使用，完整质量输出。没有隐藏功能的付费档。',
      },
      {
        title: '无需注册',
        text: '无账号、无邮箱、无需安装。打开工具即可开始工作。',
      },
      {
        title: '速度快',
        text: '无需等待上传。文件拖入即开始处理，速度取决于您的设备。',
      },
      {
        title: '随处可用',
        text: '所有现代浏览器均可运行 — 桌面、平板或手机。页面加载后，即使网络不稳定也不会中断工作。',
      },
    ],
    faqs: [
      {
        q: 'PDF Editor Asia 真的免费吗？',
        a: '是的 — 每款工具都免费：无页数限制、输出无水印、无需注册。网站依靠非侵入式广告维持运营。',
      },
      {
        q: '我的文件会被上传到服务器吗？',
        a: '永远不会。与大多数在线 PDF 工具不同，这里的一切都在您的浏览器中本地运行。您的文档在您自己的设备上处理，绝不会被传输、存储或被他人查看。',
      },
      {
        q: '需要注册账号吗？',
        a: '无需账号、无需邮箱、无需安装。打开工具、拖入文件、下载结果。',
      },
      {
        q: 'PDF Editor Asia 能做什么？',
        a: '合并、拆分和整理页面，压缩文件大小，PDF 与 Word、Excel、图片互相转换，添加或移除密码，使用后量子加密技术加密文件，签署文档，编辑文字和图片，添加水印，插入页码，用 OCR 让扫描版 PDF 可搜索，用 AI 朗读将 PDF 和文本转为语音，以及将语音录音转为 PDF 转录 — 共 {count} 款工具。',
      },
      {
        q: '处理机密文档安全吗？',
        a: '安全。由于处理完全在您的设备上进行，合同、医疗记录和财务文件永远不会离开您的电脑。就像在桌面上打开文件一样私密。',
      },
      {
        q: '手机上能用吗？',
        a: '可以。工具可在 Android、iPhone、iPad 和桌面电脑的任何现代浏览器中使用。',
      },
    ],
  },
  homeDropzone: {
    aria: '拖放 PDF 文件或点击浏览',
    title: '将 PDF 拖到此处或点击浏览',
    meta: '每个文件最大 100 MB · 在您的设备上处理',
    notPdf: '请选择 PDF 文件。图片请使用 JPG 转 PDF 工具。',
    chooseTool: '选择工具',
    close: '关闭',
    chooseWhat: '选择您想做的事情',
  },
  dropzone: {
    aria: '拖放文件或点击浏览',
    titleSingle: '将文件拖到此处或点击浏览',
    titleMultiple: '将文件拖到此处或点击浏览',
    meta: '{exts} · 每个文件最大 {size}',
    metaMultiple: '{exts} · 每个文件最大 {size} · 可一次选择多个',
  },
  errors: {
    selectAtLeast: '请先选择至少 {count} 个文件',
    tooManyFiles: '此处最多可处理 {count} 个文件',
    pdfEncrypted: '此 PDF 已设置密码保护。请先移除密码 — 只需一秒钟。',
    wrongPassword: '密码错误',
    generic: '处理文件时出现问题。',
  },
  consent: {
    dialogLabel: 'Cookie 同意',
    title: '关于本站的 Cookie',
    body: '您的文件永远不会离开您的设备。我们使用 Cookie 进行匿名使用分析（Google Analytics）和广告投放（Google AdSense）；您可以全部接受、全部拒绝或单独选择。',
    privacyPolicy: '隐私政策',
    acceptAll: '全部接受',
    rejectNonEssential: '拒绝非必要项',
    manage: '管理',
    saveChoices: '保存选择',
    manageIntro: '您的文档始终在您的设备上处理 — Cookie 仅用于广告和匿名使用分析。请选择您的允许范围：',
    essential: '必要',
    essentialDesc: '始终开启 — 保障工具正常工作',
    required: '必需',
    analytics: '使用分析',
    analyticsDesc: '帮助我们改进工具的匿名 Google Analytics 统计',
    personalizedAds: '个性化广告',
    personalizedAdsDesc: '允许 Google 展示更相关的广告',
  },
  privacyNote: '100% 私密：本工具完全在您的浏览器中运行。您的文件绝不会上传到任何服务器。',
  language: {
    label: '语言',
  },
};
