// Where to go after signing in: a page someone opened before they were signed
// in, such as /activate from `meshly login` (decision 0034). Kept for this tab
// only, through Google's and GitHub's pages too.
const KEY = "meshly-after-signin";

export function rememberNext(path: string) {
  try {
    sessionStorage.setItem(KEY, path);
  } catch {
    // no storage (a private window, say): signing in lands on the home page
  }
}

// peekNext: a path on this site only, never another one.
export function peekNext(): string | null {
  try {
    const p = sessionStorage.getItem(KEY);
    return p && p.startsWith("/") && !p.startsWith("//") ? p : null;
  } catch {
    return null;
  }
}

export function clearNext() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // nothing to clear
  }
}
