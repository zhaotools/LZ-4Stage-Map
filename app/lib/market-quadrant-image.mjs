import { aiGroups, chinaAiGroups } from "./ai-industry.mjs";
import { STAGE_PRESENTATION } from "./stage-presentation.mjs";

const FONT_FAMILY = '"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", Arial, sans-serif';
const STAGES = ["S1", "S2", "S3", "S4"];
const STAGE_AXIS_LABELS = { S1: "早期", S2: "发展期", S3: "观察期", S4: "下降期" };
const ASSET_NAME_OVERRIDES = new Map([
  ["NDQ", "纳斯达克100指数"],
]);

const GROUPS = {
  aiIndustry: aiGroups.map(({ label }, i) => [label, label, ["#2878df", "#8b5ac8", "#16a0a2", "#df7a24", "#e14655", "#64748b", "#2e9d58"][i]]),
  aiChina: chinaAiGroups.map(({ label }, i) => [label, label, ["#2878df", "#8b5ac8", "#16a0a2", "#df7a24", "#e14655", "#64748b", "#2e9d58"][i]]),
  global: [
    ["美股", "美股", "#e14655"],
    ["A股", "A股", "#2878df"],
    ["港股", "港股", "#8b5ac8"],
    ["日韩股市", "日韩股市", "#16a0a2"],
    ["欧股", "欧股", "#64748b"],
    ["大宗·宏观", "宏观商品", "#df7a24"],
    ["加密", "加密资产", "#2e9d58"],
  ],
  usSelected: [
    ["market", "市场", "#2878df"],
    ["sector", "行业", "#df7a24"],
    ["leaders", "核心资产", "#8b5ac8"],
    ["macro", "宏观", "#64748b"],
  ],
  chinaIndices: [
    ["market", "市场", "#2878df"],
    ["sector", "行业", "#f06423"],
  ],
  hkSelected: [
    ["index", "指数", "#2878df"],
    ["mega", "核心蓝筹", "#8b5ac8"],
    ["sector", "行业代表", "#df7a24"],
  ],
  commodity: [
    ["overall", "商品综合", "#64748b"],
    ["precious", "贵金属", "#c89421"],
    ["industrial", "工业金属", "#2878df"],
    ["energy", "能源", "#e14655"],
    ["agriculture", "农产品", "#2e9d58"],
  ],
  crypto7: [
    ["crypto", "加密资产", "#2e9d58"],
    ["stocks", "美股", "#e14655"],
  ],
  crossMarket: [
    ["股市与贵金属", "股市与贵金属", "#2878df"],
    ["商品与资源", "商品与资源", "#df7a24"],
    ["比特币与科技", "比特币与科技", "#2e9d58"],
    ["比特币与贵金属", "比特币与贵金属", "#008590"],
    ["美股行业", "美股行业", "#c64458"],
    ["区域市场对比", "区域市场对比", "#8b5ac8"],
  ],
};

const US_MARKET = new Set(["GSPC.INDEX", "NDQ", "RSP", "IWM", "VIX"]);
const US_SECTOR = new Set(["SOXX", "XLF", "XLE", "XLV", "XLI", "XLY"]);
const US_LEADERS = new Set(["NVDA", "MSFT", "AAPL", "AMZN", "GOOGL", "META", "TSLA", "BRK.B", "WMT"]);
const CHINA_MARKET = new Set(["000510.SH", "000300.SH", "000905.SH", "000852.SH", "000984.SH", "SZ399006", "000688.SH", "000985.SH"]);
const HK_INDEX = new Set(["HSI", "HSTECH", "HSEWI"]);
const HK_MEGA = new Set(["700.HK", "9988.HK", "5.HK", "1299.HK", "388.HK", "939.HK"]);
const COMMODITY_GROUPS = new Map([
  ["DJP", "overall"],
  ["XAU", "precious"], ["XAG", "precious"],
  ["HG", "industrial"], ["ALI", "industrial"],
  ["CL", "energy"], ["NG", "energy"],
  ["ZC", "agriculture"], ["ZW", "agriculture"], ["ZS", "agriculture"],
]);

