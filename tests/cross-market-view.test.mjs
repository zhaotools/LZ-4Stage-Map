import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { ratioAssets, ratioRows } from "../pages-site/mobile/ratios.mjs";

const pageSource = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
const cssSource = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
const quadrantSource = await readFile(new URL("../app/lib/market-quadrant-image.mjs", import.meta.url), "utf8");

test("cross-market view renders six groups and relative-strength details", () => {
  for (const label of ["股市与贵金属", "商品与资源", "比特币与科技", "加密与贵金属", "美股行业", "区域市场对比"]) {
    assert.match(pageSource, new RegExp(label));
    assert.match(quadrantSource, new RegExp(label));
  }
  assert.match(pageSource, /近13周相对收益/);
  assert.match(pageSource, /绝对阶段/);
  assert.match(pageSource, /mapKicker: "ASSET ROTATION", mapTitle: "资产轮动"/);
  assert.match(pageSource, /相对强弱与轮动趋势/);
  assert.match(pageSource, /比率上升表示分子跑赢分母，不代表分子资产一定上涨/);
  assert.match(quadrantSource, /相对比率/);
  assert.match(cssSource, /\.view-crossMarket \.map-tiles \{[^}]*repeat\(2, minmax\(0, 1fr\)\)/);
});

test("both clients share the rotation list", async () => {
  const layout = await readFile(new URL("../app/lib/market-layout.ts", import.meta.url), "utf8");
  const codes = JSON.parse(layout.match(/crossMarket: (\[[^\]]+\])/)[1]);
  assert.deepEqual(codes, ["NDX-GLD", "SPX-SLV", "SPX-GLD", "SLV-GLD", "USO-GLD", "COPPER-GOLD", "GDX-GLD", "BTC-NDX", "BTC-SOXX", "BTC-XAU", "BTC-XAG", "ETH-BTC", "SOXX-SPX", "XLE-SPX", "ASHR-SPX", "KTEC-NDX"]);
  assert.doesNotMatch(pageSource, /crossMarket: \["BTC/);
});

test("installed phone accepts changed baskets and groups only the received ratios", () => {
  const item = { region: "金银", stage: "S2", momentum: 0, stageAsOf: "2026-12-24", weeks: 2 };
  const snapshot = {viewKey: "crossMarket", markets: ["BTC-XAU", "BTC-XAG"].map(code => ({...item, code}))};
  assert.deepEqual(ratioRows(ratioAssets(snapshot)), [2]);
  snapshot.markets.unshift({...item, code: "NEW-GLD", region: "新组"});
  assert.deepEqual(ratioRows(ratioAssets(snapshot)), [1, 2]);
  assert.deepEqual(ratioRows(Array(6).fill(item)), [4, 2]);
  assert.throws(() => ratioAssets({...snapshot, markets: []}));
  assert.throws(() => ratioAssets({...snapshot, viewKey: "global"}));
  assert.throws(() => ratioAssets({...snapshot, markets: [snapshot.markets[0], snapshot.markets[0]]}));
});

test("ratio tiles leave column spans to responsive CSS", () => {
  assert.match(pageSource, /!ratioLayout && \{ gridColumn:/);
  assert.match(cssSource, /\.map-加密与贵金属 [^{]+\{ grid-template-columns: repeat\(3,/);
  assert.match(cssSource, /\.map-加密与贵金属 [^{]+> :last-child \{ grid-column: auto/);
});
