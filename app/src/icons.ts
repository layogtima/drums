// Every icon the app draws, as inline SVG. Line icons take the text colour (see .ico in style.css);
// play and stop are solid, and sit on the play button's drop of paint.

export const ICON = {
  wide: '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M9.5 1.5h5v5M14.5 1.5 9 7M6.5 14.5h-5v-5M1.5 14.5 7 9"/></svg>',
  narrow: '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M14.5 6.5h-5v-5M9.5 6.5 15 1M1.5 9.5h5v5M6.5 9.5 1 15"/></svg>',
  full: '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 5.5v-4h4M10.5 1.5h4v4M14.5 10.5v4h-4M5.5 14.5h-4v-4"/></svg>',
  fit: '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 1.5v4h-4M14.5 5.5h-4v-4M10.5 14.5v-4h4M1.5 10.5h4v4"/></svg>',
  viz: '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="2.4"/><circle cx="8" cy="8" r="5.2" stroke-dasharray="1.6 1.6"/><path d="M8 .8v1.4M8 13.8v1.4M.8 8h1.4M13.8 8h1.4"/></svg>',
  midi: '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5"/><circle cx="4.6" cy="8" r=".7"/><circle cx="11.4" cy="8" r=".7"/><circle cx="5.6" cy="5.2" r=".7"/><circle cx="10.4" cy="5.2" r=".7"/><circle cx="8" cy="4.2" r=".7"/><path d="M7 12.2h2"/></svg>',
  labels:
    '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M1.8 8.6V2.4a.6.6 0 0 1 .6-.6h6.2l5.6 5.6a.9.9 0 0 1 0 1.3l-4.9 4.9a.9.9 0 0 1-1.3 0z"/><circle cx="5" cy="5" r="1.1"/></svg>',
  mic: '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><rect x="5.7" y="1.3" width="4.6" height="8" rx="2.3"/><path d="M3 7.4a5 5 0 0 0 10 0M8 12.4v2.3"/></svg>',
  eye: '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M1 8s2.6-4.6 7-4.6S15 8 15 8s-2.6 4.6-7 4.6S1 8 1 8z"/><circle cx="8" cy="8" r="2.1"/></svg>',
  eyeOff:
    '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M1 8s2.6-4.6 7-4.6S15 8 15 8s-2.6 4.6-7 4.6S1 8 1 8z"/><circle cx="8" cy="8" r="2.1"/><path d="M2.2 13.8 13.8 2.2"/></svg>',
  tick: '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 8.6l3.6 3.6 7.4-8.4"/></svg>',
  pencil:
    '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 14l.8-3.4 8.4-8.4a1 1 0 0 1 1.4 0l1.2 1.2a1 1 0 0 1 0 1.4L5.4 13.2zM9.8 3.6l2.6 2.6"/></svg>',
  line: '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 5h13M1.5 8h13M1.5 11h13" opacity=".4"/><path d="M8 1.5v13"/></svg>',
  shuffle:
    '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 4.5h3c3 0 4 7 7 7h3M12.5 9.5l2 2-2 2M1.5 11.5h3c1.2 0 2-1 2.7-2.3M9 6.5c.7-1.2 1.5-2 2.5-2h3M12.5 2.5l2 2-2 2"/></svg>',
};

export const ICON_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
export const ICON_STOP = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="6.5" width="11" height="11" rx="1"/></svg>';
