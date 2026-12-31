// The installed app may resume an old document even after market data refreshes.
const releaseOf = doc => Number(doc.querySelector('meta[name="mobile-release"]')?.content);
let checking = false;

export function upgradeUrl(href, current, latest) {
  const url = new URL(href);
  if (!Number.isSafeInteger(current) || current <= 0 || !Number.isSafeInteger(latest) || latest <= current) return;
  // A stale response after navigation must not cause an endless reload.
  if (Number(url.searchParams.get("appRelease")) >= latest) return;
  url.searchParams.set("appRelease", String(latest));
  return url.href;
}

export async function checkRelease(signal) {
  const current = releaseOf(document);
  if (!current || checking) return;
  checking = true;
  try {
    const url = new URL("./", location.href);
    url.searchParams.set("checkRelease", String(Date.now()));
    const response = await fetch(url, { cache: "no-store", signal, redirect: "error" });
    if (!response.ok) return;
    const page = new DOMParser().parseFromString(await response.text(), "text/html");
    const next = upgradeUrl(location.href, current, releaseOf(page));
    if (next && !signal.aborted && !document.hidden && !document.querySelector(".gate form")) {
      location.replace(next);
    }
  } catch {
    // Keep the open map available when offline or during deployment.
  } finally {
    checking = false;
  }
}
