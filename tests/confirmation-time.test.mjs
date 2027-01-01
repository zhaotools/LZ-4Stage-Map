import assert from "node:assert/strict";
import test from "node:test";

import {
  confirmationDateFor,
  globalConfirmationDates,
  confirmationTimeForTradingDate,
  latestConfirmationDate,
  stageConfirmationTimeFor,
} from "../app/lib/confirmation-time.mjs";

const market = (region, exchange, overrides = {}) => ({ region, exchange, stageAsOf: "2026-08-28", weeks: 1, ...overrides });

test("converts each market weekly close to Beijing time", () => {
  assert.equal(confirmationTimeForTradingDate(market("美股", "NYSE")), "2026-08-29 04:00 UTC+8");
  assert.equal(confirmationTimeForTradingDate(market("美股", "NYSE", { stageAsOf: "2026-12-18" })), "2026-12-19 05:00 UTC+8");
  assert.equal(confirmationTimeForTradingDate(market("A股", "SSE")), "2026-08-28 15:00 UTC+8");
  assert.equal(confirmationTimeForTradingDate(market("港股", "HKEX")), "2026-08-28 16:00 UTC+8");
  assert.equal(confirmationTimeForTradingDate(market("日韩股市", "OSE")), "2026-08-28 14:30 UTC+8");
  assert.equal(confirmationTimeForTradingDate(market("日韩股市", "KRX")), "2026-08-28 14:30 UTC+8");
  assert.equal(confirmationTimeForTradingDate(market("欧股", "STOXX")), "2026-08-28 23:30 UTC+8");
  assert.equal(confirmationTimeForTradingDate(market("欧股", "STOXX", { stageAsOf: "2026-12-18" })), "2026-12-19 00:30 UTC+8");
  assert.equal(confirmationTimeForTradingDate(market("大宗·宏观", "COMEX")), "2026-08-29 05:00 UTC+8");
  assert.equal(confirmationTimeForTradingDate(market("大宗·宏观", "CBOT")), "2026-08-29 02:20 UTC+8");
  assert.equal(confirmationTimeForTradingDate(market("加密", "CRYPTO", { stageAsOf: "2026-08-24" })), "2026-08-31 08:00 UTC+8");
});

test("uses Beijing dates for stage start and page confirmation", () => {
  const us = market("美股", "NYSE", { weeks: 19 });
  const china = market("A股", "SSE");
  const crypto = market("加密", "CRYPTO", { stageAsOf: "2026-08-24" });
  assert.equal(stageConfirmationTimeFor(us), "2026-04-25 04:00 UTC+8");
  assert.equal(confirmationDateFor(us), "2026-08-29");
  assert.equal(latestConfirmationDate([china, us, crypto], { excludeCrypto: true }), "2026-08-29");
  assert.equal(latestConfirmationDate([china, us, crypto]), "2026-08-31");
});

test("global header separates traditional and crypto confirmation dates from generation time", () => {
  const assets = [
    market("美股", "NYSE", { stageAsOf: "2026-09-04" }),
    market("A股", "SSE", { stageAsOf: "2026-09-04" }),
    market("加密", "CRYPTO", { stageAsOf: "2026-08-31", generatedAt: "2026-09-07T02:58:57Z" }),
  ];
  assert.deepEqual(globalConfirmationDates(assets), { traditional: "09-05", crypto: "09-07" });
  assert.deepEqual(globalConfirmationDates(assets.slice(0, 2)), { traditional: "09-05", crypto: "—" });
  assert.deepEqual(globalConfirmationDates([{ ...assets[2], cryptoFreshness: "unavailable" }]), { traditional: "—", crypto: "—" });
});

test("uses the actual first confirmed bar across a missing holiday week", () => {
  const asset = market("A股", "SSE", { stageAsOf: "2026-10-09", weeks: 2, weeklyChart: { start: "2026-09-25" } });
  assert.equal(stageConfirmationTimeFor(asset), "2026-09-25 15:00 UTC+8");
});
