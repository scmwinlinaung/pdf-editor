import Link from 'next/link';
import { BookOpen, Bug, Mail, ShieldCheck } from 'lucide-react';
import { SITE } from '@/lib/site';
import { TOOLS } from '@/lib/tools';
import { ButtonLink } from '@/components/ui';
import { JsonLd } from '@/components/seo/JsonLd';
import { getLocale, localePath } from '@/i18n';
import { getLocalizedTool, type NonEnLocale } from '@/i18n/tools';
import type { InfoPageSlug, LocaleInfoBundle } from '@/i18n/infoLocales';

function fillTemplate(str: string, count: number): string {
  return str
    .replaceAll('{site}', SITE.name)
    .replaceAll('{domain}', SITE.domain)
    .replaceAll('{count}', String(count));
}

function sentenceStop(locale: NonEnLocale): string {
  if (locale === 'my') return '။';
  if (locale === 'zh' || locale === 'ja') return '。';
  if (locale === 'hi') return '।';
  return '.';
}

const TOKEN_RE = /(\{[a-z0-9-]+\})/g;

function renderTokenizedText(text: string, locale: NonEnLocale) {
  const t = getLocale(locale);
  const parts = text.split(TOKEN_RE);
  return parts.map((part, idx) => {
    if (part === '{notes}') {
      return (
        <Link key={idx} href={localePath('/notes/', locale)}>
          {t.common.notes}
        </Link>
      );
    }
    const match = /^\{([a-z0-9-]+)\}$/.exec(part);
    if (match) {
      const slug = match[1];
      const localized = getLocalizedTool(slug, locale);
      if (localized) {
        return (
          <Link key={idx} href={localePath(`/${slug}/`, locale)}>
            {localized.name}
          </Link>
        );
      }
    }
    return <span key={idx}>{fillTemplate(part, TOOLS.length)}</span>;
  });
}

export function getLocalizedInfoMetadata(slug: InfoPageSlug, locale: NonEnLocale, bundle: LocaleInfoBundle) {
  const page = bundle[slug];
  const canonical = `${SITE.url}${localePath(`/${slug}/`, locale)}`;
  const languages: Record<string, string> = {
    en: `${SITE.url}/${slug}/`,
  };
  const locales: NonEnLocale[] = ['my', 'es', 'de', 'ru', 'hi', 'zh', 'ja'];
  for (const loc of locales) {
    languages[loc] = `${SITE.url}/${loc}/${slug}/`;
  }
  languages['x-default'] = `${SITE.url}/${slug}/`;

  return {
    title: page.metaTitle,
    description: fillTemplate(page.metaDescription, TOOLS.length),
    alternates: {
      canonical,
      languages,
    },
  };
}

