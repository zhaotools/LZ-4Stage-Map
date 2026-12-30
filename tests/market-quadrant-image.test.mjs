import assert from "node:assert/strict";
import test from "node:test";

import {
  buildMarketQuadrantModel,
  buildStageDistributionModel,
  downloadMarketQuadrantImage,
  layoutMarketQuadrantLabels,
} from "../app/lib/market-quadrant-image.mjs";

const markets = [
  { code: "000300.SH", shortCode: "000300", name: "沪深300指数", region: "A股", stage: "S4", subStage: "S4", weeks: 6, stageAsOf: "2026-10-23" },
  { code: "000984.SH", shortCode: "000984", name: "沪深300等权", region: "A股", stage: "S4", subStage: "S4", weeks: 14, stageAsOf: "2026-10-23" },
  { code: "931865.CSI", shortCode: "半导体", name: "中证全指半导体", region: "A股", stage: "S2", subStage: "S2B", weeks: 64, stageAsOf: "2026-10-23" },
  { code: "930651.CSI", shortCode: "计算机", name: "中证计算机主题", region: "A股", stage: "S1", subStage: "S1", weeks: 8, stageAsOf: "2026-10-23" },
];

test("quadrant model maps duration to X, stages to Y and preserves page groups", () => {
  const model = buildMarketQuadrantModel(markets, "chinaIndices", "A股市场", "阶段数据截至：2026-10-23");

  assert.equal(model.title, "A股市场4个资产阶段象限图");
  assert.equal(model.subtitle, "X轴：主阶段持续时间（周）｜Y轴：当前阶段（S1–S4）");
  assert.equal(model.fileDate, "2026-10-23");
  assert.deepEqual(model.groups.map(({ label, count }) => [label, count]), [["市场", 2], ["行业", 2]]);
  assert.equal(model.points.find((point) => point.code === "931865.CSI")?.stageValue, 2);
  assert.equal(model.points.find((point) => point.code === "931865.CSI")?.weeks, 64);
  assert.match(model.points.find((point) => point.code === "931865.CSI")?.label || "", /S2B｜64周/);
  assert.equal(model.xAxis.max, 70);
  assert.deepEqual(model.xAxis.ticks, [0, 10, 20, 30, 40, 50, 60, 70]);
  assert.deepEqual(model.stages.map((stage) => stage.stage), ["S4", "S3", "S2", "S1"]);
  assert.deepEqual(model.stages.map((stage) => stage.axisLabel), ["下降期", "观察期", "发展期", "早期"]);
});

test("download distribution follows the clockwise S1–S4 order and sorts long stages by duration", () => {
  const distribution = buildStageDistributionModel([
    { code: "s4-long", name: "长期下降", region: "美股", stage: "S4", subStage: "S4B", weeks: 42, stageAsOf: "2026-11-28" },
    { code: "s2", name: "上升资产", region: "加密", stage: "S2", subStage: "S2", weeks: 3, stageAsOf: "2026-11-30" },
    { code: "s4-short", name: "新近下降", region: "美股", stage: "S4", subStage: "S4A", weeks: 1, stageAsOf: "2026-11-28" },
    { code: "s3", name: "观察资产", region: "欧股", stage: "S3", subStage: "S3", weeks: 9, stageAsOf: "2026-11-28" },
  ], "global", "全球市场", "阶段数据截至：传统市场 2026-11-28｜加密市场 2026-11-30");

  assert.equal(distribution.title, "全球市场资产阶段分布");
  assert.deepEqual(distribution.cards.map((card) => card.stage), ["S1", "S2", "S4", "S3"]);
  assert.deepEqual(distribution.cards.map((card) => card.assets.length), [0, 1, 2, 1]);
  assert.deepEqual(distribution.cards[2].assets.map((asset) => asset.weeks), [1, 42]);
  assert.equal(distribution.summary, "4 项资产中，2 项处于 S4 下降期，占 50.0%");
  assert.equal(distribution.date, "2026.11.28");
  assert.equal(distribution.fileDate, "2026-11-28");
  assert.equal(distribution.dataDateLabel, "数据截至  传统市场 2026.11.28  /  加密市场 2026.11.30");
});

test("crypto-only exports keep their own latest date when no traditional market date exists", () => {
  const distribution = buildStageDistributionModel([
    { code: "BTC-USD", shortCode: "BTC", region: "加密", stage: "S4", subStage: "S4", weeks: 2, stageAsOf: "2026-11-30" },
  ], "crypto7", "加密市场", "阶段数据截至：2026-11-30");
  assert.equal(distribution.date, "2026.11.30");
  assert.equal(distribution.fileDate, "2026-11-30");
});

