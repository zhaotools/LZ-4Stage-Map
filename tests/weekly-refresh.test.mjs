import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { hasWeeklyStageChange, refreshWindow, newerSnapshot, validateSnapshot, startWeeklyRefresh } from "../app/lib/weekly-refresh.mjs";

const time = (value) => Date.parse(value);
const settle = () => new Promise((resolve) => setImmediate(resolve));

test("checkpoints follow Monday 10:20 and Saturday 12:20 Beijing, independent of local timezone", () => {
  for (const [now, due, next] of [
    ["2026-09-05T12:19:59+08:00", "2026-08-31T10:20:00+08:00", "2026-09-05T12:20:00+08:00"],
    ["2026-09-05T12:20:00+08:00", "2026-09-05T12:20:00+08:00", "2026-09-07T10:20:00+08:00"],
    ["2026-09-07T10:20:00+08:00", "2026-09-07T10:20:00+08:00", "2026-09-12T12:20:00+08:00"],
    ["2027-01-01T14:00:00+08:00", "2026-12-28T10:20:00+08:00", "2027-01-02T12:20:00+08:00"],
  ]) assert.deepEqual(refreshWindow(time(now)), { due: time(due), next: time(next) });
});

test("only newer valid versions replace cached data; each snapshot is independent", () => {
  const old = { generatedAt: "2026-09-05T06:00:00Z", markets: [] };
  const fresh = { ...old, generatedAt: "2026-09-07T06:00:00Z" };
  assert.equal(newerSnapshot(old, fresh), fresh);
  assert.equal(newerSnapshot(fresh, old), fresh);
  assert.equal(newerSnapshot(fresh, { ...fresh }), fresh);
  assert.equal(newerSnapshot(null, fresh), fresh);
  assert.equal(validateSnapshot(fresh, "markets"), fresh);
  assert.throws(() => validateSnapshot({ generatedAt: "bad", markets: [] }, "markets"));
  assert.throws(() => validateSnapshot(fresh, "matches"));
});

function harness(refresh) {
  let now = time("2026-09-05T11:20:00+08:00");
  let visible = true;
  let online = true;
  let pending;
  const controller = startWeeklyRefresh(refresh, {
    now: () => now, visible: () => visible, online: () => online,
    schedule(fn, delay) { pending = { fn, delay }; return 1; },
    cancel() { pending = null; },
  });
  return { controller, setTime: (value) => { now = time(value); },
    visible: (value) => { visible = value; }, online: (value) => { online = value; },
    timer: () => pending };
}

test("checks on open and at checkpoint, not on every foreground event", async () => {
  let calls = 0;
  const h = harness(async () => { calls++; });
  await settle();
  assert.equal(calls, 1);
  assert.equal(h.timer().delay, 3600000);
  await h.controller.check();
  assert.equal(calls, 1);
  h.setTime("2026-09-05T12:20:00+08:00");
  await h.timer().fn();
  assert.equal(calls, 2);
  assert.equal(h.timer().delay, 46 * 3600000);
  h.controller.stop();
  assert.equal(h.timer(), null);
});

test("missed background/offline checkpoints catch up on return, once", async () => {
  let calls = 0;
  const h = harness(async () => { calls++; });
  await settle();
  h.visible(false);
  h.setTime("2026-09-05T12:20:00+08:00");
  await h.timer().fn();
  assert.equal(calls, 1);
  h.visible(true);
  h.online(false);
  await h.controller.check();
  assert.equal(calls, 1);
  h.online(true);
  await h.controller.check();
  await h.controller.check();
  assert.equal(calls, 2);
  h.controller.stop();
});

test("failed or partial requests retry only on a later event; in-flight calls are deduplicated", async () => {
  let calls = 0;
  let release;
  const h = harness(() => { calls++; return new Promise((resolve) => { release = resolve; }); });
  await h.controller.check();
  assert.equal(calls, 1);
  release(false);
  await settle();
  const retry = h.controller.check();
  assert.equal(calls, 2);
  release(true);
  await retry;
  await h.controller.check();
  assert.equal(calls, 2);
  h.controller.stop();
});

test("page refreshes the protected global and opened member snapshots without polling", async () => {
  const source = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  assert.match(source, /getMemberSnapshot<DashboardMarket>\("global", request\.signal\)/);
  assert.doesNotMatch(source, /dashboard\.json/);
  assert.match(source, /Promise\.allSettled\(jobs\)/);
  for (const event of ["visibilitychange", "pageshow", "online"]) {
    assert.ok(source.includes(`addEventListener("${event}"`));
    assert.ok(source.includes(`removeEventListener("${event}"`));
  }
  assert.doesNotMatch(source, /location\.reload|setInterval/);
});

test("a request crossing a checkpoint does not consume the new checkpoint", async () => {
  let calls = 0;
  let release;
  const h = harness(() => { calls++; return new Promise((resolve) => { release = resolve; }); });
  h.setTime("2026-09-05T12:20:00+08:00");
  await h.timer().fn();
  assert.equal(calls, 1);
  release(true);
  await settle();
  assert.equal(calls, 2);
  h.controller.stop();
  release(true);
  await settle();
  await h.controller.check();
  assert.equal(calls, 2);
  assert.equal(h.timer(), null);
});

test("installed map updates once per newer release and preserves the launch URL", async () => {
  const { upgradeUrl } = await import("../pages-site/mobile/release.mjs");
  const href = "https://example.org/LZ-4Stage-Map/mobile/?source=home#map";
  const next = upgradeUrl(href, 100, 101);
  assert.equal(next, href.replace("home", "home&appRelease=101"));
  for (const version of [99, 100, 0, NaN, Infinity]) assert.equal(upgradeUrl(href, 100, version), undefined);
  assert.equal(upgradeUrl(next, 100, 101), undefined);
  assert.equal(upgradeUrl(next, 101, 102), next.replace("101", "102"));
});

test("change dot requires two consecutive confirmed weeks and expires at the next market refresh", () => {
  const previous = { date: "2026-12-18", stage: 4 };
  const latest = { date: "2026-12-24", stage: 2, weeks: 1 };
  const asset = { stage: "S2", weeks: 1, stageAsOf: latest.date, weeklyChart: { points: [previous, latest] } };
  const now = time("2027-01-02T12:19:59+08:00");
  assert.equal(hasWeeklyStageChange(asset, now), true);
  assert.equal(hasWeeklyStageChange(asset, now + 1000), false);
  for (const changes of [{ weeks: 2 }, { cryptoFreshness: "pending" }, { stage: "S1" },
    { weeklyChart: { points: [latest] } }, { weeklyChart: { points: [{ ...previous, stage: 2 }, latest] } },
    { weeklyChart: { points: [{ ...previous, date: "2026-12-11" }, latest] } }]) {
    assert.equal(hasWeeklyStageChange({ ...asset, ...changes }, now), false);
  }
  const crypto = { ...asset, region: "加密", stageAsOf: "2026-12-21",
    weeklyChart: { points: [previous, { ...latest, date: "2026-12-21" }] } };
  assert.equal(hasWeeklyStageChange(crypto, now + 1000), true);
  assert.equal(hasWeeklyStageChange(crypto, time("2027-01-04T10:20:00+08:00")), false);
});