function groupIdFor(market, viewKey) {
  if (viewKey === "aiIndustry") return aiGroups.find(g => g.codes.includes(market.code))?.label;
  if (viewKey === "aiChina") return chinaAiGroups.find(g => g.codes.includes(market.code))?.label;
  if (viewKey === "global") return market.region;
  if (viewKey === "usSelected") {
    if (US_MARKET.has(market.code)) return "market";
    if (US_SECTOR.has(market.code)) return "sector";
    if (US_LEADERS.has(market.code)) return "leaders";
    return "macro";
  }
  if (viewKey === "chinaIndices") return CHINA_MARKET.has(market.code) ? "market" : "sector";
  if (viewKey === "hkSelected") {
    if (HK_INDEX.has(market.code)) return "index";
    return HK_MEGA.has(market.code) ? "mega" : "sector";
  }
  if (viewKey === "commodity") return COMMODITY_GROUPS.get(market.code) || "overall";
  if (viewKey === "crypto7") return market.region === "加密" ? "crypto" : "stocks";
  return market.region || "other";
}

function compactAssetName(market, viewKey) {
  if (viewKey === "crossMarket" && market.name?.trim()) return market.name.trim();
  const override = ASSET_NAME_OVERRIDES.get(market.code);
  if (override) return override;
  if (market.region === "加密") return market.shortCode || market.code.replace(/-USD$/u, "");
  const name = String(market.name || "")
    .replace(/（[^）]+）/gu, "")
    .replace(/(?:ETF|交易所交易基金)$/gu, "")
    .trim();
  return name && Array.from(name).length <= 8 ? name : market.shortCode || market.code;
}

function niceAxis(maximum) {
  const max = Math.max(1, maximum);
  const roughStep = max / 5;
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const normalized = roughStep / magnitude;
  const step = (normalized <= 1.5 ? 1 : normalized <= 3 ? 2 : normalized <= 7 ? 5 : 10) * magnitude;
  const axisMax = Math.max(step * 5, Math.ceil(max / step) * step);
  const ticks = [];
  for (let value = 0; value <= axisMax + step / 2; value += step) ticks.push(Number(value.toFixed(8)));
  return { max: axisMax, step, ticks };
}

function reportDate(confirmationLabel, fallback = "") {
  return confirmationLabel.match(/\d{4}-\d{2}-\d{2}/gu)?.at(-1) || fallback;
}

function safeFileName(value) {
  return value.replace(/[\\/:*?"<>|\s]+/gu, "-").replace(/-+/gu, "-").replace(/^-|-$/gu, "");
}

export function buildMarketQuadrantModel(markets, viewKey, marketTitle, confirmationLabel) {
  const validMarkets = markets.filter((market) => STAGES.includes(market.stage)
    && Number.isFinite(Number(market.weeks))
    && market.cryptoFreshness !== "unavailable");
  const definitions = GROUPS[viewKey] || [];
  const definitionMap = new Map(definitions.map(([id, label, color]) => [id, { id, label, color }]));
  const stageSlots = new Map();
  const points = validMarkets.map((market) => {
    const groupId = groupIdFor(market, viewKey);
    const group = definitionMap.get(groupId) || { id: groupId, label: groupId, color: "#64748b" };
    const index = stageSlots.get(market.stage) || 0;
    stageSlots.set(market.stage, index + 1);
    const jitter = [0, 0.1, -0.1, 0.19, -0.19, 0.145, -0.145, 0.05, -0.05][index % 9];
    const weeks = Math.max(0, Math.round(Number(market.weeks)));
    const name = compactAssetName(market, viewKey);
    return {
      code: market.code,
      name,
      shortCode: market.shortCode || market.code,
      stage: market.stage,
      subStage: market.subStage || market.stage,
      stageValue: Number(market.stage.slice(1)),
      yValue: Number(market.stage.slice(1)) + jitter,
      weeks,
      label: `${name}｜${market.subStage || market.stage}｜${weeks}周`,
      groupId: group.id,
      groupLabel: group.label,
      color: group.color,
    };
  });
  const counts = new Map(points.map((point) => [point.groupId, 0]));
  points.forEach((point) => counts.set(point.groupId, (counts.get(point.groupId) || 0) + 1));
  const groups = definitions
    .map(([id, label, color]) => ({ id, label, color, count: counts.get(id) || 0 }))
    .filter((group) => group.count > 0);
  const xAxis = niceAxis(Math.max(0, ...points.map((point) => point.weeks)));
  const fileDate = reportDate(confirmationLabel, validMarkets.map((market) => market.stageAsOf).sort().at(-1) || "");
  return {
    title: `${marketTitle}${points.length}个${viewKey === "crossMarket" ? "相对比率" : "资产"}阶段象限图`,
    subtitle: "X轴：主阶段持续时间（周）｜Y轴：当前阶段（S1–S4）",
    confirmationLabel,
    fileDate,
    points,
    groups,
    xAxis,
    stages: [...STAGES].reverse().map((stage) => ({
      stage,
      value: Number(stage.slice(1)),
      title: STAGE_PRESENTATION[stage].title,
      season: STAGE_PRESENTATION[stage].season,
      axisLabel: STAGE_AXIS_LABELS[stage],
      color: STAGE_PRESENTATION[stage].color,
      background: STAGE_PRESENTATION[stage].background,
    })),
  };
}

function roundRect(context, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + width, y, x + width, y + height, r);
  context.arcTo(x + width, y + height, x, y + height, r);
  context.arcTo(x, y + height, x, y, r);
  context.arcTo(x, y, x + width, y, r);
  context.closePath();
}

function intersects(left, right, padding = 7) {
  return left.x < right.x + right.width + padding
    && left.x + left.width + padding > right.x
    && left.y < right.y + right.height + padding
    && left.y + left.height + padding > right.y;
}

function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value));
}

