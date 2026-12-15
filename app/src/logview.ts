// The log: what was played, a day at a time, and three numbers that sum it up.

import { esc } from './dom';
import { ENDLESS_ID } from './endless';
import { sayLean } from './score';
import { sameDay, streak, type LogEntry } from './store';

export interface Day {
  /** A moment in that day: its latest entry. */
  at: number;
  entries: LogEntry[];
}

/** The log, newest first, gathered into days. */
export function byDay(log: LogEntry[]): Day[] {
  const days: Day[] = [];
  for (const e of [...log].reverse()) {
    const day = days[days.length - 1];
    if (day && sameDay(day.at, e.at)) day.entries.push(e);
    else days.push({ at: e.at, entries: [e] });
  }
  return days;
}

/** Whole minutes played in the seven days up to `now`, rounded up. */
export function minutesThisWeek(log: LogEntry[], now = Date.now()): number {
  const week = now - 7 * 86_400_000;
  return Math.ceil(log.filter((e) => e.at >= week).reduce((a, e) => a + e.seconds, 0) / 60);
}

const dur = (s: number): string => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const idOf = (id: string): string => (id === 'M' ? '00' : id === ENDLESS_ID ? '∞' : id);

/** The log view's HTML, from the log and the tempos cleared. */
export function logHtml(log: LogEntry[], cleared: Record<string, number[]>, now = Date.now()): string {
  const circled = Object.values(cleared).reduce((a, l) => a + l.length, 0);
  const days = byDay(log);
  const fmtDay = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  const row = (e: LogEntry): string => `<button class="row" data-id="${esc(e.id)}">
      <span class="id">${esc(idOf(e.id))}</span><span class="ttl">${esc(e.title)}</span>
      <span class="when">${e.bpm} bpm · ${dur(e.seconds)}${e.passes ? ` · ${e.clean}/${e.passes} clean` : ''}${e.mean !== null ? ` · ${sayLean(e.mean)}` : ''}</span>
    </button>`;
  return `
    <header class="exhead">
      <button class="nudge" id="logback" aria-label="Back to the page" title="Back to the page">‹</button>
      <div class="what"><p class="tag">Your log</p><h2>Receipts.</h2></div>
    </header>
    <div class="tally">
      <div><b>${streak(log, now)}</b><span>days running</span></div>
      <div><b>${minutesThisWeek(log, now)}</b><span>minutes this week</span></div>
      <div><b>${circled}</b><span>tempos circled</span></div>
    </div>
    ${
      days.length
        ? days.map((d) => `<section class="day"><p class="tag">${fmtDay.format(d.at)}</p>${d.entries.map(row).join('')}</section>`).join('')
        : '<p class="empty">Nothing here yet. Play anything for more than a few seconds and it will be written down here.</p>'
    }
    <p class="colophon">This log stays on this device and goes nowhere else.</p>`;
}
