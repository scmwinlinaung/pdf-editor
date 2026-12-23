// Ported from the repo smoke suite (section 29b) — the core barrel must stay
// DOM-free: it is the React Native / Node entry, so browser globals are a
// build break, not a style nit.

import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('DOM-free core (React Native constraint)', () => {
  it('no browser globals in src/core', () => {
    const dir = join(import.meta.dirname, '..', '..', 'src', 'core');
    const banned = /\b(document|window|HTMLCanvasElement|CanvasRenderingContext2D|PointerEvent|indexedDB|navigator|localStorage|MediaRecorder)\b/;
    const offenders: string[] = [];
    for (const f of readdirSync(dir).filter((f) => f.endsWith('.ts'))) {
      const src = readFileSync(join(dir, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      if (banned.test(src)) offenders.push(`${f}: ${(src.match(banned) ?? []).join(', ')}`);
    }
    expect(offenders, offenders.join(' | ')).toEqual([]);
  });
});
