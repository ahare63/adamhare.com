import { describe, it, expect } from 'vitest';
import { applyOverrides, applyProposal, insertBullet, serializeCountries } from '../scripts/add-book.mjs';

const md = `---
title: "Books"
---

Intro paragraph.

## 2026

- *Taipei Story* by R.F. Kuang
- *Hares*, ed. D. Wyn Hughes

## 2025

- *Copaganda* by Alec Karakatsanis
`;

describe('insertBullet', () => {
  it('puts the line first under an existing year', () => {
    const out = insertBullet(md, 2026, '- *New Book* by A B');
    expect(out).toContain('## 2026\n\n- *New Book* by A B\n- *Taipei Story* by R.F. Kuang\n');
    expect(out.replace('- *New Book* by A B\n', '')).toBe(md);
  });

  it('creates a newer year section above the newest, with the file blank-line convention', () => {
    const out = insertBullet(md, 2027, '- *New Book* by A B');
    expect(out).toContain('Intro paragraph.\n\n## 2027\n\n- *New Book* by A B\n\n## 2026\n\n- *Taipei Story*');
  });

  it('places a missing older year between its neighbours', () => {
    const out = insertBullet(md.replace('## 2025', '## 2024'), 2025, '- *Mid* by A B');
    expect(out).toContain('- *Hares*, ed. D. Wyn Hughes\n\n## 2025\n\n- *Mid* by A B\n\n## 2024');
  });

  it('refuses when that exact line is already the first bullet of the year', () => {
    expect(() => insertBullet(md, 2026, '- *Taipei Story* by R.F. Kuang')).toThrow(/already/);
  });

  it('allows the same line lower down (a re-read in the same year)', () => {
    expect(insertBullet(md, 2026, '- *Hares*, ed. D. Wyn Hughes')).toContain('## 2026\n\n- *Hares*, ed. D. Wyn Hughes\n- *Taipei Story*');
  });
});

const state = () => ({
  booksMd: md,
  library: { 'taipei story|r.f. kuang': { ltId: '1', isbn: null, cover: 'c', blurb: null } },
  countries: { authors: { 'R.F. Kuang': ['us'] }, titles: {} },
  languages: { authors: { 'han kang': 'Korean' }, titles: {} },
  pages: { 'taipei story|r.f. kuang': { n: 300 } },
  settings: { 'Taipei Story': ['tw'] },
  finished: { 'taipei story|r.f. kuang': '2026-11-13' },
});
const proposal = (over = {}) => ({
  bulletLine: '- *The Leopard* by Giuseppe Tomasi di Lampedusa, trans. Archibald Colquhoun', year: 2026,
  key: 'the leopard|giuseppe tomasi di lampedusa',
  library: { ltId: '77', isbn: '0375714065', cover: 'https://x/c.jpg', blurb: 'A novel.' },
  countries: ['it'], authorKey: 'Giuseppe Tomasi di Lampedusa', titleKey: null, language: 'Italian', ...over,
});

