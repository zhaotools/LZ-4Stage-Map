import { watchRows, watchItems } from "../pages-site/mobile/watchlist.mjs";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { STAGE_PRESENTATION } from "../app/lib/stage-presentation.mjs";

const page = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
const component = await readFile(new URL("../app/components/my-scan-page.tsx", import.meta.url), "utf8");
const api = await readFile(new URL("../app/lib/member-api.ts", import.meta.url), "utf8");
const css = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");

test("My Scan is a member-only desktop and mobile page", () => {
  assert.match(page, /type ProtectedPage = MemberView \| "trendRadar" \| "stockRadar" \| "myScan"/);
  assert.match(page, /const requestMyScan = async \(\) => \{[\s\S]*setPendingView\("myScan"\)[\s\S]*loadMyScan\(true\)/);
  assert.match(page, /onClick=\{requestMyScan\}.*自选扫描/);
  assert.match(page, /requestMyScan\(\); \}\}><MousePointerClick.*<span>自选扫描<\/span>/);
  assert.match(page, /const switchToMyScan = \(\) => \{[\s\S]*setMyScanActive\(true\);[\s\S]*scrollPageToTop\(\)/);
  assert.match(page, /<MyScanPage/);
  assert.match(page, /myScanOrderStorageKey/);
  assert.match(page, /applyLocalMyScanOrder/);
  assert.match(page, /code === "PGRST202"/);
});