function overlapArea(left, right, padding = 7) {
  const width = Math.max(0, Math.min(left.x + left.width + padding, right.x + right.width + padding)
    - Math.max(left.x - padding, right.x - padding));
  const height = Math.max(0, Math.min(left.y + left.height + padding, right.y + right.height + padding)
    - Math.max(left.y - padding, right.y - padding));
  return width * height;
}

function placeLabel(point, labelWidth, plot, occupied, markerBoxes) {
  const bandTop = plot.y + (4 - point.stageValue) * plot.bandHeight;
  const bandBottom = bandTop + plot.bandHeight;
  const height = 38;
  const inset = 6;
  const collisionPadding = 7;
  const minX = plot.x + inset;
  const maxX = plot.x + plot.width - labelWidth - inset;
  const minY = bandTop + inset;
  const maxY = bandBottom - height - inset;
  const rowGap = collisionPadding;
  const rowCount = Math.max(1, Math.floor((maxY - minY + height + rowGap) / (height + rowGap)));
  const rowYs = Array.from({ length: rowCount }, (_, index) => minY + index * (height + rowGap));
  const preferredXs = [
    point.pixelX + 18,
    point.pixelX - labelWidth - 18,
    point.pixelX - labelWidth / 2,
  ];
  const xSeeds = [minX, maxX, ...preferredXs];
  occupied.forEach((box) => {
    xSeeds.push(box.x + box.width + collisionPadding, box.x - labelWidth - collisionPadding);
  });
  for (let x = minX; x <= maxX; x += 8) xSeeds.push(x);
  const uniqueXs = [...new Set(xSeeds.map((x) => Math.round(clamp(x, minX, maxX))))];
  const candidates = rowYs.flatMap((y) => uniqueXs.map((x) => {
    const anchorX = clamp(point.pixelX, x, x + labelWidth);
    const anchorY = clamp(point.pixelY, y, y + height);
    const connectorLength = Math.hypot(point.pixelX - anchorX, point.pixelY - anchorY);
    const centerDistance = Math.abs(point.pixelX - (x + labelWidth / 2));
    const box = { x, y, width: labelWidth, height };
    const markerPenalty = markerBoxes.reduce((sum, marker) => sum + overlapArea(box, marker, 3), 0);
    const coversOwnPoint = point.pixelX >= x && point.pixelX <= x + labelWidth
      && point.pixelY >= y && point.pixelY <= y + height;
    return {
      ...box,
      score: connectorLength * 10 + centerDistance + markerPenalty * 4 + (coversOwnPoint ? 10000 : 0),
    };
  })).sort((left, right) => left.score - right.score || left.y - right.y || left.x - right.x);
  const placed = candidates.find((candidate) => occupied.every((box) => !intersects(candidate, box, collisionPadding)))
    || candidates.reduce((best, candidate) => {
      const collisionScore = occupied.reduce((sum, box) => sum + overlapArea(candidate, box, collisionPadding), 0);
      if (!best || collisionScore < best.collisionScore
        || (collisionScore === best.collisionScore && candidate.score < best.candidate.score)) {
        return { candidate, collisionScore };
      }
      return best;
    }, null).candidate;
  occupied.push(placed);
  return placed;
}