test("Nasdaq 100 uses its market name instead of the NDX short code", () => {
  const model = buildMarketQuadrantModel([
    { code: "GSPC.INDEX", shortCode: "SPX", name: "标普500指数", region: "美股", stage: "S2", subStage: "S2-", weeks: 27, stageAsOf: "2026-10-23" },
    { code: "NDQ", shortCode: "NDX", name: "纳斯达克100指数", region: "美股", stage: "S2", subStage: "S2-", weeks: 27, stageAsOf: "2026-10-23" },
  ], "global", "全球市场", "阶段数据截至：2026-10-23");

  assert.match(model.points.find((point) => point.code === "GSPC.INDEX")?.label || "", /^标普500指数｜/u);
  assert.match(model.points.find((point) => point.code === "NDQ")?.label || "", /^纳斯达克100指数｜/u);
  assert.doesNotMatch(model.points.find((point) => point.code === "NDQ")?.label || "", /^NDX｜/u);
});

test("cross-market quadrant labels use ratio names and fit their frames", () => {
  const ratios = [
    ["BTC-SOXX", "BTC/SOXX", "比特币 / 美国半导体", "S4", "S4B-", 61, "比特币与科技"],
    ["BTC-NDX", "BTC/NDX", "比特币 / 纳斯达克100", "S1", "S1", 4, "比特币与科技"],
    ["SOXX-SPX", "SOXX/SPX", "美国半导体 / 标普500", "S2", "S2B-", 58, "美股行业"],
    ["XLE-SPX", "XLE/SPX", "能源板块 / 标普500", "S4", "S4-", 4, "美股行业"],
    ["ASHR-SPX", "ASHR/SPX", "沪深300 / 标普500", "S4", "S4", 15, "区域市场对比"],
    ["KTEC-NDX", "KTEC/NDX", "恒生科技 / 纳斯达克100", "S4", "S4B", 60, "区域市场对比"],
    ["BTC-XAU", "BTC/XAU", "比特币 / 现货黄金", "S2", "S2", 9, "比特币与贵金属"],
    ["SPX-GLD", "SPX/GLD", "标普500 / 黄金ETF", "S4", "S4", 24, "股市与贵金属"],
  ].map(([code, shortCode, name, stage, subStage, weeks, region]) => ({ code, shortCode, name, stage, subStage, weeks, region, stageAsOf: "2026-10-30" }));
  const model = buildMarketQuadrantModel(ratios, "crossMarket", "跨市场相对趋势", "阶段数据截至：2026-10-30");
  const plot = { x: 154, y: 50, width: 1376, height: 760, bandHeight: 190 };
  const measureText = (label) => ({ width: Array.from(label).reduce((width, character) => width + (/^[\x20-\x7E]$/u.test(character) ? 11.5 : 18), 0) });
  const laidOut = layoutMarketQuadrantLabels(model.points.map((point) => ({
    ...point,
    pixelX: plot.x + point.weeks / model.xAxis.max * plot.width,
    pixelY: plot.y + (4.5 - point.yValue) / 4 * plot.height,
  })), plot, measureText);

  for (const [index, point] of laidOut.entries()) {
    const ratio = ratios[index];
    assert.equal(point.name, ratio.name);
    assert.ok(point.label.startsWith(`${ratio.name}｜`), point.label);
    assert.ok(point.labelBox.width >= measureText(point.label).width + 26, point.label);
    assert.ok(point.labelBox.x >= plot.x + 6);
    assert.ok(point.labelBox.x + point.labelBox.width <= plot.x + plot.width - 6);
    for (const other of laidOut.slice(index + 1)) {
      const left = point.labelBox;
      const right = other.labelBox;
      const overlaps = left.x < right.x + right.width + 7
        && left.x + left.width + 7 > right.x
        && left.y < right.y + right.height + 7
        && left.y + left.height + 7 > right.y;
      assert.equal(overlaps, false, `${point.code} overlaps ${other.code}`);
    }
  }
});

