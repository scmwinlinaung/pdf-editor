// Ported from the repo smoke suite (section 36) — notebook/page factories,
// migration guards, commit pipeline (incl. live-wf passthrough), debounced
// page saver.

import { describe, expect, it } from 'vitest';
import * as model from '../../src/core/model';
import * as commit from '../../src/core/commit';
import * as store from '../../src/core/store';

describe('notebook + page factories', () => {
  it('createNotebook trims + defaults', () => {
    const nb = model.createNotebook('  My note  ');
    expect(nb.name).toBe('My note');
    expect(nb.v).toBe(1);
    expect(nb.pageCount).toBe(0);
    expect(nb.audioIds.length).toBe(0);
    expect(nb.paper).toBe('a4');
  });

  it('paper aspects', () => {
    expect(Math.abs(model.PAPER_ASPECTS.a4 - 1.4142)).toBeLessThan(1e-4);
    expect(model.PAPER_ASPECTS.square).toBe(1);
  });

  it('createPage shape', () => {
    const nb = model.createNotebook('x');
    const page = model.createPage(nb.id, 0, model.PAPER_ASPECTS.a4);
    expect(page.rev).toBe(1);
    expect(page.strokes.length).toBe(0);
    expect(page.notebookId).toBe(nb.id);
    expect(page.order).toBe(0);
  });
});

describe('migration guards', () => {
  it('migrateNotebook rejects garbage', () => {
    expect(model.migrateNotebook(null)).toBeNull();
    expect(model.migrateNotebook({})).toBeNull();
    expect(model.migrateNotebook('x')).toBeNull();
  });

  it('migrateNotebook fills defaults, drops junk', () => {
    const fixed = model.migrateNotebook({ id: 'abc', name: '', paper: 'bogus', pageCount: -5, audioIds: ['ok', 42], extraJunk: true });
    expect(fixed).not.toBeNull();
    expect(fixed!.name).toBe('Untitled note');
    expect(fixed!.paper).toBe('a4');
    expect(fixed!.pageCount).toBe(0);
    expect(fixed!.audioIds.length).toBe(1);
    expect(fixed!.v).toBe(1);
    expect('extraJunk' in fixed!).toBe(false);
  });

  it('migrateNotebook preserves folderId (assignments must survive loads)', () => {
    const kept = model.migrateNotebook({ id: 'nb1', name: 'x', folderId: 'fold-1' });
    expect(kept!.folderId).toBe('fold-1');
    const root = model.migrateNotebook({ id: 'nb2', name: 'x' });
    expect(root!.folderId).toBeUndefined();
    const junk = model.migrateNotebook({ id: 'nb3', name: 'x', folderId: 7 });
    expect(junk!.folderId).toBeUndefined();
  });

  it('createFolder + migrateFolder round-trip with drive mirror fields', () => {
    const folder = model.createFolder('  Work  ');
    expect(folder.name).toBe('Work');
    expect(folder.v).toBe(model.FOLDER_SCHEMA_VERSION);
    const back = model.migrateFolder({ ...folder, driveFileId: 'd1', driveName: 'Work' });
    expect(back).toEqual({ ...folder, driveFileId: 'd1', driveName: 'Work' });
    expect(model.migrateFolder({ nope: true })).toBeNull();
  });

  it('migratePage rejects missing notebookId', () => {
    expect(model.migratePage({ id: 'p1', strokes: [] })).toBeNull();
  });

  it('migratePage filters bad strokes + defaults rev', () => {
    const pg = model.migratePage({
      id: 'p1',
      notebookId: 'abc',
      strokes: [
        { id: 's1', points: [{ x: 0.1, y: 0.1 }, { x: 'bad' }, { x: 0.5, y: 0.2, p: 0.7 }], kind: 'highlighter' },
        null,
        { points: [] },
      ],
      rev: 0,
    });
    expect(pg).not.toBeNull();
    expect(pg!.strokes.length).toBe(1);
    expect(pg!.strokes[0].points.length).toBe(2);
    expect(pg!.strokes[0].kind).toBe('highlighter');
    expect(pg!.rev).toBe(1);
  });
});