describe('applyProposal', () => {
  it('adds the bullet and every data entry', () => {
    const r = applyProposal(state(), proposal());
    expect(r.booksMd).toContain('## 2026\n\n- *The Leopard* by Giuseppe Tomasi di Lampedusa, trans. Archibald Colquhoun\n- *Taipei Story*');
    expect(r.library['the leopard|giuseppe tomasi di lampedusa']).toEqual({ ltId: '77', isbn: '0375714065', cover: 'https://x/c.jpg', blurb: 'A novel.' });
    expect(r.countries.authors['Giuseppe Tomasi di Lampedusa']).toEqual(['it']);
    expect(r.languages.authors['giuseppe tomasi di lampedusa']).toBe('Italian');
    expect(r.skipped).toEqual([]);
    expect(r.summary.length).toBeGreaterThanOrEqual(4);
  });

  it('keeps data files sorted the way they already are', () => {
    const r = applyProposal(state(), proposal());
    expect(Object.keys(r.library)).toEqual(['taipei story|r.f. kuang', 'the leopard|giuseppe tomasi di lampedusa']);
    expect(Object.keys(r.countries.authors)).toEqual(['Giuseppe Tomasi di Lampedusa', 'R.F. Kuang']);
    expect(Object.keys(r.languages.authors)).toEqual(['giuseppe tomasi di lampedusa', 'han kang']);
  });

  it('sorts languages.json by code unit, so accented names stay where they are', () => {
    const s = state();
    s.languages.authors = { 'gérard dalmaz': 'French', 'han kang': 'Korean', 'søren kierkegaard': 'Danish', 'zeno': 'Italian' };
    const r = applyProposal(s, proposal());
    expect(Object.keys(r.languages.authors)).toEqual(['giuseppe tomasi di lampedusa', 'gérard dalmaz', 'han kang', 'søren kierkegaard', 'zeno']);
  });

  it('keys a book with no author by title (exact for countries, lower-cased for languages)', () => {
    const r = applyProposal(state(), proposal({ authorKey: null, titleKey: 'The Leopard' }));
    expect(r.countries.titles['The Leopard']).toEqual(['it']);
    expect(r.languages.titles['the leopard']).toBe('Italian');
  });

  it('skips library, countries and language when they are null', () => {
    const r = applyProposal(state(), proposal({ library: null, countries: null, language: null }));
    expect(r.library).toEqual(state().library);
    expect(r.countries).toEqual(state().countries);
    expect(r.languages).toEqual(state().languages);
  });

  it('never overwrites a different existing value without force, and reports it', () => {
    const s = state();
    s.countries.authors['Giuseppe Tomasi di Lampedusa'] = ['fr'];
    s.languages.authors['giuseppe tomasi di lampedusa'] = 'French';
    s.library['the leopard|giuseppe tomasi di lampedusa'] = { ltId: '1', isbn: null, cover: 'hand.jpg', blurb: 'mine' };
    const r = applyProposal(s, proposal());
    expect(r.countries.authors['Giuseppe Tomasi di Lampedusa']).toEqual(['fr']);
    expect(r.languages.authors['giuseppe tomasi di lampedusa']).toBe('French');
    expect(r.library['the leopard|giuseppe tomasi di lampedusa'].cover).toBe('hand.jpg');
    expect(r.library['the leopard|giuseppe tomasi di lampedusa'].isbn).toBe('0375714065');
    // library: ltId, cover and blurb differ; plus the country and the language.
    expect(r.skipped).toHaveLength(5);
  });

  it('overwrites with force', () => {
    const s = state();
    s.countries.authors['Giuseppe Tomasi di Lampedusa'] = ['fr'];
    s.library['the leopard|giuseppe tomasi di lampedusa'] = { ltId: '1', isbn: null, cover: 'hand.jpg', blurb: 'mine' };
    const r = applyProposal(s, proposal(), { force: true });
    expect(r.countries.authors['Giuseppe Tomasi di Lampedusa']).toEqual(['it']);
    expect(r.library['the leopard|giuseppe tomasi di lampedusa'].cover).toBe('https://x/c.jpg');
    expect(r.skipped).toEqual([]);
  });

  it('does not mutate its input', () => {
    const s = state();
    const before = JSON.stringify(s);
    applyProposal(s, proposal());
    expect(JSON.stringify(s)).toBe(before);
  });

  it('is all-or-nothing: a duplicate first bullet throws before anything is returned', () => {
    expect(() => applyProposal(state(), proposal({ bulletLine: '- *Taipei Story* by R.F. Kuang' }))).toThrow(/already/);
  });

  it('rejects malformed proposals', () => {
    expect(() => applyProposal(state(), proposal({ bulletLine: 'The Leopard' }))).toThrow(/bullet/);
    expect(() => applyProposal(state(), proposal({ year: 'x' }))).toThrow(/year/);
    expect(() => applyProposal(state(), proposal({ countries: ['Italy'] }))).toThrow(/country/);
    expect(() => applyProposal(state(), proposal({ authorKey: null, titleKey: null }))).toThrow(/authorKey|titleKey/);
    expect(() => applyProposal(state(), proposal({ language: '' }))).toThrow(/language/);
  });
});

