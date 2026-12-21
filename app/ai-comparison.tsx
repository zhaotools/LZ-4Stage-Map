import type { MemberSnapshot } from "./lib/member-api";
import { useMemo, useState, useEffect, useRef } from "react";
import { aiComparisonSeries, aiGroups, chinaAiGroups } from "./lib/ai-industry.mjs";

const lines = [
  { key: "us", label: "美股 AI 产业", color: "#2867d8", total: aiGroups.flatMap(g => g.codes).length },
  { key: "china", label: "中国 AI 产业", color: "#b95b0a", total: chinaAiGroups.flatMap(g => g.codes).length },
] as const;
const signed = (n: number) => (n > 0 ? "+" : "") + n;
const percent = (count: number, total: number) => count * 100 / total;

export function AiComparison({ markets, archive }: { markets: { code: string }[]; archive?: MemberSnapshot["chinaBreadthArchive"] }) {
  const rows = useMemo(() => aiComparisonSeries(markets, archive), [markets, archive]);
  const [week, setWeek] = useState("");
  const plot = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 900, height: 300 });
  useEffect(() => {
    if (!plot.current) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width && height) setSize({ width, height });
    });
    observer.observe(plot.current);
    return () => observer.disconnect();
  }, [rows.length]);
  if (!rows.length) return <section className="map-panel">暂无已确认的产业广度数据</section>;
  const index = week ? Math.max(0, rows.findIndex(row => row.week === week)) : rows.length - 1;
  const row = rows[index];
  const gap = row.us === null || row.china === null ? null
    : percent(row.us, lines[0].total) - percent(row.china, lines[1].total);
  const { width, height } = size;
  const step = (width - 68) / (rows.length - 1);
  const x = (i: number) => 42 + i * step;
  const y = (value: number) => height - 28 - value * (height - 42) / 100;
  const ticks = Math.min(12, Math.floor((width - 68) / 66));
  const labels = new Set(Array.from({ length: ticks + 1 }, (_, i) => Math.round(i * (rows.length - 1) / ticks)));
  return <section className="map-panel ai-comparison">
    <div className="ai-heading">
      <h2>AI 产业趋势广度 <span>近 52 周</span></h2>
      <div className="ai-week">
        <button disabled={!index} onClick={() => setWeek(rows[index - 1].week)}>上一周</button>
        <b>{row.week} 当周</b>
        <button disabled={index === rows.length - 1} onClick={() => setWeek(rows[index + 1].week)}>下一周</button>
        <button onClick={() => setWeek("")}>最新</button>
      </div>
    </div>
    <p>美股与中国各 20 只，等权统计已确认处于 S2 的样本占比，含全部 S2 子阶段。</p>
    <div className="ai-metrics" aria-live="polite">
      {lines.map(({ key, label, color, total }) => {
        const value = row[key], prev = rows[index - 1]?.[key];
        const delta = value == null || prev == null ? null : percent(value - prev, total);
        return <article key={key}>
          <h3 style={{ color }}>{label}</h3>
          <strong>{value === null ? "—" : percent(value, total) + "%"}</strong> {value ?? "—"} / {total} 只
          <p>{delta === null ? "暂无周比较" : delta === 0 ? "较上周持平" : "较上周 " + signed(delta) + " 个百分点"}</p>
        </article>;
      })}
      <article><h3>广度差 · 美股 − 中国</h3><strong>{gap === null ? "—" : signed(gap)}</strong> 个百分点
        <p>{gap === null ? "本周数据不完整" : gap === 0 ? "两组广度持平" : gap > 0 ? "美股 S2 占比较高" : "中国 S2 占比较高"}</p>
      </article>
    </div>
    <div className="ai-plot" ref={plot}>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="近52周美股与中国 AI 产业 S2 占比折线图">
        {[0,25,50,75,100].map(t => <g key={t}>
          <text x="34" y={y(t)+4} textAnchor="end">{t}%</text>
          <line x1={x(0)} x2={x(rows.length - 1)} y1={y(t)} y2={y(t)} stroke="#dce5f1" strokeDasharray="4 4" />
        </g>)}
        <line x1={x(index)} x2={x(index)} y1={y(100)} y2={y(0)} stroke="#8095b5" />
        {lines.map(({ key, color, total }) => <g key={key} stroke={color} strokeWidth="2" strokeDasharray={key === "china" ? "6 3" : undefined}>
          {rows.map((r,i) => {
            const n = r[key], prev = rows[i-1]?.[key];
            if (n === null) return null;
            const cy = y(percent(n, total));
            return <g key={r.week}>
              {prev != null && <line x1={x(i-1)} y1={y(percent(prev,total))} x2={x(i)} y2={cy} />}
              <circle strokeDasharray="none" cx={x(i)} cy={cy} r={i === index ? 4 : 1.8} fill="white" />
            </g>;
          })}
        </g>)}
        {rows.map((r,i) => <g key={r.week}>
          {labels.has(i) && <text x={x(i)} y={height - 7} textAnchor="middle">{r.week.slice(5)}</text>}
          <rect x={x(i)-step/2} width={step} height={height} fill="transparent" cursor="pointer" onClick={() => setWeek(r.week)} />
        </g>)}
      </svg>
    </div>
    {archive && rows.some(r => r.week < archive.effectiveWeek) && (
      <p>自 {archive.effectiveWeek} 当周起，中国 AI 产业以智谱、MiniMax 替换百度、快手。此前按原样本统计。</p>
    )}
    <p>蓝线为美股，橙线为中国。点击查看各周数据，日期为周一，样本不足时留空。</p>
  </section>;
}
