export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text = '', parent?: HTMLElement) => {
  const n = document.createElement(tag);
  n.className = cls;
  n.textContent = text;
  parent?.append(n);
  return n;
};

// Storage throws when it is full or the browser blocks site data; the game must still run.
/** What could not be stored: remembered until the page is closed. */
const unsaved = new Map<string, string>();

export function loadPref(key: string): string | null {
  if (unsaved.has(key)) return unsaved.get(key)!;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function savePref(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
    unsaved.delete(key);
  } catch {
    unsaved.set(key, value);
  }
}