export function layoutMarketQuadrantLabels(points, plot, measureText) {
  const markerBoxes = points.map((point) => ({
    x: point.pixelX - 14,
    y: point.pixelY - 14,
    width: 28,
    height: 28,
  }));
  const occupied = [];
  return points.map((point) => {
    const labelWidth = Math.min(460, Math.max(124, measureText(point.label).width + 26));
    return { ...point, labelBox: placeLabel(point, labelWidth, plot, occupied, markerBoxes) };
  });
}

const DISTRIBUTION_STAGE_ORDER = ["S1", "S2", "S4", "S3"];

function displayDate(date) {
  return date ? date.replace(/-/gu, ".") : "—";
}

export function buildStageDistributionModel(markets, viewKey, marketTitle, confirmationLabel) {
  const quadrant = buildMarketQuadrantModel(markets, viewKey, marketTitle, confirmationLabel);
  const traditionalDate = viewKey === "global"
    ? confirmationLabel.match(/传统市场\s*(\d{4}-\d{2}-\d{2})/u)?.[1]
    : undefined;
  const fileDate = traditionalDate || quadrant.fileDate;
  const cards = DISTRIBUTION_STAGE_ORDER.map((stage) => ({
    stage,
    label: STAGE_AXIS_LABELS[stage],
    color: STAGE_PRESENTATION[stage].color,
    background: STAGE_PRESENTATION[stage].background,
    assets: quadrant.points.filter((point) => point.stage === stage)
      .sort((left, right) => left.weeks - right.weeks || left.name.localeCompare(right.name, "zh-CN")),
  }));
  const dominant = [...cards].sort((left, right) => right.assets.length - left.assets.length
    || Number(right.stage.slice(1)) - Number(left.stage.slice(1)))[0];
  const itemName = viewKey === "crossMarket" ? "相对比率" : "资产";
  const total = quadrant.points.length;
  return {
    title: `${marketTitle}${itemName}阶段分布`,
    summary: `${total} 项${itemName}中，${dominant.assets.length} 项处于 ${dominant.stage} ${dominant.label}，占 ${(dominant.assets.length / (total || 1) * 100).toFixed(1)}%`,
    date: displayDate(fileDate),
    dataDateLabel: confirmationLabel.replace(/^阶段数据截至：/u, "数据截至  ").replace(/-/gu, ".").replace(/\s*｜\s*/gu, "  /  "),
    cards,
    fileDate,
  };
}

function fitCanvasText(context, value, maxWidth) {
  if (context.measureText(value).width <= maxWidth) return value;
  const characters = Array.from(value);
  while (characters.length && context.measureText(`${characters.join("")}…`).width > maxWidth) characters.pop();
  return `${characters.join("")}…`;
}

