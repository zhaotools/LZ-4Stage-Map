import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { displayMeta, marketOrder } from "../../app/lib/market-layout";
import { STAGE_PRESENTATION } from "../../app/lib/stage-presentation.mjs";
import { stageConfirmationTimeFor, confirmationDateFor } from "../../app/lib/confirmation-time.mjs";

export type View = keyof typeof marketOrder;
export const markets: { key: View; name: string }[] = [
  {key:"global", name:"全球市场"}, {key:"usSelected", name:"美股市场"},
  {key:"chinaIndices", name:"A股市场"}, {key:"hkSelected", name:"港股市场"},
  {key:"commodity", name:"商品市场"}, {key:"crypto7", name:"加密市场"},
];
export type Asset = {
  code: string; name: string; stage: keyof typeof STAGE_PRESENTATION; subStage: string;
  stageDetail: string; weeks: number; region: string; stageAsOf: string;
  observation: string; observationStage: string; momentum: number; cryptoFreshness?: string;
};
const ticker = (m: Asset) => displayMeta[m.code]?.shortCode ?? m.code;
const color = (m: Asset) => m.cryptoFreshness === "unavailable" ? "#75839b" : STAGE_PRESENTATION[m.stage].color;
const rows: Record<View, number[]> = {
  global: [4,4,3,4,2], usSelected: [5,3,3,5,4,2], chinaIndices: [4,4,4,4],
  hkSelected: [3,3,3,4,4], commodity: [3,3,4], crypto7: [4,4],
};
function Details({ asset: m }: { asset: Asset }) {
  const pending = m.cryptoFreshness === "pending";
  const progress = m.observation?.match(/\b\d+\/\d+\b/)?.[0];
  const observed = m.observationStage === "UNCONFIRMED" ? "方向未确认" : m.observationStage;
  return <div className="info" key={m.code} aria-live="polite">
    <div className="identity"><div><h1>{ticker(m)}</h1><p>{m.name}</p></div>
      <span>{m.region === "大宗·宏观" ? "宏观" : m.region}</span></div>
    {m.cryptoFreshness === "unavailable" ? <p>等待完整周线，暂时无法确认阶段。</p> : <>
      <div className="summary" style={{ background: STAGE_PRESENTATION[m.stage].background }}>
        <strong style={{ color:color(m) }}>{m.subStage}</strong>{m.stageDetail}
        <span>主阶段 <b>{m.weeks}</b> 周</span>
      </div>
      <dl>
        <div><dt>阶段起始</dt><dd>{stageConfirmationTimeFor(m)}</dd></div>
        <div><dt>{pending ? "历史观察" : "本周观察"}</dt><dd>{observed}{progress && " · " + progress + " 周确认"}</dd></div>
        <div><dt>30 周均线</dt><dd style={{ color: m.momentum > 0 ? "#147444" : m.momentum < 0 ? "#be3643" : undefined }}>
          {m.momentum > 0 ? "上升" : m.momentum < 0 ? "下降" : "持平"} · 近 5 周 {m.momentum.toFixed(2)}%</dd></div>
      </dl>
      <small>{pending && "待更新 · "}数据截至 {confirmationDateFor(m)}</small>
    </>}
  </div>;
}

export function Board({ view, assets }: { view: View; assets: Asset[] }) {
  const storage = "lz-mobile-asset-" + view;
  const [index, select] = useState(() => {
    try { const code = localStorage.getItem(storage); return Math.max(0, assets.findIndex(m => m.code === code)); }
    catch { return 0; }
  });
  const start = useRef<{x:number; y:number} | null>(null);
  const swipe = useRef(false);
  const move = (step: number) => select(i => (i + step + assets.length) % assets.length);
  useEffect(() => {
    try { localStorage.setItem(storage, assets[index].code); } catch { /* No storage */ }
  }, [index, assets, storage]);
  return <div className="board" onPointerDown={e => {
    swipe.current = false;
    start.current = e.isPrimary ? {x:e.clientX, y:e.clientY} : null;
  }} onPointerCancel={() => start.current = null} onPointerUp={e => {
    if (!start.current) return;
    const dx = e.clientX - start.current.x, dy = e.clientY - start.current.y;
    start.current = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      swipe.current = true;
      move(dx < 0 ? 1 : -1);
    }
  }} onClickCapture={e => { if (swipe.current && e.detail) { e.stopPropagation(); swipe.current = false; } }}>
    <section aria-label="趋势地图" className="map">
      {rows[view].map((length, r) => {
        const offset = rows[view].slice(0,r).reduce((sum,n) => sum+n,0);
        return <div key={r}>{assets.slice(offset,offset+length).map((m,i) =>
          <button key={m.code} aria-pressed={index === offset+i} onClick={() => select(offset+i)}
            style={{background:color(m)}} aria-label={m.name + " " + (m.subStage ?? "")}>
            <b>{ticker(m)}</b><span>{m.cryptoFreshness === "unavailable" ? "待确认" : m.subStage + " · " + m.weeks + "周"}</span>
          </button>
        )}</div>;
      })}
    </section>
    <section className="detail" aria-label="阶段详情">
      <Details asset={assets[index]}/>
      <div className="pager">
        <button aria-label="上一个资产" onClick={() => move(-1)}><ChevronLeft/></button>
        <div>{String(index+1).padStart(2,"0")} <span>/ {assets.length}</span>
          <div className="track"><i style={{width:100/assets.length+"%", left:100*index/assets.length+"%", background:color(assets[index])}}/></div>
        </div>
        <button aria-label="下一个资产" onClick={() => move(1)}><ChevronRight/></button>
      </div>
    </section>
  </div>;
}
