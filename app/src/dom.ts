// Two small helpers for writing the page.

/** An element that is always on the page. One that is missing is a mistake in the markup, and says which. */
export const $ = <T extends HTMLElement = HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`No element with the id "${id}"`);
  return el as T;
};

/** Text made safe to put inside HTML. */
export const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
