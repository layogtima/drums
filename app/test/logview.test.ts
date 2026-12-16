import { describe, expect, it } from 'vitest';
import { byDay, logHtml, minutesThisWeek } from '../src/logview';
import type { LogEntry } from '../src/store';

const at = (y: number, m: number, d: number, h = 12): number => new Date(y, m - 1, d, h).getTime();
const entry = (when: number, id: string, seconds = 60, more: Partial<LogEntry> = {}): LogEntry => ({
  at: when,
  id,
  title: `Piece ${id}`,
  bpm: 80,
  seconds,
  passes: 0,
  ...more,
});

describe('the log', () => {
  const log = [
    entry(at(2026, 12, 14, 9), 'W1'),
    entry(at(2026, 12, 14, 21), 'D11', 150),
    entry(at(2026, 12, 15, 8), 'S3', 45),
    entry(at(2026, 12, 16, 7), 'M', 30),
  ];

  it('reads newest first, a day at a time', () => {
    const days = byDay(log);
    expect(days.map((d) => d.entries.map((e) => e.id))).toEqual([['M'], ['S3'], ['D11', 'W1']]);
  });

  it('has nothing to group when nothing was played', () => {
    expect(byDay([])).toEqual([]);
  });

  it('adds up the last seven days, in whole minutes, rounded up', () => {
    const now = at(2026, 12, 16, 20);
    expect(minutesThisWeek(log, now)).toBe(5); // 60 + 150 + 45 + 30 = 285 s
    expect(minutesThisWeek(log, at(2026, 12, 22, 8))).toBe(2); // only the 15th and 16th are within the week: 75 s
    expect(minutesThisWeek([], now)).toBe(0);
  });

  it('writes the view: the three numbers, a section a day, the click and Endless under their own marks', () => {
    const html = logHtml(
      [...log, entry(at(2026, 12, 16, 8), '∞∞', 90, { title: 'Endless' })],
      { D11: [60, 80], W1: [60] },
      at(2026, 12, 16, 20),
    );
    expect(html.match(/<section class="day">/g)?.length).toBe(3);
    expect(html).toContain('<b>3</b><span>days running</span>');
    expect(html).toContain('<b>3</b><span>tempos circled</span>');
    expect(html).toContain('<span class="id">00</span>');
    expect(html).toContain('2:30');
  });

  it('says so when it is empty', () => {
    expect(logHtml([], {})).toContain('Nothing here yet.');
  });

  it('cannot be made to run a title as HTML', () => {
    const html = logHtml([entry(at(2026, 12, 16), 'W1', 60, { title: '<img src=x onerror=alert(1)>' })], {});
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img');
  });

  it('says how many times through', () => {
    expect(logHtml([entry(at(2026, 12, 16), 'D11', 60, { passes: 4 })], {})).toContain('4 times through');
    expect(logHtml([entry(at(2026, 12, 16), 'D11', 60, { passes: 1 })], {})).toContain('once through');
    expect(logHtml([entry(at(2026, 12, 16), 'D11', 60, { passes: 0 })], {})).not.toContain('through');
  });
});