test("My Scan UI supports exact lookup, four markets, 20 assets and retained results", () => {
  for (const region of ["美股", "A股", "港股", "加密"]) assert.match(component, new RegExp(region));
  assert.doesNotMatch(component, /跟踪自己关心的资产阶段/);
  assert.doesNotMatch(component, /只查询精确代码/);
  assert.doesNotMatch(component, /<label[^>]*>资产代码<\/label>/);
  assert.match(component, /<div className="my-scan-toolbar">[\s\S]*<h2 id="my-scan-title">我的自选资产<\/h2>[\s\S]*className="my-scan-region-tabs"[\s\S]*<form className="my-scan-search"[\s\S]*className="my-scan-count"/);
  assert.match(component, /<h3>资产列表<\/h3>/);
  assert.match(component, /\{assets\.length\}<\/strong><span>\/ 20/);
  assert.match(component, /已达20个上限/);
  assert.match(component, /等待首次计算/);
  assert.match(component, /立即计算/);
  assert.match(component, /本次更新失败，保留上期结果/);
  assert.match(component, /window\.open\(tradingViewChartUrlFor\(result\), "_blank", "noopener,noreferrer"\)/);
  assert.match(component, /role=\{result \? "link" : undefined\}/);
  assert.match(component, /className=\{`my-scan-card \$\{result \? `stage-\$\{result\.stage\.toLowerCase\(\)\} clickable` : "pending"\}/);
  assert.match(component, /<dt>当前阶段<\/dt>[\s\S]*<dt>主阶段持续<\/dt>[\s\S]*<dt>本阶段起始时间<\/dt>[\s\S]*<dt>本周观察<\/dt>[\s\S]*<dt>30周均线：<\/dt><dd style=\{\{ color: maColor \}\}>\{maDirection\} · 近5周 \{result\.momentum\.toFixed\(2\)\}%<\/dd>/);
  assert.match(component, /<dt>主阶段持续<\/dt><dd>\{result\.weeks\}周<\/dd><\/div>\s*<div><dt>本阶段起始时间<\/dt><dd>\{stageConfirmationTimeFor\(result\)\}<\/dd>/);
  assert.match(component, /stageConfirmationTimeFor\(result\)/);
  assert.match(component, /event\.stopPropagation\(\)/);
  assert.doesNotMatch(component, /my-scan-stage-result|my-scan-stage-code|行情确认至/);
  assert.doesNotMatch(component, /RefreshCw/);
  assert.match(component, /const analyzedTotal = assets\.reduce/);
  assert.match(component, /const \[stageFilter, setStageFilter\] = useState/);
  assert.match(component, /使用卡片右上角的箭头调整显示顺序/);
  assert.match(component, /my-scan-order-button/);
  assert.match(component, /前移 \$\{asset\.displayCode\}/);
  assert.match(component, /后移 \$\{asset\.displayCode\}/);
  assert.match(component, /moveAsset\(asset\.assetKey, -1\)/);
  assert.match(component, /moveAsset\(asset\.assetKey, 1\)/);
  assert.match(component, /onReorder\(nextAssets\.map\(\(asset\) => asset\.assetKey\)\)/);
  assert.match(component, /请先显示全部资产后再调整顺序/);
  assert.match(component, /我的扫描四阶段占比分布/);
  assert.match(component, /\{stage\} \{stageSeasons\[stage\]\}/);
  assert.match(component, /Math\.round\(\(stageCounts\[stage\] \/ analyzedTotal\) \* 100\)/);
  assert.match(component, /onClick=\{\(\) => setStageFilter\(selected \? "全部" : stage\)\}/);
  assert.match(component, /color: percent === 100 \? "#fff" : stageColors\[stage\], textShadow: percent === 100 \? "none" : undefined/);
  assert.match(component, /aria-pressed=\{selected\}/);
  assert.match(component, /\{filteredAssets\.map\(\(asset\) =>/);
  assert.match(component, /当前没有\{stageFilter\}资产/);
  assert.match(css, /\.my-scan-grid \{[^}]*grid-template-columns: repeat\(4,/);
  assert.match(css, /\.my-scan-list-head \{[^}]*display: flex;[^}]*align-items: center;/);
  assert.match(css, /\.my-scan-stage-distribution \{[^}]*width: auto;[^}]*min-width: 410px;/);
  assert.match(css, /\.my-scan-card\.clickable:hover, \.my-scan-card\.clickable:focus-visible/);
  assert.match(css, /@media \(max-width: 480px\)[\s\S]*\.my-scan-grid \{ grid-template-columns: 1fr; \}/);
});

test("My Scan API never exposes direct table writes or provider requests in the browser", () => {
  assert.match(api, /functions\.invoke\("lookup-watchlist-asset"/);
  assert.match(api, /functions\.invoke\("scan-watchlist-asset"/);
  assert.match(page, /await addMyScanAsset\(assetKey\);[\s\S]*await scanMyScanAsset\(assetKey\);[\s\S]*await loadMyScan\(true\)/);
  assert.match(api, /rpc\("add_my_scan_asset"/);
  assert.match(api, /rpc\("remove_my_scan_asset"/);
  assert.match(api, /rpc\("get_my_scan_assets"/);
  assert.match(api, /rpc\("reorder_my_scan_assets"/);
  assert.doesNotMatch(component, /yahoo|eastmoney|binance|okx|bybit/i);
  assert.doesNotMatch(api, /service_role|SUPABASE_SECRET/);
});

test("My Scan stage colors match the main map", () => {
  for (const [stage, color] of Object.entries({ S1: "#3f7fd2", S2: "#329b57", S3: "#d68428", S4: "#d0444e" })) {
    assert.equal(STAGE_PRESENTATION[stage].color, color);
    assert.ok(page.includes("= STAGE_PRESENTATION;"));
    assert.ok(component.includes(`${stage}: STAGE_PRESENTATION.${stage}.color`));
    assert.ok(component.includes(`${stage}: STAGE_PRESENTATION.${stage}.season`));
    assert.ok(css.includes(`.my-scan-card.stage-${stage.toLowerCase()} { --my-stage: ${color}; }`));
  }
});

test("watchlist balances all supported sizes without dropping a tile", () => {
  assert.deepEqual(watchRows(0), []);
  for (let count = 1; count <= 20; count++) {
    const rows = watchRows(count);
    assert.equal(rows.reduce((sum, n) => sum + n, 0), count);
    assert.ok(Math.max(...rows) <= 4 && Math.min(...rows) >= 1);
    assert.ok(Math.max(...rows) - Math.min(...rows) <= 1);
  }
  assert.deepEqual(watchRows(17), [4,4,3,3,3]);
  assert.deepEqual(watchRows(20), [4,4,4,4,4]);
});

test("watchlist preserves server order, duplicate display symbols, latest bars and unavailable entries", () => {
  const result = { stage:"S2", weeks:3, momentum:0, stageAsOf:"2026-12-25", weeklyChart:{ points:[{stage:2}] } };
  const items = watchItems([
    { assetKey:"US:BTC", displayCode:"BTC", scanStatus:"fresh", result },
    { assetKey:"CRYPTO:BTC", displayCode:"BTC", scanStatus:"pending", result:null },
    { assetKey:"MAP:XAU", displayCode:"XAU", scanStatus:"error", result },
    { assetKey:"US:A", scanStatus:"error", result:null },
  ]);
  assert.deepEqual(items.map(t => t.key), ["US:BTC","CRYPTO:BTC","MAP:XAU","US:A"]);
  assert.equal(items[0].asset.weeklyChart, result.weeklyChart);
  assert.equal(items[1].asset, null);
  assert.deepEqual(items.map(t => t.status), ["","计算中","上期数据","暂不可用"]);
});

test("US stock nicknames do not leak into other markets", () => {
  const entries = watchItems(["US:NVDA","CRYPTO:NVDA"].map(assetKey =>
    ({ assetKey, displayCode: "NVDA", name: "NVDA", scanStatus: "pending" })));
  assert.deepEqual(entries.map(tile => tile.name), ["英伟达", "NVDA"]);
});
