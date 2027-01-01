import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { STAGE_PRESENTATION } from "../../app/lib/stage-presentation.mjs";
import { confirmationTimeForTradingDate } from "../../app/lib/confirmation-time.mjs";
import type { Asset } from "./board";

type Week = {
  date: string; stage: 1 | 2 | 3 | 4; weeks: number; close: number; ma: number;
  high?: number; low?: number; open?: number;
};
export type WeeklyChart = { kind: "candles" | "line"; start: string; points: Week[] };

const palette = (p: Week) => STAGE_PRESENTATION[`S${p.stage}` as keyof typeof STAGE_PRESENTATION];
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(n, b));
const price = (n: number) => Math.abs(n) < 1 ? Number(n.toPrecision(4)).toString()
  : n.toFixed(Math.abs(n) >= 100000 ? 0 : Math.abs(n) >= 10 ? 2 : 3);
const monthDay = (s: string) => s.slice(5, 10).replace("-", "/");

function Plot({ points, dates, candles, valueLabel, active, select }: {
  points: Week[]; dates: string[]; candles: boolean; valueLabel: string; active: number; select: (i: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [{ width, height }, resize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => resize(entry.contentRect));
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  if (!width || !height) return <div className="trend-plot" ref={ref}/>;

  const font = clamp(Math.min(width / 30, height / 16), 10, 15);
  const lo = Math.min(...points.flatMap(p => [p.low ?? p.close, p.ma]));
  const hi = Math.max(...points.flatMap(p => [p.high ?? p.close, p.ma]));
  const range = hi - lo || 1;
  // Reserve a fixed gutter across selections, including prices with more decimals.
  const digits = Math.max(6, price(hi).length, price(lo).length, ...points.map(p => price(p.close).length));
  const axis = font * (digits * .67 + 1.15);
  const w = width - axis, h = height - 2 * font;
  const step = w / points.length;
  const x = (i: number) => (i + .5) * step;
  const tickCount = height > 260 ? 5 : 3;
  const labelW = font * Math.max(5.8, ...points.map(p => price(p.close).length * .65 + .6)), labelH = font * 2.85;
  const pad = Math.min(h * .31, labelH + font);
  const y = (v: number) => pad + (hi - v) / range * (h - 2 * pad);
  const runs = points.flatMap((p,i) => !i || p.stage !== points[i-1].stage ? [i] : []);
  const selected = points[active];
  const closeY = y(selected.close);
  const tagHeight = 1.7 * font;
  const changes = runs.filter(i => i > 0 || points[i].weeks === 1);
  // Reserve opposite lanes for neighbouring transitions. A tap prioritizes a crowded marker.
  const labels: {i: number; left: number; top: number}[] = [];
  for (const i of [...changes].sort((a,b) => Number(b === active) - Number(a === active) || b-a)) {
    const left = clamp(x(i) - labelW/2, 0, w-labelW);
    const topFirst = y(points[i].close) < h/2;
    const lanes = [0, h - labelH];
    if (!topFirst) lanes.reverse();
    const top = lanes.find(t => labels.every(l => l.top !== t || Math.abs(l.left-left) >= labelW + 3));
    if (top !== undefined) labels.push({i, left, top});
  }
  const path = (key: "ma" | "close") => points.map((p,i) => x(i)+","+y(p[key])).join(" ");
  const ticks = Math.min(points.length, Math.max(2, Math.floor(w/(font*5))));
  return <div className="trend-plot" ref={ref} role="slider" tabIndex={0} aria-label="选择已收盘周线"
    aria-valuemin={1} aria-valuemax={points.length} aria-valuenow={active+1}
    aria-valuetext={`${dates[active]} S${selected.stage} ${valueLabel} ${price(selected.close)}`}
    onKeyDown={e => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      select(clamp(active + (e.key === "ArrowLeft" ? -1 : 1), 0, points.length-1));
    }}
    onClick={e => {
      const rect = e.currentTarget.getBoundingClientRect();
      const px = e.clientX - rect.left, py = e.clientY - rect.top;
      const label = labels.find(l => px >= l.left && px <= l.left+labelW && py >= l.top && py <= l.top+labelH);
      select(label?.i ?? clamp(Math.floor(px / step), 0, points.length-1));
    }}>
    <svg aria-hidden="true" viewBox={`0 0 ${width} ${height}`} fontSize={font} fill="#596e89">
      {runs.map((i,j) => <rect key={i} x={step*i} width={step*((runs[j+1] ?? points.length)-i)} height={h}
        fill={palette(points[i]).background}/>)}
      {Array.from({length:tickCount},(_,i) => {
        const v = hi - range*i/(tickCount-1);
        return <g key={i}>
          <path d={`M0 ${y(v)}H${w}`} stroke="#10244720" strokeDasharray="3 3"/>
          {Math.abs(y(v) - closeY) > tagHeight / 2 + font * .75 &&
            <text x={width-1} y={y(v)+font*.34} textAnchor="end">{price(v)}</text>}
        </g>;
      })}
      {candles ? points.map((p,i) => {
        const rising = p.close >= p.open!;
        const body = Math.min(13,step*.67);
        return <g key={i} stroke="#243d59" strokeWidth={Math.max(1,font*.09)}>
          <line x1={x(i)} x2={x(i)} y1={y(p.high!)} y2={y(p.low!)}/>
          <rect x={x(i)-body/2} width={body} y={y(Math.max(p.open!,p.close))}
            height={Math.max(1, Math.abs(y(p.close)-y(p.open!)))} fill={rising ? "white" : "#243d59"}/>
        </g>;
      }) : <polyline points={path("close")} fill="none" stroke="#183959" strokeWidth={2} strokeLinejoin="round"/>}
      <polyline points={path("ma")} fill="none" stroke="var(--ma30-color)" strokeWidth={2} strokeLinejoin="round"/>
      <line x1={x(active)} x2={x(active)} y1={0} y2={h} stroke="#10244788" strokeDasharray="3 3"/>
      <line x1={x(active)} x2={w+3} y1={closeY} y2={closeY} stroke="#10244780" strokeDasharray="3 3"/>
      {labels.map(({i,left,top}) => {
        const p = points[i];
        return <g key={i} fill={palette(p).color}>
          <line x1={clamp(x(i),left+5,left+labelW-5)} x2={x(i)} y1={top ? top : labelH} y2={y(p.close)} stroke={palette(p).color}/>
          <rect x={left} y={top} width={labelW} height={labelH} rx={5}/>
          <text textAnchor="middle" fill="white" fontWeight={600}>
            <tspan x={left+labelW/2} y={top+font*1.15}>S{p.stage} {monthDay(dates[i])}</tspan>
            <tspan x={left+labelW/2} y={top+font*2.3}>{price(p.close)}</tspan>
          </text>
        </g>;
      })}
      {changes.map(i => <circle key={i} cx={x(i)} cy={y(points[i].close)} r={3.2} fill={palette(points[i]).color} stroke="white"/>)}
      <circle cx={x(active)} cy={y(selected.close)} r={4} fill="#102447" stroke="white" strokeWidth={1.5}/>
      <g className="close-tag" transform={`translate(${w+3} ${closeY})`}>
        <title>{valueLabel} {price(selected.close)}</title>
        <rect width={axis-3} y={-tagHeight/2} height={tagHeight} rx={font*.33} fill="#102447"/>
        <text x={(axis-3)/2} y={font*.34} textAnchor="middle" fontWeight={600} fill="white">{price(selected.close)}</text>
      </g>
      {Array.from({length:ticks},(_,i) => {
        const j = Math.round(i*(points.length-1)/Math.max(1,ticks-1));
        return <text key={i} x={clamp(x(j),font*1.45,w-font*1.45)} y={height-3} textAnchor="middle">{monthDay(dates[j])}</text>;
      })}
    </svg>
  </div>;
}

export function StageChart({asset, code}: {asset: Asset; code: string}) {
  const chart = asset.weeklyChart;
  const points = chart?.points;
  const [chosen, choose] = useState<string>();
  const dates = useMemo(() => points?.map(p => confirmationTimeForTradingDate(asset,p.date)) ?? [], [asset,points]);
  if (!chart || !points?.length || asset.cryptoFreshness === "unavailable" || points.at(-1)?.date !== asset.stageAsOf) {
    return <p className="trend-empty">{code} 暂无已确认的历史走势</p>;
  }
  const found = points.findIndex(p => p.date === chosen);
  const i = found < 0 ? points.length-1 : found;
  const p = points[i];
  const label = asset.exchange === "SYNTHETIC" ? "比率" : "收盘";
  const latest = points.at(-1)!;
  return <div className="trend">
    <div className="trend-title"><strong>{code}</strong><span>{asset.name}</span>
      <b style={{background:palette(latest).background,color:palette(latest).color}}>{asset.subStage} · {asset.weeks}周</b>
    </div>
    <div className="trend-data" aria-live="polite">
      <span>{dates[i].slice(0,16)} · S{p.stage} {p.weeks === 1 ? "确认" : "第"+p.weeks+"周"}</span>
    </div>
    <Plot valueLabel={label} points={points} dates={dates} candles={chart.kind === "candles"} active={i}
      select={j => choose(j === i ? undefined : points[j].date)} />
    <div className="trend-legend">
      <span>30周均线 {price(p.ma)}</span>
      <span>{asset.cryptoFreshness === "pending" ? "待更新 · " : ""}{points.length}周{chart.kind === "candles" ? " K线" : "折线"} · 北京时间</span>
    </div>
  </div>;
}
