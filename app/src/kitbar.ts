// What is written over the painted kit: a bar along the top (what is on the stand, and the kit's
// switches), and under the painting, like a caption, the kits to choose from. The row shows the
// most played; More opens every kit there is, by maker, in a drawer that stays open while you try them.
//
// It also owns which kit is sounding: choosing one, fetching a drum machine's samples the first time,
// falling back when that fails, and shuffling a machine's variants.

import type { Audio } from './audio';
import { esc } from './dom';
import { ENDLESS_ID } from './endless';
import { ICON } from './icons';
import type { Kit } from './kit';
import {
  ALL_KITS,
  KITS,
  KIT_ORDER,
  MACHINES_URL,
  MACHINE_LIST,
  kitDef,
  kitRow,
  localBank,
  machineBank,
  machineId,
  shuffled,
  variantCounts,
  type Bank,
  type KitId,
  type SampleMap,
} from './kits';
import type { Saved } from './store';

/** What the kit bar needs from the rest of the app. */
export interface KitBarHost {
  saved: Saved;
  audio: Audio;
  kit: Kit;
  persist(): void;
  /** The short line by the tempo. */
  say(text: string): void;
  /** A message that stays a few seconds. */
  toast(text: string): void;
  /** The metronome is running (so a chosen kit is not previewed over it). */
  playing(): boolean;
  /** What is on the stand, for the left of the bar. */
  stand(): { id: string; title: string };
  /** The controls are hidden. */
  clean(): boolean;
  /** The bar was written again: anything that places or decorates it should do so again. */
  rendered(): void;
}

export class KitBar {
  /** The drawer of every kit is open. */
  drawerOpen = false;
  /** How many variants the current drum machine has of each sound. Empty for the kits that ship with the app, and while a machine loads. */
  counts: Record<string, number> = {};

  private drawerScroll = 0;
  private sayTimer = 0;
  private machines: Promise<SampleMap> | null = null;
  /** The kit that last loaded: where a failed one falls back to. */
  private live: KitId = 'wood';
  /** A drum machine could not be fetched (offline, most likely). Cleared the next time one can. */
  private machinesDown = false;

  constructor(
    private readonly el: HTMLElement,
    private readonly host: KitBarHost,
  ) {}

  // ── the bar and the caption ───────────────────────────────────────────────

  render(): void {
    const { saved, kit } = this.host;
    const def = kitDef(saved.kit) ?? KITS.wood;
    const row = kitRow(saved.kitUse, saved.kit);
    const keys = matchMedia('(hover: hover) and (pointer: fine)').matches;
    const stand = this.host.stand();
    const clean = this.host.clean();
    this.el.innerHTML = `
    <div class="kitbar">
      <button class="nowplaying" data-go="sheet"><span class="id">${stand.id === 'M' ? '00' : stand.id === ENDLESS_ID ? '∞' : esc(stand.id)}</span><span class="ttl">${esc(stand.title)}</span></button>
      <span class="acts">
        <button class="ib" id="viz" aria-label="Visualiser" title="Visualiser">${ICON.viz}</button>
        <button class="ib midi" id="midi" ${kit.midiState === 'none' ? 'hidden' : ''} data-state="${kit.midiState}" aria-label="Play from a MIDI kit" title="Play from a MIDI kit">${ICON.midi}</button>
        <button class="ib listen" aria-pressed="false" aria-label="Listen to my drums">${ICON.mic}</button>
        <button class="ib" id="labels" aria-pressed="${saved.labels}" aria-label="Names on the drums" title="${saved.labels ? 'Hide' : 'Show'} the names on the drums">${ICON.labels}</button>
        <button class="ib hide" aria-label="${clean ? 'Show' : 'Hide'} the controls" title="${clean ? 'Show' : 'Hide'} the controls (C)">${clean ? ICON.eye : ICON.eyeOff}</button>
        <button class="widen" id="widen"></button>
      </span>
    </div>
    <div class="kitfoot" id="kitfoot">
      <div class="sounds" id="kits" role="group" aria-label="Kit">
        ${row
          .map((id) => {
            const d = kitDef(id);
            return d ? `<button data-kit="${id}" aria-pressed="${id === saved.kit}" title="${d.blurb}">${d.short ?? d.name}</button>` : '';
          })
          .join('')}
        <button class="more" id="moremachines" aria-expanded="${this.drawerOpen}" aria-controls="drawer" title="Every kit and drum machine (I and U step through them)">More</button>
        ${def.bank && Object.values(this.counts).some((n) => n > 1) ? `<button class="shuffle" id="shuffle" aria-label="Other samples of the same machine" title="Other samples of the same machine">${ICON.shuffle}</button>` : ''}
      </div>
      <div class="drawer" id="drawer" ${this.drawerOpen ? '' : 'hidden'} role="group" aria-label="Every kit">${this.drawerList()}</div>
      <p class="hint">${keys ? 'Letters play the drums. Z opens the hi-hat. I and U change the kit.' : 'Tap a drum to play it. Hold the left pedal to open the hi-hat.'}</p>
    </div>`;
    this.host.rendered();
    const d = this.drawer();
    if (d) {
      d.scrollTop = this.drawerScroll;
      d.addEventListener('scroll', () => (this.drawerScroll = d.scrollTop), { passive: true });
    }
  }