export function LocalizedInfoPage({
  slug,
  locale,
  bundle,
}: {
  slug: InfoPageSlug;
  locale: NonEnLocale;
  bundle: LocaleInfoBundle;
}) {
  const t = getLocale(locale);

  if (slug === 'about') {
    const p = bundle.about;
    const aboutLd = {
      '@context': 'https://schema.org',
      '@type': 'AboutPage',
      name: fillTemplate(p.h1, TOOLS.length),
      url: `${SITE.url}${localePath('/about/', locale)}`,
      description: p.metaDescription,
    };

    return (
      <main id="main-content" className="mx-auto max-w-3xl px-4 py-12">
        <JsonLd data={aboutLd} />
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
          {fillTemplate(p.h1, TOOLS.length)}
        </h1>

        <div className="mt-8 space-y-6 text-sm leading-7 text-slate-600 [&_h2]:mt-9 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-slate-900 [&_a]:text-brand-600 [&_a:hover]:underline">
          <p className="text-base font-medium text-slate-800">{t.footer.tagline}</p>

          <p>{fillTemplate(p.introCloud, TOOLS.length)}</p>
          <p>
            {fillTemplate(p.introLocalBefore, TOOLS.length)}
            <strong>{p.introLocalBold1}</strong>
            {fillTemplate(p.introLocalMid, TOOLS.length)}
            <strong>{p.introLocalBold2}</strong>
            {fillTemplate(p.introLocalAfter, TOOLS.length)}
          </p>

          <h2>{fillTemplate(p.toolsHeading, TOOLS.length)}</h2>
          <p>{fillTemplate(p.toolsIntro, TOOLS.length)}</p>
          <ul className="list-disc space-y-2 pl-5">
            {p.categories.map((cat, i) => (
              <li key={i}>
                <strong>{cat.label}</strong>{' '}
                {cat.items.map((item, j) => (
                  <span key={j}>{renderTokenizedText(item, locale)}</span>
                ))}
              </li>
            ))}
          </ul>

          <h2>{p.openSourceHeading}</h2>
          <p>{fillTemplate(p.openSourceIntro, TOOLS.length)}</p>
          <ul className="list-disc space-y-2 pl-5">
            {p.openSourceItems.map((item, i) => (
              <li key={i}>
                <strong>{item.pkg}</strong> — {fillTemplate(item.desc, TOOLS.length)}
              </li>
            ))}
          </ul>

          <h2>{p.editorialHeading}</h2>
          <p>
            {p.editorialBefore}
            <Link href="/guides/">{p.editorialGuidesLink}</Link>
            {p.editorialMid}
            <Link href="/changelog/">{p.editorialChangelogLink}</Link>
            {p.editorialAfter}
          </p>

          <h2>{p.freeHeading}</h2>
          <p>
            {fillTemplate(p.freeBodyBefore, TOOLS.length)}
            <Link href={localePath('/privacy/', locale)}>{p.freePrivacyLink}</Link>
            {p.freeBodyMid}
            <Link href={localePath('/contact/', locale)}>{p.freeContactLink}</Link>
            {p.freeBodyAfter}
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <ButtonLink href={localePath('/', locale)}>
              {fillTemplate(p.ctaTools, TOOLS.length)}
            </ButtonLink>
            <ButtonLink href="/guides/" variant="secondary">
              {p.ctaGuides}
            </ButtonLink>
          </div>
        </div>
      </main>
    );
  }

  if (slug === 'contact') {
    const p = bundle.contact;
    return (
      <main id="main-content" className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">{p.h1}</h1>

        <div className="mt-6 space-y-6 text-sm leading-7 text-slate-600 [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-slate-900 [&_a]:text-brand-600 [&_a:hover]:underline">
          <p>{fillTemplate(p.intro, TOOLS.length)}</p>

          <a
            href={`mailto:${SITE.email}?subject=${encodeURIComponent(fillTemplate(p.mailSubject, TOOLS.length))}`}
            className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-colors hover:border-brand-300"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <Mail className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-sm font-bold text-slate-900">{SITE.email}</span>
              <span className="text-xs text-slate-500">{p.responseTime}</span>
            </span>
          </a>

          <h2>{p.detailsHeading}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Bug className="h-4 w-4 text-brand-600" aria-hidden="true" />
                {p.bugTitle}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{p.bugBody}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                {p.privacySecTitle}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{p.privacySecBody}</p>
            </div>
          </div>

          <h2>{p.faqHeading}</h2>
          <ul className="list-disc space-y-2 pl-5">
            {p.faqItems.map((item, i) => (
              <li key={i}>
                <strong>{item.q}</strong> {item.a}
                {item.guidesLinkText && (
                  <Link href="/guides/">{item.guidesLinkText}</Link>
                )}
                {item.afterLink}
              </li>
            ))}
          </ul>

          <p className="flex items-center gap-2 text-xs text-slate-500">
            <BookOpen className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <span>
              {p.footerBefore}
              <Link href={localePath('/about/', locale)}>{p.footerAboutLink}</Link>
              {p.footerMid}
              <Link href="/changelog/">{p.footerChangelogLink}</Link>
            </span>
          </p>
        </div>
      </main>
    );
  }

  if (slug === 'privacy') {
    const p = bundle.privacy;
    const stop = sentenceStop(locale);
    return (
      <main id="main-content" className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="text-3xl font-extrabold text-slate-900">{p.h1}</h1>
        <p className="mt-2 text-sm text-slate-400">
          {p.updatedLabel} {p.updatedDate}
        </p>

        <div className="prose-sm mt-8 space-y-6 text-sm leading-relaxed text-slate-600 [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-slate-900 [&_a]:text-brand-600">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
            {p.shortVersion}
          </div>

          <h2>{p.s1Heading}</h2>
          <p>
            {fillTemplate(p.s1BodyBefore, TOOLS.length)}
            <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
            {p.s1BodyAfter}
          </p>

          <h2>{p.s2Heading}</h2>
          <p>{p.s2Intro}</p>
          <ul className="list-disc space-y-1 pl-5">
            {p.s2Bullets.map((b, i) => (
              <li key={i}>{b}</li>
            ))}
          </ul>

          <h2>{p.s3Heading}</h2>
          <p>{p.s3Body}</p>

          <h2>{p.s4Heading}</h2>
          <p>{p.s4Intro}</p>
          <ul className="list-disc space-y-1 pl-5">
            {p.s4Bullets.map((b, i) => (
              <li key={i}>
                {b.before}
                {b.linkText && b.linkHref && (
                  <a href={b.linkHref} rel="noopener noreferrer" target="_blank">
                    {b.linkText}
                  </a>
                )}
                {b.mid}
                {b.link2Text && b.link2Href && (
                  <a href={b.link2Href} rel="noopener noreferrer" target="_blank">
                    {b.link2Text}
                  </a>
                )}
                {b.after}
              </li>
            ))}
          </ul>
          <p>
            {p.s4Analytics.before}
            <a
              href="https://tools.google.com/dlpage/gaoptout"
              rel="noopener noreferrer"
              target="_blank"
            >
              {p.s4Analytics.linkText}
            </a>
            {p.s4Analytics.after}
          </p>

          <h2>{p.s5Heading}</h2>
          {p.s5Paragraphs.map((para, i) => (
            <p key={i}>{para}</p>
          ))}

          <h2>{p.s6Heading}</h2>
          <p>
            {p.s6IntroBefore}
            <strong>{p.s6IntroQuote}</strong>
            {p.s6IntroAfter}
          </p>
          <ul className="list-disc space-y-1 pl-5">
            {p.s6Bullets.map((b, i) => (
              <li key={i}>
                {b.beforeCode?.trimEnd()}
                {b.code ? (
                  <>
                    {' '}
                    <code>{b.code}</code>
                  </>
                ) : null}
                {b.mid ? (
                  <>
                    {' '}
                    {b.mid.trimStart()}
                  </>
                ) : null}
                {b.bold ? (
                  <>
                    {' '}
                    <strong>{b.bold}</strong>
                  </>
                ) : null}
                {b.after}
              </li>
            ))}
          </ul>
          <p>
            {p.s6Outro.before}
            <code>{p.s6Outro.code}</code>
            {p.s6Outro.mid}
            <a
              href="https://policies.google.com/privacy"
              rel="noopener noreferrer"
              target="_blank"
            >
              {p.s6Outro.linkText}
            </a>
            {p.s6Outro.after ?? stop}
          </p>

          <h2>{p.s7Heading}</h2>
          <p>
            {p.s7BodyBefore}
            <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
            {p.s7BodyAfter}
          </p>

          <h2>{p.s8Heading}</h2>
          <p>{p.s8Body}</p>

          <h2>{p.s9Heading}</h2>
          <p>{p.s9Body}</p>
        </div>
      </main>
    );
  }

  const p = bundle.terms;
  const stop = sentenceStop(locale);
  return (
    <main id="main-content" className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-extrabold text-slate-900">{p.h1}</h1>
      <p className="mt-2 text-sm text-slate-400">
        {p.updatedLabel} {p.updatedDate}
      </p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-slate-600 [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-slate-900 [&_a]:text-brand-600">
        <h2>{p.s1Heading}</h2>
        <p>{fillTemplate(p.s1Body, TOOLS.length)}</p>

        <h2>{p.s2Heading}</h2>
        <p>{fillTemplate(p.s2Body, TOOLS.length)}</p>

        <h2>{p.s3Heading}</h2>
        <p>{p.s3Body}</p>

        <h2>{p.s4Heading}</h2>
        <p>{p.s4Body}</p>

        <h2>{p.s5Heading}</h2>
        <p>{fillTemplate(p.s5Body, TOOLS.length)}</p>

        <h2>{p.s6Heading}</h2>
        <p>{p.s6Body}</p>

        <h2>{p.s7Heading}</h2>
        <p>{p.s7Body}</p>

        <h2>{p.s8Heading}</h2>
        <p>
          {p.s8BeforeLink}
          <Link href="/guides/">{p.s8LinkText}</Link>
          {p.s8AfterLink}
        </p>

        <h2>{p.s9Heading}</h2>
        <p>
          {p.s9BeforeEmail}
          <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
          {stop}
        </p>
      </div>
    </main>
  );
}
