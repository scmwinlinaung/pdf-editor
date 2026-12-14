'use client';

import { Mic, Square, X as XIcon } from 'lucide-react';
import { VOICE_COMMANDS } from '@/lib/voice/commands';
import type { VoiceAssistant } from './useVoiceAssistant';
import { Button } from '@/components/ui';

/** Push-to-talk voice assistant UI — appears below the toolbar while
 * recording, processing, after feedback, or when the cheat-sheet is open. */
export function VoicePanel({ voice }: { voice: VoiceAssistant }) {
  const { state, modelFrac, elapsed, feedback, helpOpen, setHelpOpen, toggle, dismissFeedback } = voice;
  const active = state !== 'idle';
  if (!active && !feedback && !helpOpen) return null;

  const clock = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')}`;

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
      <Mic className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
      {state === 'recording' && (
        <>
          <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-500" />
          </span>
          <span className="text-sm font-medium text-slate-700">Recording… {clock}</span>
          <Button size="md" variant="ghost" onClick={toggle} title="Stop and run the command">
            <Square className="h-4 w-4" aria-hidden="true" />
            Stop
          </Button>
        </>
      )}
      {state === 'requesting-mic' && <span className="text-sm text-slate-500">Requesting microphone…</span>}
      {state === 'loading-model' && (
        <span className="text-sm text-slate-500" role="status">
          Preparing voice model… {Math.round(modelFrac * 100)}%
          <span className="ml-2 text-xs text-slate-400">
            First use downloads it once (~40 MB) from this site — it stays on your device and works offline afterwards.
          </span>
        </span>
      )}
      {state === 'transcribing' && <span className="text-sm text-slate-500" role="status">Understanding…</span>}
      {feedback && state === 'idle' && (
        <>
          <span
            className={`text-sm font-medium ${feedback.kind === 'ok' ? 'text-slate-700' : 'text-amber-700'}`}
            role="status"
          >
            {feedback.message}
          </span>
          <Button size="md" variant="ghost" onClick={dismissFeedback} aria-label="Dismiss" title="Dismiss">
            <XIcon className="h-4 w-4" aria-hidden="true" />
          </Button>
        </>
      )}
      {state !== 'recording' && state !== 'requesting-mic' && (
        <Button size="md" variant="ghost" onClick={() => setHelpOpen(!helpOpen)}>
          {helpOpen ? 'Hide commands' : 'Show commands'}
        </Button>
      )}
      {helpOpen && (
        <ul className="mt-1 grid w-full gap-x-4 gap-y-1 sm:grid-cols-2">
          {VOICE_COMMANDS.map((c) => (
            <li key={c.id} className="text-xs text-slate-500">
              <span className="font-semibold text-slate-600">{c.label}</span> — say {c.hint}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
