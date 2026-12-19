export const aiGroups = [
  [
    "AI 芯片",
    "NVDA AMD AVGO"
  ],
  [
    "制造与存储",
    "TSM ASML MU"
  ],
  [
    "网络与光通信",
    "ANET COHR"
  ],
  [
    "电力与散热",
    "ETN VRT GEV"
  ],
  [
    "云计算与平台",
    "MSFT AMZN GOOGL META ORCL"
  ],
  [
    "AI 软件应用",
    "NOW PLTR"
  ],
  [
    "网络安全",
    "CRWD PANW"
  ]
].map(([label, symbols]) => ({ label, codes: symbols.split(" ") }));

export function aiBreadth(markets, codes = aiGroups.flatMap(group => group.codes)) {
  const byCode = new Map(markets.map(m => [m.code, m]));
  const rows = codes.map(code => byCode.get(code));
  const count = field => rows.every(m => /^S[1-4]$/.test(m?.[field]))
    ? rows.filter(m => m[field] === "S2").length : null;
  const current = count("stage");
  const previous = count("previousStage");
  return {
    current, total: codes.length,
    percent: current === null ? null : current * 100 / codes.length,
    delta: current === null || previous === null ? null : (current - previous) * 100 / codes.length,
  };
}
