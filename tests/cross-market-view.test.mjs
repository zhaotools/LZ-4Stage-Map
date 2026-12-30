import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const pageSource = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
const cssSource = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
const quadrantSource = await readFile(new URL("../app/lib/market-quadrant-image.mjs", import.meta.url), "utf8");

test("cross-market view renders six groups and relative-strength details", () => {
  for (const label of ["股市与贵金属", "商品与资源", "比特币与科技", "比特币与贵金属", "美股行业", "区域市场对比"]) {
    assert.match(pageSource, new RegExp(label));
    assert.match(quadrantSource, new RegExp(label));
  }
  assert.match(pageSource, /近13周相对收益/);
  assert.match(pageSource, /绝对阶段/);
  assert.match(pageSource, /比率上升表示分子跑赢分母，不代表分子资产一定上涨/);
  assert.match(quadrantSource, /相对比率/);
  assert.match(cssSource, /\.view-crossMarket \.map-tiles \{[^}]*repeat\(2, minmax\(0, 1fr\)\)/);
});

test("both clients share the rotation list", async () => {
  const layout = await readFile(new URL("../app/lib/market-layout.ts", import.meta.url), "utf8");
  const codes = JSON.parse(layout.match(/crossMarket: (\[[^\]]+\])/)[1]);
  assert.deepEqual(codes, ["SPX-GLD", "NDX-GLD", "SPX-SLV", "GLD-SPY", "GLD-SLV", "USO-GLD", "COPPER-GOLD", "GDX-GLD", "BTC-NDX", "BTC-SOXX", "BTC-SMH", "BTC-XAU", "BTC-XAG", "BTC-GLD", "SOXX-SPY", "XLE-SPY", "ASHR-SPY", "KTEC-QQQ"]);
  assert.doesNotMatch(pageSource, /crossMarket: \["BTC/);
});
