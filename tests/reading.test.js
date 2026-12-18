import { describe, it, expect } from 'vitest';
import { startReading, stopReading } from '../scripts/reading.mjs';

const draft = (title, author) => ({
  bulletLine: `- *${title}* by ${author}`, key: `${title}|${author}`.toLowerCase(),
  library: { cover: 'https://x/c.jpg', blurb: 'B.' },
});

describe('startReading', () => {
  it('puts the newest-started book first, with its cover and blurb', () => {
    const one = startReading([], draft('One', 'A'), '2026-12-01');
    const two = startReading(one, draft('Two', 'B'), '2026-12-05');
    expect(two.map((e) => e.line)).toEqual(['*Two* by B', '*One* by A']);
    expect(two[0]).toEqual({ key: 'two|b', line: '*Two* by B', started: '2026-12-05', cover: 'https://x/c.jpg', blurb: 'B.' });
  });

  it('moves a book already on the list instead of doubling it', () => {
    const list = startReading(startReading([], draft('One', 'A'), '2026-12-01'), draft('Two', 'B'), '2026-12-02');
    expect(startReading(list, draft('One', 'A'), '2026-12-03').map((e) => e.key)).toEqual(['one|a', 'two|b']);
  });

  it('refuses a bad date or a draft without a bullet', () => {
    expect(() => startReading([], draft('One', 'A'), '12/1/2026')).toThrow(/YYYY-MM-DD/);
    expect(() => startReading([], { key: 'x' }, '2026-12-01')).toThrow(/bulletLine/);
  });
});

describe('stopReading', () => {
  const list = [{ key: 'one|a' }, { key: 'two|b' }];
  it('removes by key or by title, case-insensitively', () => {
    expect(stopReading(list, 'one|a')).toEqual([{ key: 'two|b' }]);
    expect(stopReading(list, 'Two')).toEqual([{ key: 'one|a' }]);
    expect(stopReading(list, 'Three')).toEqual(list);
  });
});
