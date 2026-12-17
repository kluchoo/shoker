// Most do aplikacji Android. Gra działa tam w WebView, a aplikacja wystawia
// obiekt window.ShokerApp. W zwykłej przeglądarce go nie ma i wszystko
// poniżej po prostu nic nie robi.
const native = typeof window !== "undefined" ? window.ShokerApp : undefined;

export const inApp = !!native;

export function appClientId() {
  if (!native) return null;
  try {
    const id = String(native.clientId() || "");
    return /^[0-9a-f-]{36}$/i.test(id) ? id : null;
  } catch (_error) {
    return null;
  }
}

export function appShare(url) {
  if (!native) return false;
  try {
    native.share(String(url || ""));
    return true;
  } catch (_error) {
    return false;
  }
}

export function appOpenPanel() {
  if (!native) return false;
  try {
    native.openPanel();
    return true;
  } catch (_error) {
    return false;
  }
}
