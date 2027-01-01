const DAY = 86400000;
const WEEK = 7 * DAY;

// Fixed weekly checkpoints after the two publication chains finish:
// Monday 10:20 Beijing (02:20 UTC) and Saturday 12:20 Beijing (04:20 UTC).
const cryptoSlot = { day: 1, hour: 2 };
const traditionalSlot = { day: 6, hour: 4 };

export function refreshWindow(now = Date.now()) {
  const date = new Date(now);
  const slots = [cryptoSlot, traditionalSlot].map(({ day, hour }) => {
    const slot = new Date(now);
    slot.setUTCDate(date.getUTCDate() - (date.getUTCDay() - day + 7) % 7);
    slot.setUTCHours(hour, 20, 0, 0);
    return +slot > now ? +slot - WEEK : +slot;
  });
  return { due: Math.max(...slots), next: Math.min(...slots.map((slot) => slot + WEEK)) };
}

export function newerSnapshot(current, incoming) {
  return Date.parse(incoming?.generatedAt) > Date.parse(current?.generatedAt ?? "1970-01-01") ? incoming : current;
}

export function validateSnapshot(snapshot, listKey) {
  if (!snapshot || !Number.isFinite(Date.parse(snapshot.generatedAt)) || !Array.isArray(snapshot[listKey])) {
    throw new Error("Invalid data snapshot");
  }
  return snapshot;
}

// One timer for the next weekly checkpoint; no interval polling or background fetches.
export function startWeeklyRefresh(refresh, {
  now = Date.now, visible = () => !document.hidden,
  online = () => navigator.onLine !== false,
  schedule = setTimeout, cancel = clearTimeout,
} = {}) {
  let completed = null;
  let running = false;
  let stopped = false;
  let timer;
  const check = async () => {
    const { due } = refreshWindow(now());
    if (stopped || running || !visible() || !online() || completed === due) return;
    running = true;
    try {
      // Mark the checkpoint at request start; crossing another checkpoint requires a new check.
      if (await refresh() !== false && !stopped) completed = due;
    } catch {
      // Keep old data. A later foreground / online event can retry.
    } finally {
      running = false;
      if (!stopped && completed === due && refreshWindow(now()).due !== due) void check();
    }
  };
  const arm = () => {
    if (stopped) return;
    timer = schedule(async () => {
      await check();
      arm();
    }, Math.max(1, refreshWindow(now()).next - now()));
  };
  arm();
  void check();
  return {
    check,
    stop() { stopped = true; cancel(timer); },
  };
}

// Use the completed trading week, including holiday-shortened weeks.
function monday(date) {
  const d = new Date(date);
  return d.getTime() - (d.getUTCDay() + 6) % 7 * DAY;
}

export function hasWeeklyStageChange(asset, now = Date.now()) {
  if (asset?.weeks !== 1 || ["pending", "unavailable"].includes(asset.cryptoFreshness)) return false;
  const points = asset.weeklyChart?.points;
  const latest = points?.at(-1);
  const previous = points?.at(-2);
  if (!previous || !latest || latest.date !== asset.stageAsOf || latest.weeks !== 1 ||
      ![1, 2, 3, 4].includes(previous.stage) || ![1, 2, 3, 4].includes(latest.stage) ||
      asset.stage !== "S" + latest.stage || previous.stage === latest.stage) return false;
  const start = monday(latest.date);
  if (start - monday(previous.date) !== WEEK) return false;
  const crypto = asset.region === "加密" || asset.exchange === "CRYPTO" || asset.exchange === "BINANCE";
  const slot = crypto ? cryptoSlot : traditionalSlot;
  const expires = start + WEEK + (crypto ? 7 : 5) * DAY + (slot.hour * 60 + 20) * 60000;
  return Date.parse(latest.date) <= now && now < expires;
}