describe('applyProposal settings', () => {
  it('records where the book is set or what it is about, keyed by its title, sorted', () => {
    const r = applyProposal(state(), proposal({ settings: ['it'] }));
    expect(r.settings['The Leopard']).toEqual(['it']);
    expect(Object.keys(r.settings)).toEqual(['Taipei Story', 'The Leopard']);
    expect(r.summary.some((l) => l.includes('book-settings.json'))).toBe(true);
  });

  it('leaves book-settings.json alone when the proposal has none', () => {
    expect(applyProposal(state(), proposal({ settings: null })).settings).toEqual(state().settings);
    expect(applyProposal(state(), proposal()).settings).toEqual(state().settings);
  });

  it('keeps a different existing setting unless forced', () => {
    const s = state();
    s.settings['The Leopard'] = ['fr'];
    const kept = applyProposal(s, proposal({ settings: ['it'] }));
    expect(kept.settings['The Leopard']).toEqual(['fr']);
    expect(kept.skipped.some((l) => l.includes('book-settings.json'))).toBe(true);
    expect(applyProposal(s, proposal({ settings: ['it'] }), { force: true }).settings['The Leopard']).toEqual(['it']);
  });

  it('rejects settings that are not ISO-2 codes', () => {
    expect(() => applyProposal(state(), proposal({ settings: ['Italy'] }))).toThrow(/setting/);
    expect(() => applyProposal(state(), proposal({ settings: [] }))).toThrow(/setting/);
  });
});

describe('applyProposal page counts', () => {
  const key = 'the leopard|giuseppe tomasi di lampedusa';

  it('adds an exact and an approximate count to pages.json, sorted', () => {
    const exact = applyProposal(state(), proposal({ pages: { n: 320, approx: false } }));
    expect(exact.pages[key]).toEqual({ n: 320 });
    expect(Object.keys(exact.pages)).toEqual(['taipei story|r.f. kuang', key]);
    const approx = applyProposal(state(), proposal({ pages: { n: 320, approx: true } }));
    expect(approx.pages[key]).toEqual({ n: 320, approx: true });
  });

  it('leaves pages.json alone when the proposal has none', () => {
    expect(applyProposal(state(), proposal({ pages: null })).pages).toEqual(state().pages);
    expect(applyProposal(state(), proposal()).pages).toEqual(state().pages);
  });

  it('keeps a different existing count unless forced', () => {
    const s = state();
    s.pages[key] = { n: 100 };
    const kept = applyProposal(s, proposal({ pages: { n: 320 } }));
    expect(kept.pages[key]).toEqual({ n: 100 });
    expect(kept.skipped).toHaveLength(1);
    expect(applyProposal(s, proposal({ pages: { n: 320 } }), { force: true }).pages[key]).toEqual({ n: 320 });
  });

  it('rejects an implausible count', () => {
    expect(() => applyProposal(state(), proposal({ pages: { n: 5 } }))).toThrow(/pages/);
    expect(() => applyProposal(state(), proposal({ pages: { n: 'x' } }))).toThrow(/pages/);
  });
});

describe('serializeCountries', () => {
  it('writes one-space indent with inline, comma-spaced arrays', () => {
    expect(serializeCountries({ authors: { A: ['fr', 'dz'] }, titles: { T: ['is'] } }))
      .toBe('{\n "authors": {\n  "A": ["fr", "dz"]\n },\n "titles": {\n  "T": ["is"]\n }\n}\n');
  });
});

describe('applyProposal changed files', () => {
  it('reports only the files whose data the proposal changed', () => {
    const r = applyProposal(state(), proposal({ library: null, countries: null, language: null }));
    expect(r.changed).toEqual(['booksMd']);
  });

  it('includes every file the proposal adds to', () => {
    const r = applyProposal(state(), proposal({ settings: ['it'], pages: { n: 330, approx: false } }));
    expect(r.changed.sort()).toEqual(['booksMd', 'countries', 'languages', 'library', 'pages', 'settings']);
  });

  it('does not count a value that is already recorded as a change', () => {
    const r = applyProposal(state(), proposal({
      bulletLine: '- *Human Acts* by Han Kang, trans. Deborah Smith', key: 'human acts|han kang',
      library: null, countries: null, authorKey: 'Han Kang', language: 'Korean',
    }));
    expect(r.changed).toEqual(['booksMd']);
  });

  it('does not count a kept (skipped) value as a change', () => {
    const r = applyProposal(state(), proposal({
      bulletLine: '- *Babel* by R.F. Kuang', key: 'babel|r.f. kuang', library: null,
      countries: ['cn'], authorKey: 'R.F. Kuang', language: null,
    }));
    expect(r.skipped.length).toBe(1);
    expect(r.changed).toEqual(['booksMd']);
  });
});

