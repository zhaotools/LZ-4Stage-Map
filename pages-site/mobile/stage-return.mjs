export function stageChange(asset) {
  const yieldRate = asset.code === "US10Y" || asset.providerSymbol === "^TNX";
  const label = yieldRate ? "收益率变化" : asset.exchange === "SYNTHETIC" ? "比率变化" : "阶段涨跌";
  const chart = asset.weeklyChart;
  const last = chart?.points?.at(-1);
  const missing = { label, value: "—" };
  if (!last || last.date !== asset.stageAsOf || "S" + last.stage !== asset.stage ||
      last.weeks !== asset.weeks || !Number.isFinite(last.close)) return missing;

  // Older snapshots may still contain the entry bar in the visible series.
  const entry = chart.points.at(-asset.weeks);
  const start = chart.startClose === undefined && entry?.date === chart.start &&
    entry?.weeks === 1 && entry.stage === last.stage ? entry.close : chart.startClose;
  if (!Number.isFinite(start) || (!yieldRate && start <= 0)) return missing;
  const change = yieldRate ? (last.close - start) * 100 : (last.close / start - 1) * 100;
  const rounded = Number(change.toFixed(yieldRate ? 1 : 2));
  const value = (rounded > 0 ? "+" : "") + (yieldRate ? rounded + "bp" : rounded.toFixed(2) + "%");
  return { label, value };
}