  // ── the drawer ────────────────────────────────────────────────────────────

  private drawer(): HTMLElement | null {
    return this.el.querySelector<HTMLElement>('#drawer');
  }

  /** Every kit, under its maker: the ones that ship with the app first ("Here"), then every drum machine. */
  private drawerList(): string {
    const { saved } = this.host;
    const makers = new Map<string, [KitId, string][]>([['Here', KIT_ORDER.map((id) => [id, KITS[id].name])]]);
    for (const [bank, maker, model] of MACHINE_LIST) {
      const id = machineId(bank);
      // A machine that is also one of the five is already under "Here".
      if (!id.startsWith('m:')) continue;
      const list = makers.get(maker);
      if (list) list.push([id, model]);
      else makers.set(maker, [[id, model]]);
    }
    return [...makers]
      .map(
        ([maker, list]) =>
          `<p><span class="mk">${maker}</span><span class="ms">${list.map(([id, model]) => `<button data-kit="${id}" aria-pressed="${id === saved.kit}">${model}</button>`).join('')}</span></p>`,
      )
      .join('');
  }

  /** Open the drawer (it slides up over the foot of the painting), or put it away. */
  setDrawer(open: boolean): void {
    this.drawerOpen = open;
    const d = this.drawer();
    if (!d) return;
    d.hidden = !open;
    this.el.querySelector('#moremachines')?.setAttribute('aria-expanded', String(open));
    if (!open) return;
    d.classList.add('rise');
    d.addEventListener('animationend', () => d.classList.remove('rise'), { once: true });
    // Start on the kit that is sounding.
    const here = d.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (here && !this.drawerScroll) d.scrollTop = Math.max(0, here.offsetTop - d.clientHeight / 2);
  }

  // ── which kit is sounding ─────────────────────────────────────────────────

  /** I and U: the next kit, or the one before, through every kit there is. */
  step(by: number): void {
    const { saved, say } = this.host;
    const n = ALL_KITS.length;
    let at = Math.max(0, ALL_KITS.indexOf(saved.kit));
    let id = saved.kit;
    // Offline, the drum machines can't be fetched: step past them, to the kits that ship with the app.
    for (let i = 0; i < n; i++) {
      at = (at + by + n) % n;
      id = ALL_KITS[at];
      if (!this.machinesDown || !kitDef(id)?.bank) break;
    }
    if (id === saved.kit) return;
    void this.choose(id, true).then(() => {
      if (saved.kit !== id) return;
      say(kitDef(id)?.name ?? '');
      clearTimeout(this.sayTimer);
      this.sayTimer = window.setTimeout(() => saved.kit === id && say(''), 1600);
    });
  }

  /** Strudel's map of drum machine samples: fetched once, the first time a machine is picked. */
  private machineMap(): Promise<SampleMap> {
    this.machines ??= fetch(MACHINES_URL)
      .then((r) => (r.ok ? (r.json() as Promise<SampleMap>) : Promise.reject(new Error('no sample map'))))
      .catch((e: unknown) => {
        this.machines = null;
        throw e;
      });
    return this.machines;
  }

  /**
   * Make a kit the one that sounds. With `announce`, say what is happening and play a short preview.
   * If it can't be loaded, the kit that was playing comes back (or the one that ships with the app).
   */
  async choose(id: KitId, announce = true): Promise<void> {
    const { saved, audio, say, toast } = this.host;
    const def = kitDef(id) ?? KITS.wood;
    id = def.id;
    saved.kit = id;
    this.host.persist();
    this.counts = {};
    this.render();
    try {
      let bank: Bank;
      if (def.bank) {
        if (announce) say(`Fetching the ${def.name} – one moment…`);
        const map = await this.machineMap();
        // Another kit was chosen while this one was on its way.
        if (saved.kit !== id) return;
        this.counts = variantCounts(map, def.bank);
        bank = machineBank(map, def.bank, saved.variants[id]);
        this.render();
      } else bank = localBank(id === 'classic' ? 'classic' : 'wood', document.baseURI);
      await audio.useKit(def, bank);
      if (saved.kit !== id) return;
      this.live = id;
      if (def.bank) this.machinesDown = false;
      if (!announce) return;
      say('');
      if (!this.host.playing()) audio.preview();
    } catch {
      if (saved.kit !== id) return;
      say('');
      toast(def.bank ? `Couldn’t fetch the ${def.name}. It needs the internet.` : `Couldn’t load ${def.name}.`);
      if (def.bank) this.machinesDown = true;
      // Back to what was playing; and if that was this one, to the kit that ships with the app.
      if (id !== 'wood') void this.choose(this.live !== id ? this.live : 'wood', false);
    }
  }

  /** A drum machine has several of most sounds. Pick a fresh one of each. */
  shuffle(): void {
    const { saved } = this.host;
    const id = saved.kit;
    // Nothing to choose between until the machine's samples are known.
    if (!kitDef(id)?.bank || !Object.keys(this.counts).length) return;
    saved.variants[id] = shuffled(this.counts, saved.variants[id]);
    void this.choose(id);
  }
}
