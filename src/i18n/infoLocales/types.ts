import type { NonEnLocale } from '../tools';

export type InfoPageSlug = 'about' | 'contact' | 'privacy' | 'terms';

export interface AboutLocaleContent {
  metaTitle: string;
  metaDescription: string;
  h1: string;
  introCloud: string;
  introLocalBefore: string;
  introLocalBold1: string;
  introLocalMid: string;
  introLocalBold2: string;
  introLocalAfter: string;
  toolsHeading: string; // may include {count}
  toolsIntro: string;
  categories: Array<{
    label: string;
    /** Plain text + link tokens: {merge-pdf}, {split-pdf}, etc. resolved via localized tool names */
    items: string[];
  }>;
  openSourceHeading: string;
  openSourceIntro: string;
  openSourceItems: Array<{
    pkg: string;
    desc: string;
  }>;
  editorialHeading: string;
  editorialBefore: string;
  editorialGuidesLink: string;
  editorialMid: string;
  editorialChangelogLink: string;
  editorialAfter: string;
  freeHeading: string;
  freeBodyBefore: string;
  freePrivacyLink: string;
  freeBodyMid: string;
  freeContactLink: string;
  freeBodyAfter: string;
  ctaTools: string; // may include {count}
  ctaGuides: string;
}

export interface ContactLocaleContent {
  metaTitle: string;
  metaDescription: string;
  h1: string;
  intro: string;
  mailSubject: string;
  responseTime: string;
  detailsHeading: string;
  bugTitle: string;
  bugBody: string;
  privacySecTitle: string;
  privacySecBody: string;
  faqHeading: string;
  faqItems: Array<{
    q: string;
    /** May contain {guides} link token on first item */
    a: string;
    guidesLinkText?: string;
    afterLink?: string;
  }>;
  footerBefore: string;
  footerAboutLink: string;
  footerMid: string;
  footerChangelogLink: string;
}

export interface PrivacyLocaleContent {
  metaTitle: string;
  metaDescription: string;
  h1: string;
  updatedLabel: string;
  updatedDate: string;
  shortVersion: string;
  s1Heading: string;
  s1BodyBefore: string;
  s1BodyAfter: string;
  s2Heading: string;
  s2Intro: string;
  s2Bullets: string[];
  s3Heading: string;
  s3Body: string;
  s4Heading: string;
  s4Intro: string;
  s4Bullets: Array<{
    before: string;
    linkText?: string;
    linkHref?: string;
    mid?: string;
    link2Text?: string;
    link2Href?: string;
    after: string;
  }>;
  s4Analytics: {
    before: string;
    linkText: string;
    after: string;
  };
  s5Heading: string;
  s5Paragraphs: string[];
  s6Heading: string;
  s6IntroBefore: string;
  s6IntroQuote: string;
  s6IntroAfter: string;
  s6Bullets: Array<{
    beforeCode?: string;
    code?: string;
    mid?: string;
    bold?: string;
    after: string;
  }>;
  s6Outro: {
    before: string;
    code: string;
    mid: string;
    linkText: string;
    after?: string;
  };
  s7Heading: string;
  s7BodyBefore: string;
  s7BodyAfter: string;
  s8Heading: string;
  s8Body: string;
  s9Heading: string;
  s9Body: string;
}

export interface TermsLocaleContent {
  metaTitle: string;
  metaDescription: string;
  h1: string;
  updatedLabel: string;
  updatedDate: string;
  s1Heading: string;
  s1Body: string;
  s2Heading: string;
  s2Body: string;
  s3Heading: string;
  s3Body: string;
  s4Heading: string;
  s4Body: string;
  s5Heading: string;
  s5Body: string;
  s6Heading: string;
  s6Body: string;
  s7Heading: string;
  s7Body: string;
  s8Heading: string;
  s8BeforeLink: string;
  s8LinkText: string;
  s8AfterLink: string;
  s9Heading: string;
  s9BeforeEmail: string;
}

export interface LocaleInfoBundle {
  about: AboutLocaleContent;
  contact: ContactLocaleContent;
  privacy: PrivacyLocaleContent;
  terms: TermsLocaleContent;
}

export type LocalizedInfoMap = Record<NonEnLocale, LocaleInfoBundle>;