test("dense assets in one stage receive non-overlapping labels", () => {
  const plot = { x: 154, y: 168, width: 1376, height: 760, bandHeight: 190 };
  const weeks = [1, 6, 8, 10, 10, 10, 14, 14, 14, 15, 15, 20, 34, 43];
  const points = weeks.map((week, index) => ({
    code: `dense-${index}`,
    label: `密集资产${index + 1}｜S4｜${week}周`,
    stageValue: 4,
    pixelX: plot.x + week / 70 * plot.width,
    pixelY: plot.y + 95 + ((index % 5) - 2) * 9,
  }));
  const laidOut = layoutMarketQuadrantLabels(points, plot, (text) => ({ width: Array.from(text).length * 18 }));

  for (let index = 0; index < laidOut.length; index += 1) {
    const box = laidOut[index].labelBox;
    assert.ok(box.x >= plot.x + 6);
    assert.ok(box.x + box.width <= plot.x + plot.width - 6);
    assert.ok(box.y >= plot.y + 6);
    assert.ok(box.y + box.height <= plot.y + plot.bandHeight - 6);
    for (let otherIndex = index + 1; otherIndex < laidOut.length; otherIndex += 1) {
      const other = laidOut[otherIndex].labelBox;
      const overlaps = box.x < other.x + other.width + 7
        && box.x + box.width + 7 > other.x
        && box.y < other.y + other.height + 7
        && box.y + box.height + 7 > other.y;
      assert.equal(overlaps, false, `${laidOut[index].code} overlaps ${laidOut[otherIndex].code}`);
    }
  }
});

test("quadrant download paints the four-stage distribution as a 2K PNG", async () => {
  let clicked = false;
  let downloadedAs = "";
  let revoked = "";
  let exportScale = 0;
  const paintedText = [];
  const context = {
    beginPath() {}, moveTo() {}, lineTo() {}, arcTo() {}, closePath() {}, fill() {}, stroke() {}, fillRect() {}, arc() {},
    save() {}, restore() {}, translate() {}, rotate() {}, setLineDash() {}, scale(value) { exportScale = value; },
    fillText(text, x, y) { paintedText.push({ text, x, y }); },
    measureText(text) { return { width: Array.from(text).length * 18 }; },
    createLinearGradient() { return { addColorStop() {} }; },
  };
  const canvas = {
    width: 0,
    height: 0,
    getContext() { return context; },
    toBlob(callback) { callback(new Blob(["png"], { type: "image/png" })); },
  };
  const originalDocument = globalThis.document;
  const originalWindow = globalThis.window;
  const originalCreateObjectUrl = URL.createObjectURL;
  const originalRevokeObjectUrl = URL.revokeObjectURL;

  globalThis.document = {
    fonts: { ready: Promise.resolve() },
    createElement(tag) {
      if (tag === "canvas") return canvas;
      return { href: "", rel: "", remove() {}, click() { clicked = true; downloadedAs = this.download; } };
    },
    body: { appendChild() {} },
  };
  globalThis.window = { setTimeout(callback) { callback(); } };
  URL.createObjectURL = () => "blob:quadrant-image";
  URL.revokeObjectURL = (url) => { revoked = url; };

  try {
    const fileName = await downloadMarketQuadrantImage(markets, "chinaIndices", "A股市场", "阶段数据截至：2026-10-23");
    assert.equal(clicked, true);
    assert.equal(downloadedAs, fileName);
    assert.equal(revoked, "blob:quadrant-image");
    assert.match(fileName, /^LZ-4Stage-Map-A股市场-阶段象限图-2026-10-23\.png$/u);
    assert.equal(canvas.width, 2560);
    assert.equal(canvas.height, 1920);
    assert.equal(exportScale, 1.6);
    assert.equal(canvas.width / canvas.height, 4 / 3);
    const texts = paintedText.map(({ text }) => text);
    assert.ok(texts.includes("A股市场资产阶段分布"));
    assert.ok(texts.includes("4 项资产中，2 项处于 S4 下降期，占 50.0%"));
    assert.ok(texts.includes("本期无资产处于 S3"));
    assert.ok(texts.includes("沪深300指数"));
    assert.ok(texts.includes("数据截至  2026.10.23"));
    assert.ok(texts.includes("周数为当前主阶段持续时间"));
    const stageHeadings = paintedText.filter(({ text, y }) => ["S1", "S2", "S3", "S4"].includes(text) && [319, 744].includes(y));
    assert.deepEqual(stageHeadings.map(({ text }) => text), ["S1", "S2", "S4", "S3"]);
    assert.ok(stageHeadings[2].x < stageHeadings[3].x, "S4 is bottom left, S3 is bottom right");
  } finally {
    globalThis.document = originalDocument;
    globalThis.window = originalWindow;
    URL.createObjectURL = originalCreateObjectUrl;
    URL.revokeObjectURL = originalRevokeObjectUrl;
  }
});