describe('commit pipeline: raw samples → NoteStroke', () => {
  const draft = {
    points: Array.from({ length: 120 }, (_, i) => ({ x: i / 119, y: 0.3 + (i % 7) * 0.001, p: 0.4 + (i / 119) * 0.4, t: i * 6 })),
    style: { kind: 'pen' as const, color: '#dc2626', widthFrac: 0.004 },
    t0Ms: 100,
    t1Ms: 800,
  };

  it('aligned points/widths, simplification happened', () => {
    const stroke = commit.buildStrokeFromDraft(draft, { cssW: 800, dpr: 2, aspect: 1.4142 }, 'fixed-id');
    expect(stroke.id).toBe('fixed-id');
    expect(stroke.points.length).toBe(stroke.widths!.length);
    expect(stroke.points.length).toBeLessThan(120);
    expect(stroke.points.length).toBeGreaterThanOrEqual(2);
  });

  it('carries style + audio times', () => {
    const stroke = commit.buildStrokeFromDraft(draft, { cssW: 800, dpr: 2, aspect: 1.4142 }, 'fixed-id');
    expect(stroke.kind).toBe('pen');
    expect(stroke.color).toBe('#dc2626');
    expect(stroke.widthFrac).toBe(0.004);
    expect(stroke.t0).toBe(100);
    expect(stroke.t1).toBe(800);
  });

  it('widths are sane fractions of page width', () => {
    const stroke = commit.buildStrokeFromDraft(draft, { cssW: 800, dpr: 2, aspect: 1.4142 }, 'fixed-id');
    expect(stroke.widths!.every((w) => w > 0 && w < 0.05)).toBe(true);
  });

  it('highlighter widths ≈ 4.5× base fraction', () => {
    const hi = commit.buildStrokeFromDraft(
      { ...draft, style: { ...draft.style, kind: 'highlighter' } },
      { cssW: 800, dpr: 2, aspect: 1.4142 },
    );
    expect(hi.widths!.every((w) => Math.abs(w - 0.004 * 4.5) < 0.0005)).toBe(true);
  });

  it('live wf widths kept (not re-derived)', () => {
    const liveCtx = { cssW: 800, dpr: 2, aspect: 1.4142 };
    const liveDraft = {
      points: Array.from({ length: 30 }, (_, i) => ({ x: i / 29, y: 0.5, p: 0.6, t: i * 5, wf: 0.005 + (i % 3) * 0.0005 })),
      style: { kind: 'pen' as const, color: '#111827', widthFrac: 0.004 },
      t0Ms: 0,
      t1Ms: 150,
    };
    const live = commit.buildStrokeFromDraft(liveDraft, liveCtx, 'live-id');
    const noWf = commit.buildStrokeFromDraft(
      { ...liveDraft, points: liveDraft.points.map(({ wf, ...p }) => p) },
      liveCtx,
      'fb-id',
    );
    expect(live.widths!.length).toBe(live.points.length);
    expect(noWf.widths!.length).toBe(live.widths!.length);
    expect(Math.abs(live.widths![1] - noWf.widths![1])).toBeGreaterThan(1e-7);
    expect(live.widths!.every((w) => w >= 0.005 - 1e-9 && w <= 0.006 + 1e-9)).toBe(true);
  });

  it('dot keeps wet width (wf, not pressure-derived)', () => {
    const liveCtx = { cssW: 800, dpr: 2, aspect: 1.4142 };
    const dotLive = commit.buildStrokeFromDraft(
      {
        points: [{ x: 0.5, y: 0.5, p: 0.1, t: 0, wf: 0.004 }],
        style: { kind: 'pen' as const, color: '#111827', widthFrac: 0.004 },
        t0Ms: 0,
        t1Ms: 10,
      },
      liveCtx,
      'dot-id',
    );
    expect(dotLive.widths!.length).toBe(1);
    expect(Math.abs(dotLive.widths![0] - 0.004)).toBeLessThan(1e-9);
  });
});

describe('page saver (injected writer)', () => {
  const collect = () => {
    const written: string[] = [];
    const saver = store.createPageSaver(25, async (p) => {
      written.push(p.id);
    });
    return { written, saver };
  };
  const page = (id: string) => ({ ...model.createPage('nb-saver', 0, 1.4142), id });

  it('debounce collapses to latest page', async () => {
    const { written, saver } = collect();
    saver.schedule(page('a'));
    saver.schedule(page('b'));
    await new Promise((r) => setTimeout(r, 60));
    expect(written.length).toBe(1);
    expect(written[0]).toBe('b');
  });

  it('flush writes pending immediately', async () => {
    const { written, saver } = collect();
    saver.schedule(page('c'));
    await saver.flush();
    await new Promise((r) => setTimeout(r, 10));
    expect(written.length).toBe(1);
    expect(written[0]).toBe('c');
  });

  it('empty flush is a no-op', async () => {
    const { written, saver } = collect();
    await saver.flush();
    expect(written.length).toBe(0);
  });
});
