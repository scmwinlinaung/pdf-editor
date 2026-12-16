// Voice-command grammar for the PDF editor assistant (English v1).
// Pure and Node-testable (scripts/smoke.mjs §32) — no browser globals.
//
// Out of scope v1: rotate/delete pages (the editor can't — that's
// /organize-pdf/), draw/signature placement (visual tasks), continuous
// listening (push-to-talk keeps the privacy indicator unambiguous).

export interface VoiceCommandMatch {
  id: string;
  args: Record<string, string | number>;
  /** normalized transcript the command matched */
  transcript: string;
}

interface CommandDef {
  id: string;
  /** cheat-sheet label */
  label: string;
  /** example phrase shown in the cheat-sheet */
  hint: string;
  /** anchored on the normalized transcript; first match wins (array order = priority) */
  patterns: RegExp[];
  parse?: (m: RegExpMatchArray) => Record<string, string | number> | null;
}

const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20,
};

/** lowercase, collapse whitespace, strip trailing punctuation + filler openers */
export function normalizeTranscript(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:please|hey|ok|okay)\s+/, '')
    .trim();
}

/**
 * Clean a captured delete/edit target: strip leading articles, filler container
 * nouns ("text", "field", "box", "label"), connector verbs ("saying", "that
 * says"), and a trailing "please". Iterates so "the text saying invoice" →
 * "invoice". Only strips a filler noun when something remains afterwards
 * ("delete text" stays rejected downstream).
 */
export function stripContentFillers(s: string): string {
  let out = s.trim();
  for (;;) {
    const next = out
      .replace(/^(?:the|a|an)\s+/, '')
      .replace(/^(?:text|field|box|label|word|words)\s+(?:(?:saying|that says|with|named|called)\s+)?/, '')
      .replace(/^(?:saying|that says|with|named|called)\s+/, '')
      .replace(/\s+please$/, '');
    if (next === out) break;
    out = next;
  }
  return out.trim();
}

const FILLER_ONLY = /^(?:the|a|an|text|field|box|label|word|words|it|this|that|selection|selected|saying|everything|all|them)$/;
const PAGES_PREFIX = /^pages?\b/; // pages belong to /organize-pdf/, not this editor

/** Shared guard for delete/edit content captures: null → fall through to the next command. */
function parseDeleteTarget(captured: string): { content: string } | null {
  const content = stripContentFillers(captured);
  if (!content) return null;
  if (FILLER_ONLY.test(content)) return null;
  if (PAGES_PREFIX.test(content)) return null;
  return { content };
}

