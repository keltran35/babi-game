export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text = '', parent?: HTMLElement) => {
  const n = document.createElement(tag);
  n.className = cls;
  n.textContent = text;
  parent?.append(n);
  return n;
};

// Storage throws when the browser blocks site data; the game must still run.
export function loadPref(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function savePref(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Not remembered, nothing else to do.
  }
}
