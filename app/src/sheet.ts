// The page: an exercise's notation, with a line that follows the click and notes that
// light as they sound. Both are a guide, and the guide can be switched off.

import type { Exercise, Sys } from './data';
import type { Timeline } from './timeline';

const CALM = matchMedia('(prefers-reduced-motion: reduce)');

interface Line {
  el: HTMLElement;
  head: HTMLElement;
  sys: Sys;
  /** The loop-bar index of the system's first bar. */
  first: number;
  /** Where the drawing sits inside its card, in pixels: measured once, and again when the page changes size. */
  geo: { x: number; y: number; w: number; h: number } | null;
}

const key = (bar: number, t: number): string => `${bar}:${Math.round(t * 100)}`;

export class Sheet {
  private lines: Line[] = [];
  private notes = new Map<string, SVGGElement[]>();
  private tl: Timeline | null = null;
  private current: Line | null = null;
  private lit = new Map<SVGGElement, number>();
  private guided = true;

  /** The page changed size (a turned phone, a folded column): the lines are measured again when next needed. */
  private readonly watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => this.remeasure());

  constructor(private readonly host: HTMLElement) {
    this.watch?.observe(host);
  }

  /**
   * The moving line and the notes lighting as they pass. Off, the page still turns to the line
   * being played, and gives no other help.
   */
  get guide(): boolean {
    return this.guided;
  }
  set guide(on: boolean) {
    this.guided = on;
    this.host.classList.toggle('unguided', !on);
    if (!on) {
      for (const g of this.lit.keys()) g.classList.remove('now');
      this.lit.clear();
    }
  }

  remeasure(): void {
    for (const l of this.lines) l.geo = null;
  }

  load(ex: Exercise, tl: Timeline): void {
    this.tl = tl;
    this.lines = [];
    this.notes.clear();
    this.lit.clear();
    this.current = null;
    this.host.textContent = '';
    let offset = 0;
    ex.parts.forEach((part) => {
      for (const sys of part.systems) {
        const el = document.createElement('div');
        el.className = 'sys';
        el.innerHTML = sys.svg;
        // Its proportions, for the styles that size a line by its height (a phone on its side).
        el.style.setProperty('--ar', (sys.width / sys.height).toFixed(4));
        const head = document.createElement('i');
        head.className = 'head';
        el.appendChild(head);
        this.host.appendChild(el);
        const line: Line = { el, head, sys, first: offset + sys.bars[0].index, geo: null };
        this.lines.push(line);
        for (const g of el.querySelectorAll<SVGGElement>('g.ev')) {
          const k = key(offset + Number(g.dataset.b), Number(g.dataset.t));
          const list = this.notes.get(k);
          if (list) list.push(g);
          else this.notes.set(k, [g]);
        }
      }
      offset += part.bars.length;
    });
  }

  /**
   * Bring the music into view. If every line fits on screen at once, show them all; otherwise
   * keep the one being played (or, before anything plays, the first) in view.
   */
  reveal(line: HTMLElement | undefined = this.lines[0]?.el): void {
    const room = this.host.parentElement?.clientHeight ?? 0;
    const all = this.host.offsetHeight <= room;
    (all ? this.host : line)?.scrollIntoView({ block: 'nearest', behavior: CALM.matches ? 'auto' : 'smooth' });
  }

  /** Put the playhead on a beat of the loop, or take it away. */
  setPosition(beat: number | null, follow: boolean): void {
    const tl = this.tl;
    if (beat === null || !tl) {
      if (this.current) this.current.el.classList.remove('on');
      this.current = null;
      return;
    }
    let bi = 0;
    for (let i = 0; i < tl.bars.length; i++) if (tl.bars[i].start <= beat + 1e-9) bi = i;
    const bar = tl.bars[bi];
    const line = this.lines.find((l) => bi >= l.first && bi < l.first + l.sys.bars.length);
    if (!line) return;
    if (line !== this.current) {
      this.current?.el.classList.remove('on');
      line.el.classList.add('on');
      this.current = line;
      if (follow) this.reveal(line.el);
    }
    const slot = line.sys.bars[bi - line.first];
    const frac = Math.min(1, Math.max(0, (beat - bar.start) / bar.len));
    const { sys } = line;
    // Measured against the drawing itself, which sits inside the card's padding. Measuring forces the
    // browser to lay the page out, so it is done once per line and kept until the page changes size.
    if (!line.geo) {
      const box = (line.el.firstElementChild as SVGSVGElement).getBoundingClientRect();
      const card = line.el.getBoundingClientRect();
      if (box.width === 0) return;
      line.geo = { x: box.left - card.left, y: box.top - card.top, w: box.width, h: box.height };
    }
    const g = line.geo;
    const x = g.x + ((slot.x0 + (slot.x1 - slot.x0) * frac) / sys.width) * g.w;
    const top = g.y + ((sys.staff[0] - sys.top) / sys.height) * g.h;
    const bottom = g.y + ((sys.staff[1] - sys.top) / sys.height) * g.h;
    line.head.style.transform = `translate(${x.toFixed(1)}px, ${(top - 6).toFixed(1)}px)`;
    line.head.style.height = `${(bottom - top + 12).toFixed(1)}px`;
  }

  /** A note sounds: light it for a moment. `bar` is the loop bar, `t` beats into it. */
  flash(bar: number, t: number, now: number): void {
    if (!this.guided) return;
    for (const g of this.notes.get(key(bar, t)) ?? []) {
      g.classList.add('now');
      this.lit.set(g, now + 0.14);
    }
  }

  /** Let lit notes go dark again. */
  tick(now: number): void {
    for (const [g, until] of this.lit) {
      if (now >= until) {
        g.classList.remove('now');
        this.lit.delete(g);
      }
    }
  }
}
