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

/**
 * Installed as an app (the Android app from Google Play, or added to a home screen), there is no browser
 * around the page to hide, and asking for full screen only makes Chrome flash the address on the way in.
 * The Android app says so once, in the referrer of the first page it opens; it is remembered for the visit.
 */
function installed(): boolean {
  try {
    if (document.referrer.startsWith('android-app://')) sessionStorage.setItem('installed', '1');
    if (sessionStorage.getItem('installed')) return true;
  } catch {
    /* storage refused: go by the display mode alone */
  }
  return matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
}

/** Every full-screen button on the page (class `full`): hidden where the browser can't or there's no need, and showing which way it goes. */
function renderFull(): void {
  const can = (document.fullscreenEnabled || !!(document as unknown as Webkit).webkitFullscreenEnabled) && !installed();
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
