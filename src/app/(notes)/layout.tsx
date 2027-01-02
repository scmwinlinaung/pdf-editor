// Notes section layout — deliberately separate from the (tools) route group:
// the notes app is a standalone feature, not a PDF tool. Site chrome
// (Header/Footer) comes from the root layout.

import type { ReactNode } from 'react';

export default function NotesLayout({ children }: { children: ReactNode }) {
  return <main id="main-content" className="min-h-[calc(100vh-4rem)] bg-white">{children}</main>;
}
