// About: the one sheet the app has. It closes the way it opened: it plays its exit, then the dialog
// shuts. Esc, the close button and a tap on the dimmed room outside it all close it the same way.

import { $ } from './dom';

const box = (): HTMLDialogElement => $<HTMLDialogElement>('aboutbox');

export function openAbout(): void {
  box().showModal();
}

export function closeAbout(): void {
  const d = box();
  if (!d.open || d.classList.contains('closing')) return;
  d.classList.add('closing');
  const done = (): void => {
    d.classList.remove('closing');
    d.close();
  };
  d.addEventListener('animationend', done, { once: true });
  // With reduced motion there is no animation to end.
  setTimeout(() => d.open && d.classList.contains('closing') && done(), 400);
}

export function wireAbout(): void {
  const d = box();
  d.addEventListener('cancel', (e) => {
    e.preventDefault();
    closeAbout();
  });
  d.addEventListener('click', (e) => {
    if (e.target !== d) return;
    const r = d.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeAbout();
  });
}