// priority order matters: add-text-saying must precede add-text
const COMMANDS: CommandDef[] = [
  {
    id: 'go-to-page',
    label: 'Go to page',
    hint: '"go to page 3"',
    patterns: [/^(?:go to|jump to|open) page (\d{1,3}|[a-z]+)$/],
    parse: (m) => {
      const n = /^\d+$/.test(m[1]) ? Number(m[1]) : NUMBER_WORDS[m[1]];
      return n ? { page: n } : null;
    },
  },
  { id: 'next-page', label: 'Next page', hint: '"next page"', patterns: [/^(?:next|following) page$/, /^go (?:to )?next page$/] },
  { id: 'prev-page', label: 'Previous page', hint: '"previous page"', patterns: [/^(?:previous|last) page$/, /^go back(?: a page)?$/] },
  { id: 'zoom-in', label: 'Zoom in', hint: '"zoom in"', patterns: [/^zoom in$/] },
  { id: 'zoom-out', label: 'Zoom out', hint: '"zoom out"', patterns: [/^zoom out$/] },
  {
    id: 'zoom-reset',
    label: 'Reset zoom',
    hint: '"reset zoom"',
    patterns: [/^(?:reset|fit) zoom$/, /^zoom (?:to )?(?:fit|normal|hundred(?: percent)?|one hundred(?: percent)?)$/],
  },
  { id: 'undo', label: 'Undo', hint: '"undo"', patterns: [/^undo(?: that| it)?$/] },
  { id: 'redo', label: 'Redo', hint: '"redo"', patterns: [/^redo(?: that| it)?$/, /^again$/] },
  {
    id: 'add-text-saying',
    label: 'Add text (with content)',
    hint: '"add text Invoice total"',
    patterns: [/^add text (?:that says |saying |with )?(.+)$/],
    parse: (m) => ({ text: m[1].trim() }),
  },
  { id: 'add-text', label: 'Add text box', hint: '"add text"', patterns: [/^add text$/] },
  {
    id: 'search-for',
    label: 'Search',
    hint: '"search for invoice"',
    patterns: [/^search (?:the document for |for )?(.+)$/],
    parse: (m) => ({ query: m[1].trim() }),
  },
  { id: 'close-search', label: 'Close search', hint: '"close search"', patterns: [/^(?:close|hide|exit) search$/] },
  {
    id: 'delete-selected',
    label: 'Delete selection',
    hint: '"delete this" or just "delete"',
    patterns: [/^(?:delete|remove) (?:this|the|it|selection|selected|the selection)$/, /^(?:delete|remove)$/],
  },
  {
    id: 'delete-all-matches',
    label: 'Delete all found matches',
    hint: '"delete them all"',
    patterns: [/^(?:delete|remove|erase) (?:them(?: all)?|all(?: of them)?|everything|all matches|the matches)$/],
  },
  {
    id: 'delete-content',
    label: 'Delete text by name',
    hint: '"delete Invoice Number"',
    patterns: [/^(?:delete|remove|erase) (.+)$/],
    parse: (m) => parseDeleteTarget(m[1]),
  },
  {
    id: 'edit-content-to',
    label: 'Replace text by name',
    hint: '"change Invoice Number to Shipping Address"',
    patterns: [/^(?:change|replace|set) (.+?) (?:to|into) (.+)$/],
    parse: (m) => {
      const target = parseDeleteTarget(m[1]);
      if (!target) return null;
      const replacement = stripContentFillers(m[2]);
      if (!replacement || FILLER_ONLY.test(replacement) || PAGES_PREFIX.test(replacement)) return null;
      return { content: target.content, replacement };
    },
  },
  {
    id: 'edit-content',
    label: 'Edit a text field by name',
    hint: '"edit Invoice Number"',
    patterns: [/^(?:edit|modify|fix|change|replace) (.+)$/],
    parse: (m) => parseDeleteTarget(m[1]),
  },
  { id: 'download', label: 'Download', hint: '"download"', patterns: [/^(?:download|save|finish|done)$/] },
  { id: 'help', label: 'Help', hint: '"help"', patterns: [/^help$/, /^what can (?:you|i) do$/, /^(?:show|list) commands$/] },
];

/** All commands, for the cheat-sheet UI. */
export const VOICE_COMMANDS: Array<{ id: string; label: string; hint: string }> = COMMANDS.map(
  ({ id, label, hint }) => ({ id, label, hint }),
);

/**
 * Match a transcript against the command grammar. Returns null for unknown
 * commands. Registry order is priority — more specific patterns first.
 */
export function parseVoiceCommand(rawTranscript: string): VoiceCommandMatch | null {
  const transcript = normalizeTranscript(rawTranscript);
  if (!transcript) return null;
  for (const def of COMMANDS) {
    for (const pattern of def.patterns) {
      const m = transcript.match(pattern);
      if (!m) continue;
      const args = def.parse ? def.parse(m) : {};
      if (args === null) continue; // e.g. "go to page banana"
      return { id: def.id, args, transcript };
    }
  }
  return null;
}

/**
 * Pure feedback resolver for the voice panel: what should the assistant say
 * after a burst? `actionMessage` comes from the editor dispatch (null = the
 * action could not run).
 */
export function resolveFeedback(
  transcript: string,
  match: VoiceCommandMatch | null,
  actionMessage: string | null,
): string {
  if (!match) {
    // an unrecognized utterance can still have been acted on — dictation into
    // the field being edited (the editor dispatch decides); only truly
    // unhandled speech gets the unknown-command message
    if (actionMessage) return `→ ${actionMessage}`;
    return `Heard "${transcript.trim()}" — that's not a command I know. Say "help" for the list.`;
  }
  if (actionMessage === null) return `"${transcript.trim()}" — couldn't do that right now.`;
  return `→ ${actionMessage}`;
}
