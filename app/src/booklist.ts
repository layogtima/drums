// The book: the list on the left of a desk, or the first view on a phone. The app's name, the parts of
// the book as a menu, the three rows that are not exercises (the click, Endless, the log), every
// exercise with its level and its tempos, and the way to the booklet and to About.

import { BOOK, EXERCISES, PART_NAMES, exerciseById, type Exercise, type PartId } from './data';
import { CORAL, PLUM, YELLOW } from './palette';
import { isCleared, type Saved } from './store';

/** How hard an exercise is: one to three dots. */
export const dotsHtml = (level: number): string => `<span class="lv l${level}" aria-label="level ${level} of 3"><i></i><i></i><i></i></span>`;

/** The cover: the beat from the booklet's page 8, as twelve dots (hi-hat, snare, bass drum). */
const COVER = [
  [CORAL, CORAL, CORAL, CORAL],
  [PLUM, YELLOW, PLUM, YELLOW],
  [CORAL, PLUM, CORAL, PLUM],
];

export class BookList {
  /**
   * `host` is the element the list is written into (it scrolls). `saved` is read for the part chosen
   * and the tempos cleared, and written when a part is chosen; `persist` saves it.
   */
  constructor(
    private readonly host: HTMLElement,
    private readonly saved: Saved,
    private readonly persist: () => void,
  ) {
    // The part menu sticks to the top of the book; it only needs a backdrop once it has.
    host.addEventListener(
      'scroll',
      () => {
        const parts = this.parts();
        if (parts) parts.classList.toggle('stuck', parts.getBoundingClientRect().top <= host.getBoundingClientRect().top + 1);
      },
      { passive: true },
    );
  }

  private parts(): HTMLElement | null {
    return this.host.querySelector<HTMLElement>('#parts');
  }

  /** A tempo dot for each tempo of an exercise, filled where it has been cleared. */
  private pips(e: Exercise): string {
    return `<span class="pips">${e.tempos.map((t) => `<i class="${isCleared(this.saved, e.id, t) ? 'on' : ''}"></i>`).join('')}</span>`;
  }

  /** Write the whole list. Done once; after that only the rows that change are touched. */
  render(): void {
    const { saved } = this;
    const parts: [string, string][] = [['all', 'All'], ...(Object.entries(PART_NAMES) as [PartId, string][])];
    this.host.innerHTML = `
    <header class="hero">
      <div class="cover" id="cover" aria-hidden="true">${COVER
        .flat()
        .map((c) => `<i style="--c:${c}"></i>`)
        .join('')}</div>
      <p class="kicker">A drum kit practice room</p>
      <h1>Hit things.<br>On time.</h1>
    </header>
    <div class="chips" id="parts">${parts
      .map(([id, name]) => `<button data-part="${id}" aria-pressed="${saved.part === id}">${name}</button>`)
      .join('')}</div>
    <button class="row solo" data-id="M"><span class="id">00</span><span class="ttl">Just the click</span><span class="when">a metronome, and nothing else</span></button>
    <button class="row solo" data-id="E"><span class="id">∞</span><span class="ttl">Endless</span><span class="when">four new bars at a time, for as long as you play</span></button>
    <button class="row solo" id="openlog"><span class="id">✓</span><span class="ttl">Your log</span><span class="when">what you’ve played, and how it went</span></button>
    ${BOOK.sections
      .map(
        (sec) => `
      <section class="sec${sec.part === 'show' ? ' quiet' : ''}" data-part="${sec.part}">
        ${
          // The show-off chapters are a set list, not lessons: a small label each. Everything else is its heading alone.
          sec.part === 'show' ? `<p class="tag">${sec.title}</p>` : `<h2>${sec.title}</h2>`
        }
        <p class="intro">${sec.intro}</p>
        ${sec.items
          .map((it) =>
            it.kind === 'html'
              ? `<div class="extra">${it.html}</div>`
              : `<button class="row" data-id="${it.id}"><span class="id">${it.id}</span><span class="ttl">${it.title}</span>${dotsHtml(it.level)}${this.pips(it)}</button>`,
          )
          .join('')}
      </section>`,
      )
      .join('')}
    <section class="paper">
      <h2>On paper.</h2>
      <p class="intro">Everything here also comes as a 24-page booklet, ready to print and staple. You’re free to print it, change it and give it away – the more copies out in the world, the better.</p>
      <p class="dl"><a href="./hit-things-on-time-A4.pdf" download>A4</a><a href="./hit-things-on-time-Letter.pdf" download>US Letter</a></p>
      <p class="ed">This is the <b>${BOOK.edition.name.toLowerCase()}</b>.</p>
      <details class="editions">
        <summary>What changed</summary>
        <ol reversed>${BOOK.edition.history.map((e) => `<li><b>${e.name}</b>, ${e.date}. ${e.what}</li>`).join('')}</ol>
      </details>
    </section>
    <p class="colophon"><button id="about" class="link">About</button></p>`;
    this.filter();
  }

  /** Show only the chosen part of the book (or all of it). */
  filter(): void {
    const { saved } = this;
    for (const sec of this.host.querySelectorAll<HTMLElement>('.sec')) sec.hidden = saved.part !== 'all' && sec.dataset.part !== saved.part;
    for (const b of this.host.querySelectorAll<HTMLElement>('#parts button')) b.setAttribute('aria-pressed', String(b.dataset.part === saved.part));
    this.fit();
  }

  /** A part was picked from the menu. */
  choosePart(part: string): void {
    this.saved.part = part;
    this.persist();
    this.filter();
  }

  /** Where the parts don't fit on one line, they scroll sideways: fade the edge, and keep the chosen one in view. */
  fit(): void {
    const parts = this.parts();
    if (!parts) return;
    parts.classList.toggle('more', parts.scrollWidth > parts.clientWidth + 1);
    const on = parts.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (on && parts.classList.contains('more')) parts.scrollLeft = Math.max(0, on.offsetLeft + on.offsetWidth / 2 - parts.clientWidth / 2);
  }

  /** One exercise's tempo dots, after a tempo was cleared or rubbed out. */
  row(id: string): void {
    const e = exerciseById(id);
    const row = this.host.querySelector(`.row[data-id="${id}"] .pips`);
    if (e && row) row.outerHTML = this.pips(e);
  }

  /**
   * Every row's tempo dots, and which row is on the stand. With `reveal`, that row is also brought
   * into view and marked for a moment (and its part of the book shown, if it was filtered out):
   * for a desk with the book open, when the page was changed from somewhere else.
   */
  progress(currentId: string, reveal = false, smooth = true): void {
    for (const e of EXERCISES) this.row(e.id);
    let here: HTMLElement | null = null;
    for (const row of this.host.querySelectorAll<HTMLElement>('.row')) {
      const on = row.dataset.id === currentId;
      row.classList.toggle('here', on);
      if (on) here = row;
    }
    if (!reveal || !here) return;
    const sec = here.closest<HTMLElement>('.sec');
    if (sec?.hidden) this.choosePart(sec.dataset.part ?? 'all');
    const box = this.host.getBoundingClientRect();
    const r = here.getBoundingClientRect();
    if (r.top < box.top + 24 || r.bottom > box.bottom - 24) here.scrollIntoView({ block: 'center', behavior: smooth ? 'smooth' : 'auto' });
    here.classList.remove('arrive');
    void here.offsetWidth;
    here.classList.add('arrive');
  }
}