describe('applyOverrides', () => {
  const draft = () => proposal({ countries: null, language: null, settings: null, pages: { n: 256, approx: true } });

  it('fills countries, settings, language and an exact page count from the flags', () => {
    const p = applyOverrides(draft(), { countries: 'cn', settings: 'cn, in', language: 'Chinese', pages: '339' });
    expect(p.countries).toEqual(['cn']);
    expect(p.settings).toEqual(['cn', 'in']);
    expect(p.language).toBe('Chinese');
    expect(p.pages).toEqual({ n: 339, approx: false });
  });

  it('leaves the draft as it is when no flags are given', () => {
    expect(applyOverrides(draft(), {})).toEqual(draft());
  });

  it('does not mutate the draft', () => {
    const d = draft();
    applyOverrides(d, { countries: 'cn' });
    expect(d).toEqual(draft());
  });

  it('rejects a page count that is not a whole number', () => {
    expect(() => applyOverrides(draft(), { pages: 'about 300' })).toThrow(/pages/);
  });

  it('takes a finished date for a book added late', () => {
    expect(applyOverrides(draft(), { finished: '2026-11-20' }).finished).toBe('2026-11-20');
  });

  it('rejects a finished date that is not YYYY-MM-DD', () => {
    expect(() => applyOverrides(draft(), { finished: '20 November 2026' })).toThrow(/finished/);
    expect(() => applyOverrides(draft(), { finished: '2026-13-01' })).toThrow(/finished/);
  });
});

describe('applyProposal finished dates', () => {
  const key = 'the leopard|giuseppe tomasi di lampedusa';

  it('records today as the finished date, sorted by key, and marks the file changed', () => {
    const r = applyProposal(state(), proposal(), { today: '2026-11-23' });
    expect(r.finished[key]).toBe('2026-11-23');
    expect(Object.keys(r.finished)).toEqual(['taipei story|r.f. kuang', key]);
    expect(r.changed).toContain('finished');
    expect(r.summary.some((l) => l.includes('finished.json'))).toBe(true);
  });

  it('prefers the proposal\'s own finished date over today', () => {
    expect(applyProposal(state(), proposal({ finished: '2026-11-20' }), { today: '2026-11-23' }).finished[key]).toBe('2026-11-20');
  });

  it('keeps a different existing date unless forced', () => {
    const s = state();
    s.finished[key] = '2026-01-01';
    const kept = applyProposal(s, proposal(), { today: '2026-11-23' });
    expect(kept.finished[key]).toBe('2026-01-01');
    expect(kept.skipped.some((l) => l.includes('finished.json'))).toBe(true);
    expect(applyProposal(s, proposal(), { today: '2026-11-23', force: true }).finished[key]).toBe('2026-11-23');
  });

  it('leaves finished.json alone when no date is given', () => {
    const r = applyProposal(state(), proposal());
    expect(r.finished).toEqual(state().finished);
    expect(r.changed).not.toContain('finished');
  });

  it('rejects a malformed finished date in the proposal', () => {
    expect(() => applyProposal(state(), proposal({ finished: 'Nov 20' }), { today: '2026-11-23' })).toThrow(/finished/);
  });
});

describe('applyProposal and the reading list', () => {
  const leopard = { key: 'the leopard|giuseppe tomasi di lampedusa', line: '*The Leopard* by Giuseppe Tomasi di Lampedusa', started: '2026-12-01', cover: null, blurb: null };
  const other = { key: 'other|a', line: '*Other* by A', started: '2026-11-01', cover: null, blurb: null };

  it('takes a finished book off reading.json and keeps the rest', () => {
    const r = applyProposal({ ...state(), reading: [leopard, other] }, proposal());
    expect(r.reading).toEqual([other]);
    expect(r.changed).toContain('reading');
  });

  it('leaves reading.json alone when the book was not on it', () => {
    const r = applyProposal({ ...state(), reading: [other] }, proposal());
    expect(r.changed).not.toContain('reading');
  });
});
