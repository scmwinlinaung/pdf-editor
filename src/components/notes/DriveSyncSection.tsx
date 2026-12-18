// Marketing section for /notes — explains the Google Drive backup in plain
// language. Static content (no interactivity), rendered below the library so
// it ships in the exported HTML and only shows in the library view, never
// while the editor is open. Claims must stay in sync with the privacy policy
// (section 6) and the actual sync behavior in lib/notes/sync.

import { CloudUpload, Copy, MonitorSmartphone, RefreshCw, Server, ShieldCheck, Unplug, UserRoundCheck } from 'lucide-react';

const STEPS = [
  {
    icon: UserRoundCheck,
    title: '1. Connect once',
    text: 'Tap Drive → Connect Google Drive and sign in. Connecting immediately backs up all your notes to a “pdfeditor-notes” folder in your own Drive.',
  },
  {
    icon: CloudUpload,
    title: '2. Backups just happen',
    text: 'While connected, every note you edit is backed up automatically — about a minute after you put the pen down. No buttons, nothing to remember.',
  },
  {
    icon: MonitorSmartphone,
    title: '3. Pick up on any device',
    text: 'Open the notes app on another device and connect the same Google account — your notes restore straight from Drive. Notes follow you, not the device.',
  },
];

const TRUST = [
  {
    icon: Server,
    title: 'Saved to your Drive, not our servers',
    text: 'This site has no backend — backups travel directly from your browser to Google. We never touch, see, or store a single note.',
  },
  {
    icon: ShieldCheck,
    title: 'Minimal permissions',
    text: 'The app requests only drive.file — the narrowest Drive scope Google offers. It can only see files it created; the rest of your Drive stays invisible.',
  },
  {
    icon: RefreshCw,
    title: 'Zero-click reconnect',
    text: 'Close the tab, come back tomorrow — backups resume silently in the background. No popup, no signing in again.',
  },
  {
    icon: Copy,
    title: 'Conflicts keep both versions',
    text: 'Edited a note on two devices before syncing? Both copies survive as separate notes — nothing is ever overwritten silently.',
  },
  {
    icon: Unplug,
    title: 'Your data, your call',
    text: 'Disconnect revokes the app’s access on Google’s side immediately, and until you connect, notes never leave the device at all.',
  },
];

export function DriveSyncSection() {
  return (
    <section className="mt-16" aria-labelledby="drive-sync-heading">
      <h2 id="drive-sync-heading" className="text-center text-2xl font-bold text-slate-900">
        Google Drive sync — how it works
      </h2>
      <p className="mx-auto mt-2 max-w-xl text-center text-sm text-slate-500">
        Notes live privately on this device. Connect Google Drive once and they also back up
        automatically — so a lost or broken device never means lost notes.
      </p>

      <div className="mt-8 grid gap-6 md:grid-cols-3">
        {STEPS.map((s) => (
          <div key={s.title} className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
              <s.icon className="h-6 w-6" aria-hidden="true" />
            </span>
            <h3 className="mt-4 text-base font-bold text-slate-900">{s.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">{s.text}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {TRUST.map((w) => (
          <div key={w.title} className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <w.icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900">{w.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-slate-500">{w.text}</p>
            </div>
          </div>
        ))}
      </div>

      <p className="mx-auto mt-6 max-w-xl text-center text-xs text-slate-400">
        No Google account? Everything else — writing, PDF annotation, audio, export — works fully
        offline with notes stored only on your device.
      </p>
    </section>
  );
}
