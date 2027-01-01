// Keep server order, spreading any extra tiles over the first rows.
export function watchRows(count) {
  if (!count) return [];
  const n = count <= 2 ? 1 : count <= 6 ? 2 : Math.ceil(count / (count <= 9 ? 3 : 4));
  return Array.from({ length: n }, (_, i) => Math.floor(count / n) + Number(i < count % n));
}

// Only US stock keys use these names. Commodity aliases can also be stock tickers.
const usNames = new Map(Object.entries({
  NVDA: "英伟达", MSFT: "微软", AAPL: "苹果", AMZN: "亚马逊", GOOGL: "谷歌", META: "Meta",
  TSLA: "特斯拉", "BRK.B": "伯克希尔", WMT: "沃尔玛", AMD: "超威半导体", AVGO: "博通",
  TSM: "台积电", ASML: "阿斯麦", MU: "美光科技", ANET: "Arista", COHR: "相干公司",
  ETN: "伊顿", VRT: "维谛技术", GEV: "GE维诺瓦", ORCL: "甲骨文", NOW: "ServiceNow",
  PLTR: "Palantir", CRWD: "CrowdStrike", PANW: "PaloAlto",
}));

export function watchItems(entries) {
  return entries.map(({ assetKey, displayCode, name, region, result, scanStatus }) => {
    const valid = result && /^S[1-4]$/.test(result.stage) && result.weeks > 0 &&
      Number.isFinite(result.momentum) && Number.isFinite(Date.parse(result.stageAsOf));
    const label = assetKey.startsWith("US:") ? usNames.get(displayCode) ?? name : name;
    return {
      key: assetKey, ticker: displayCode, name: label, region,
      asset: valid ? { ...result, name: label } : null,
      status: scanStatus === "error" ? (valid ? "上期数据" : "暂不可用")
        : scanStatus === "pending" || !valid ? "计算中" : "",
    };
  });
}
