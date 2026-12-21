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

export const chinaAiGroups = [
  { label: "AI 芯片", codes: ["688256.SH", "688041.SH"] },
  { label: "半导体制造与设备", codes: ["688981.SH", "002371.SZ", "688012.SH"] },
  { label: "服务器与网络", codes: ["000977.SZ", "601138.SH", "000938.SZ"] },
  { label: "光通信", codes: ["300308.SZ", "300502.SZ", "300394.SZ"] },
  { label: "电力与散热", codes: ["002837.SZ", "002335.SZ"] },
  { label: "云计算与大模型", codes: ["9988.HK", "700.HK", "2513.HK", "100.HK"] },
  { label: "AI 软件应用", codes: ["688111.SH", "002230.SZ", "268.HK"] },
];

// Calendar weeks keep holidays visible and prevent matching different markets by array index.
/** @param {{code: string, aiHistory?: {weekStart: string, stage: number}[]}[]} markets
 * @param {{effectiveWeek: string, counts: Record<string, number>}} [archive] */
export function aiComparisonSeries(markets, archive = undefined) {
  const byCode = new Map(markets.map(m => [m.code, new Map(
    (m.aiHistory ?? []).map(row => [row.weekStart, row.stage])
  )]));
  const weeks = [...byCode.values()].flatMap(history => [...history.keys()]);
  if (!weeks.length) return [];
  const last = Date.parse(weeks.sort().at(-1));
  function count(groups, week) {
    const stages = groups.flatMap(g => g.codes).map(code => {
      const history = byCode.get(code);
      const stage = history?.get(week);
      if (stage !== undefined || groups !== chinaAiGroups) return stage;
      const prior = n => new Date(Date.parse(week) - n * 604800000).toISOString().slice(0, 10);
      return history?.get(prior(1)) ?? history?.get(prior(2));
    });
    return stages.every(stage => [1, 2, 3, 4].includes(stage))
      ? stages.filter(stage => stage === 2).length : null;
  }
  const length = 52;
  return Array.from({ length }, (_, i) => {
    const week = new Date(last - (length - 1 - i) * 604800000).toISOString().slice(0, 10);
    const china = archive && week < archive.effectiveWeek
      ? archive.counts[week] ?? null
      : count(chinaAiGroups, week);
    return { week, us: count(aiGroups, week), china };
  });
}
