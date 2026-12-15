// Full screen, where the browser can (not iPhone Safari: there, Add to Home Screen does the same).

import { ICON } from './icons';

type Webkit = { webkitFullscreenElement?: Element; webkitFullscreenEnabled?: boolean; webkitExitFullscreen?: () => void };
type WebkitEl = { webkitRequestFullscreen?: () => void };

function isFull(): boolean {
  return !!(document.fullscreenElement ?? (document as unknown as Webkit).webkitFullscreenElement);
}

/** Into full screen, or out of it. `refused` is called if the browser says no. */
export function toggleFull(refused: () => void): void {
  const d = document as unknown as Webkit;
  const el = document.documentElement;
  if (isFull()) {
    if (document.exitFullscreen) void document.exitFullscreen().catch(() => {});
    else d.webkitExitFullscreen?.();
  } else if (el.requestFullscreen) {
    void el.requestFullscreen({ navigationUI: 'hide' }).catch(refused);
  } else (el as unknown as WebkitEl).webkitRequestFullscreen?.();
}

/** Every full-screen button on the page (class `full`): hidden where the browser can't, and showing which way it goes. */
function renderFull(): void {
  const can = document.fullscreenEnabled || !!(document as unknown as Webkit).webkitFullscreenEnabled;
  const on = isFull();
  for (const b of document.querySelectorAll<HTMLButtonElement>('.full')) {
    b.hidden = !can;
    if (b.classList.contains('icon')) {
      b.innerHTML = on ? ICON.fit : ICON.full;
      b.title = on ? 'Leave full screen' : 'Full screen';
    } else b.textContent = on ? 'Fit' : 'Full';
    b.setAttribute('aria-label', on ? 'Leave full screen' : 'Full screen');
  }
}

/** Keep the buttons right from now on. */
export function watchFull(): void {
  document.addEventListener('fullscreenchange', renderFull);
  document.addEventListener('webkitfullscreenchange', renderFull);
  renderFull();
}
