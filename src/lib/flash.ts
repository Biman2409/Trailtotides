// A message for the next page: logging in reloads the site, so what to say waits in the tab.
const KEY = "ttt_flash";

export function flashNext(message: string) {
  try { sessionStorage.setItem(KEY, message); } catch {}
}

export function takeFlash(): string | null {
  try {
    const message = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    return message;
  } catch { return null; }
}
