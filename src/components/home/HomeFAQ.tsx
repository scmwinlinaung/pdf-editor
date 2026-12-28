'use client';

import { FAQSection } from '@/components/faq/FAQSection';
import type { Faq } from '@/lib/tools';
import { useLocale } from '@/i18n/LocaleProvider';

interface HomeFAQProps {
  /** Pre-translated FAQ list (the homepage passes the active locale's);
   * defaults to the English dictionary entries. */
  faqs?: Faq[];
  title?: string;
}

export function HomeFAQ({ faqs, title }: HomeFAQProps) {
  const { t } = useLocale();
  return <FAQSection faqs={faqs ?? [...t.home.faqs]} title={title ?? t.home.faqTitle} />;
}