function drawStageCard(context, card, x, y, width, height) {
  roundRect(context, x, y, width, height, 20);
  context.fillStyle = card.background;
  context.fill();
  const inset = 26;
  context.fillStyle = card.color;
  context.textAlign = "left";
  context.font = `800 37px ${FONT_FAMILY}`;
  context.fillText(card.stage, x + inset, y + 51);
  context.font = `700 27px ${FONT_FAMILY}`;
  context.fillText(card.label, x + inset + 73, y + 49);
  context.textAlign = "right";
  context.font = `700 24px ${FONT_FAMILY}`;
  context.fillText(`${card.assets.length} 项`, x + width - inset, y + 49);
  context.strokeStyle = card.color;
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(x + inset, y + 75);
  context.lineTo(x + width - inset, y + 75);
  context.stroke();

  if (!card.assets.length) {
    context.fillStyle = "#667c8e";
    context.textAlign = "center";
    context.font = `500 26px ${FONT_FAMILY}`;
    context.fillText(`本期无资产处于 ${card.stage}`, x + width / 2, y + height / 2 + 17);
    return;
  }

  const twoColumns = card.assets.length > 8;
  const columnCount = twoColumns ? 2 : 1;
  const rows = Math.ceil(card.assets.length / columnCount);
  const columnGap = twoColumns ? 24 : 0;
  const innerWidth = width - inset * 2;
  const columnWidth = (innerWidth - columnGap) / columnCount;
  const rowHeight = Math.min(39, (height - 111) / rows);
  const firstBaseline = y + 119 + Math.max(0, (39 - rowHeight) / 2);
  if (twoColumns) {
    context.strokeStyle = "#d8c7c7";
    context.beginPath();
    context.moveTo(x + width / 2, y + 95);
    context.lineTo(x + width / 2, y + height - 27);
    context.stroke();
  }
  card.assets.forEach((asset, index) => {
    const column = Math.floor(index / rows);
    const row = index % rows;
    const left = x + inset + column * (columnWidth + columnGap);
    const baseline = firstBaseline + row * rowHeight;
    const weeksText = `${asset.weeks}周`;
    const nameFont = twoColumns ? 19 : 24;
    const detailFont = twoColumns ? 17 : 22;
    context.font = `500 ${detailFont}px ${FONT_FAMILY}`;
    const weeksWidth = context.measureText(weeksText).width;
    const stageWidth = context.measureText(asset.subStage).width;
    const detailWidth = weeksWidth + stageWidth + 13;
    context.textAlign = "right";
    context.fillStyle = "#263b42";
    context.fillText(weeksText, left + columnWidth, baseline);
    context.fillStyle = card.color;
    context.fillText(asset.subStage, left + columnWidth - weeksWidth - 13, baseline);
    context.font = `700 ${nameFont}px ${FONT_FAMILY}`;
    context.textAlign = "left";
    context.fillStyle = "#172b36";
    context.fillText(fitCanvasText(context, asset.name, columnWidth - detailWidth - 16), left, baseline);
  });
}

function downloadCanvas(canvas, fileName) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) return reject(new Error("象限图生成失败"));
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      link.rel = "noopener";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      resolve(fileName);
    }, "image/png");
  });
}

export async function downloadMarketQuadrantImage(markets, viewKey, marketTitle, confirmationLabel) {
  if (typeof document === "undefined") throw new Error("当前环境无法生成象限图");
  await document.fonts?.ready;
  const model = buildStageDistributionModel(markets, viewKey, marketTitle, confirmationLabel);
  if (!model.cards.some((card) => card.assets.length)) throw new Error("当前没有可用于象限图的阶段数据");

  const width = 1600;
  const height = 1200;
  const exportScale = 1.6;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * exportScale);
  canvas.height = Math.round(height * exportScale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("浏览器不支持象限图生成");
  context.scale(exportScale, exportScale);

  context.fillStyle = "#fbfaf7";
  context.fillRect(0, 0, width, height);
  context.fillStyle = "#496474";
  context.font = `700 23px ${FONT_FAMILY}`;
  context.textAlign = "left";
  context.fillText("LZ-4Stage  /  周线市场观察", 58, 65);
  context.textAlign = "right";
  context.fillText(model.date, width - 58, 65);
  context.fillStyle = "#172b36";
  context.textAlign = "left";
  context.font = `800 57px ${FONT_FAMILY}`;
  context.fillText(model.title, 58, 152);
  context.font = `400 30px ${FONT_FAMILY}`;
  context.fillText(model.summary, 58, 211);

  const cardWidth = 733;
  const cardHeight = 407;
  const positions = [[58, 268], [809, 268], [58, 693], [809, 693]];
  model.cards.forEach((card, index) => drawStageCard(context, card, ...positions[index], cardWidth, cardHeight));

  context.fillStyle = "#496474";
  context.font = `18px ${FONT_FAMILY}`;
  context.textAlign = "left";
  context.fillText(model.dataDateLabel, 58, 1162);
  context.textAlign = "right";
  context.fillText("周数为当前主阶段持续时间", width - 58, 1162);

  const fileName = safeFileName(`LZ-4Stage-Map-${marketTitle}-阶段象限图-${model.fileDate}.png`);
  return downloadCanvas(canvas, fileName);
}
