/**
 * Hält den Bildschirm an, solange etwas läuft. Sonst wird das Handy beim Mitlesen dunkel.
 * Ohne Unterstützung im Browser passiert nichts. Es werden keine Daten übertragen oder gespeichert.
 */
const RELEASE_AFTER_MS = 5000;

let wanted = false;
let pending = false;
let lock = null;
let timer = 0;

async function acquire() {
  if (!wanted || lock || pending || document.visibilityState !== "visible" || !navigator.wakeLock) return;
  pending = true;
  try {
    const next = await navigator.wakeLock.request("screen");
    if (wanted) {
      lock = next;
      next.addEventListener("release", () => {
        if (lock === next) lock = null;
      });
    } else next.release();
  } catch {
    /* Energiesparmodus oder nicht erlaubt: Bildschirm verhält sich wie immer. */
  } finally {
    pending = false;
  }
}

/** Zwischen zwei Versen ist kurz Pause; erst nach ein paar Sekunden Stille wieder freigeben. */
export function keepAwake(on) {
  if (on) {
    clearTimeout(timer);
    timer = 0;
    if (wanted) return;
    wanted = true;
    acquire();
  } else if (wanted && !timer) {
    timer = setTimeout(() => {
      timer = 0;
      wanted = false;
      lock?.release();
    }, RELEASE_AFTER_MS);
  }
}

document.addEventListener("visibilitychange", acquire);
