import { stageChange } from "./stage-return.mjs";
import { hasWeeklyStageChange } from "../../app/lib/weekly-refresh.mjs";
import { useEffect, useRef, useState } from "react";
import { watchRows, watchItems } from "./watchlist.mjs";
import type { MyScanAsset } from "../../app/lib/member-api";
import { ratioRows } from "./ratios.mjs";
import { ChevronRight } from "lucide-react";
import { StageChart, type WeeklyChart } from "./stage-chart";
import { displayMeta, marketOrder as baseOrder } from "../../app/lib/market-layout";
import { formatMa30Change, STAGE_PRESENTATION } from "../../app/lib/stage-presentation.mjs";
import { stageConfirmationTimeFor, confirmationDateFor } from "../../app/lib/confirmation-time.mjs";

import { aiGroups, chinaAiGroups } from "../../app/lib/ai-industry.mjs";

export const marketOrder = {
  ...baseOrder,
  crypto7: [...baseOrder.crypto7.slice(4), ...baseOrder.crypto7.slice(0, 4)],
  aiIndustry: aiGroups.flatMap(group => group.codes),
  aiChina: chinaAiGroups.flatMap(group => group.codes),
};
export type View = keyof typeof marketOrder;
export const sections: { title: string; items: { key: View; name: string }[] }[] = [
  { title: "市场地图", items: [
    {key:"global", name:"全球市场"}, {key:"usSelected", name:"美股市场"},
    {key:"chinaIndices", name:"A股市场"}, {key:"hkSelected", name:"港股市场"},
    {key:"commodity", name:"商品市场"}, {key:"crypto7", name:"加密市场"},
  ] },
  { title: "产业地图", items: [{key:"aiIndustry", name:"人工智能"}] },
  { title: "跨市场地图", items: [
    {key:"crossMarket", name:"资产轮动"},
  ] },
];
export const aiTabs = [
  { key: "aiIndustry", label: "美股 AI" },
  { key: "aiChina", label: "中国 AI" },
] as const;
export const aiCount = aiTabs.reduce((total, tab) => total + marketOrder[tab.key].length, 0);
export const markets = sections.flatMap(section => section.items);
export type Asset = {
  weeklyChart?: WeeklyChart; exchange?: string;
  code: string; shortCode?: string; name: string; stage: keyof typeof STAGE_PRESENTATION; subStage: string;
  stageDetail: string; weeks: number; region: string; stageAsOf: string;
  observation: string; observationStage: string; momentum: number; cryptoFreshness?: string;
};
const namedCodes = new Set<string>([...marketOrder.chinaIndices, ...marketOrder.hkSelected, ...marketOrder.aiChina]);
function ticker(m: Asset) {
  if (m.code.endsWith(".HK")) return m.code.slice(0, -3).padStart(4, "0");
  if (namedCodes.has(m.code)) return m.code.replace(/^SZ(?=\d)|\.(SH|SZ|CSI)$/, "");
  return displayMeta[m.code]?.shortCode ?? (m.code.includes("-") ? m.shortCode : undefined) ?? m.code;
}

const watchMetalNames: Record<string, string> = { "MAP:XAU": "黄金期货", "MAP:XAG": "白银期货" };
const shortNames: Record<string, string> = {
  "GSPC.INDEX": "标普500", NDQ: "纳指100", SOXX: "半导体", VIX: "恐慌指数",
  N225: "日经225", KOSPI: "韩国综合", STOXX50E: "欧元区50", US10Y: "10年美债",
  RSP: "标普等权", IWM: "罗素2000",
  XLF: "金融精选", XLE: "能源精选", XLV: "医疗精选", XLI: "工业精选", XLY: "可选消费",
  DJP: "彭博商品", XAU: "黄金", XAG: "白银", HG: "铜", ALI: "铝",
  NG: "天然气", ZC: "玉米", ZW: "小麦", ZS: "大豆",
};

function tileName(m: Asset, view: View) {
  if (view === "global" || view === "usSelected" || view === "aiIndustry" || view === "commodity" || view === "crypto7") {
    return shortNames[m.code] ?? m.name;
  }
  if (!namedCodes.has(m.code)) return;
  // Industry indices use a Chinese alias in the original map's code field.
  return chineseAlias(m.code) ?? m.name;
}

function chineseAlias(code: string) {
  const alias = displayMeta[code]?.shortCode;
  return alias && /[一-鿿]/.test(alias) ? alias : undefined;
}
const color = (m: Asset) => m.cryptoFreshness === "unavailable" ? "#75839b" : STAGE_PRESENTATION[m.stage].color;
const rows: Record<Exclude<View, "crossMarket">, number[]> = {
  aiIndustry: [3,3,5,5,4], aiChina: [5,3,5,4,3],
  global: [4,4,3,4,2], usSelected: [5,3,3,5,4,2], chinaIndices: [4,4,5,5],
  hkSelected: [3,3,3,4,4], commodity: [3,3,4], crypto7: [4,4],
};
function Details({ asset: m, code, status }: { asset: Asset; code: string; status: string }) {
  const change = stageChange(m);
  const pending = m.cryptoFreshness === "pending";
  const progress = m.observation?.match(/\b\d+\/\d+\b/)?.[0];
  const observed = m.observationStage === "UNCONFIRMED" ? "方向未确认" : m.observationStage;
  return <div className="info" key={m.code} aria-live="polite">
    <div className="identity"><div><h1>{code}</h1><p>{m.name}</p></div>
      <span>{m.region === "大宗·宏观" ? "宏观" : m.region}</span></div>
    {m.cryptoFreshness === "unavailable" ? <p>等待完整周线，暂时无法确认阶段。</p> : <>
      <div className="summary" style={{ background: STAGE_PRESENTATION[m.stage].background }}>
        <span><strong style={{ color:color(m) }}>{m.subStage}</strong>{m.stageDetail}</span>
        <span><strong>{m.weeks}周</strong>主阶段</span>
        <span><strong style={{ fontSize: `min(1.55em, ${59 / change.value.length}cqw)` }}>{change.value}</strong>{change.label}</span>
      </div>
      <dl>
        <div><dt>阶段起始</dt><dd>{stageConfirmationTimeFor(m)}</dd></div>
        <div><dt>{pending ? "历史观察" : "本周观察"}</dt><dd>{observed}{progress && " · " + progress + " 周确认"}</dd></div>
        <div><dt>30周均线</dt><dd style={{ color: m.momentum > 0 ? "#147444" : m.momentum < 0 ? "#be3643" : undefined }}>
          {formatMa30Change(m.momentum)}</dd></div>
      </dl>
      <small>{status ? status+" · " : pending && "待更新 · "}数据截至 {confirmationDateFor(m)}</small>
    </>}
  </div>;
}

type Tile = {
  key: string; ticker: string; name: string; region: string; status: string; asset: Asset | null;
};
type BoardProps = { view: View; assets: Asset[] } | { view: "watchlist"; entries: MyScanAsset[]; userId: string };

export function Board(props: BoardProps) {
  const { view } = props;
  const storage = "lz-mobile-asset-" + view + (props.view === "watchlist" ? "-" + props.userId : "");
  const layout = props.view === "watchlist" ? watchRows(props.entries.length)
    : props.view === "crossMarket" ? ratioRows(props.assets) : rows[props.view];
  const tiles: Tile[] = props.view === "watchlist" ? watchItems(props.entries)
    : props.assets.map(asset => ({ key: asset.code, ticker: ticker(asset), name: asset.name, region: asset.region, status: "", asset }));
  const [selectedCode, setSelectedCode] = useState(() => {
    try { return localStorage.getItem(storage); }
    catch { return null; }
  });
  const index = Math.max(0, tiles.findIndex(m => m.key === selectedCode));
  const selected = tiles[index];
  const select = (i: number) => setSelectedCode(tiles[i].key);
  const start = useRef<{x:number; y:number} | null>(null);
  const swipe = useRef(false);
  const move = (step: number) => select((index + step + tiles.length) % tiles.length);
  useEffect(() => {
    if (selectedCode !== selected.key) setSelectedCode(selected.key);
    try { localStorage.setItem(storage, selected.key); } catch { /* No storage */ }
  }, [selectedCode, selected.key, storage]);
  const rail = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = rail.current!;
    const landscape = matchMedia("(orientation: landscape)");
    let vertical = landscape.matches;
    let showingDetails = false;
    const remember = () => {
      if (vertical !== landscape.matches) return;
      showingDetails = vertical ? el.scrollTop > el.clientHeight / 2 : el.scrollLeft > el.clientWidth / 2;
    };
    const rotate = () => {
      vertical = landscape.matches;
      el.scrollTo({ left: showingDetails && !vertical ? el.clientWidth : 0,
        top: showingDetails && vertical ? el.clientHeight : 0, behavior: "instant" });
    };
    el.addEventListener("scroll", remember);
    landscape.addEventListener("change", rotate);
    return () => {
      el.removeEventListener("scroll", remember);
      landscape.removeEventListener("change", rotate);
    };
  }, []);
  function switchCard(details: boolean) {
    const el = rail.current!;
    el.scrollTo({ left: details ? el.clientWidth : 0, top: details ? el.clientHeight : 0,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }

  return <div className="board">
    <section aria-label="趋势地图" className="map" data-view={view} onPointerDown={e => {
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
      {layout.map((length, r) => {
        const offset = layout.slice(0,r).reduce((sum,n) => sum+n,0);
        return <div key={r}>{tiles.slice(offset,offset+length).map((tile,i) => {
          const { asset: m, ticker: code } = tile;
          const name = view !== "watchlist" && m ? tileName(m, view)
            : m && tile.key.startsWith("MAP:") ? watchMetalNames[tile.key] ?? shortNames[m.code] ?? chineseAlias(m.code) ?? tile.name : tile.name;
          const changed = !tile.status && hasWeeklyStageChange(m);
          return <button key={tile.key} data-stage-change={changed || undefined} aria-pressed={index === offset+i} onClick={() => select(offset+i)}
            className={name ? "named-asset" : undefined}
            style={{background:m ? color(m) : "#64748b"}} aria-label={`${name ? code + " " : ""}${tile.name} ${tile.status || m?.subStage || ""}${changed ? "，本周主阶段变化" : ""}`}>
            <b className={m?.code === "COPPER-GOLD" ? "long-pair" : name && code.length >= 7 ? "long-code" : undefined}>{code}</b>
            {name && <small>{name}</small>}
            <span>{tile.status || !m ? tile.status : m.cryptoFreshness === "unavailable" ? "待确认" : m.subStage + " · " + m.weeks + "周"}</span>
          </button>;
        })}</div>;
      })}
    </section>
    <div className="card-rail" ref={rail}>
      <section className="detail chart-card" aria-label="阶段走势">
        {selected.asset ? <StageChart key={selected.key} asset={selected.asset} code={selected.ticker} /> :
          <p className="trend-empty">{selected.ticker} · 暂无已确认的历史走势</p>}
        <button className="card-switch" onClick={() => switchCard(true)} aria-label="查看阶段详情">
          <i/><i/>阶段详情<ChevronRight/>
        </button>
      </section>
      <section className="detail" aria-label="阶段详情">
        {selected.asset ? <Details asset={selected.asset} code={selected.ticker} status={selected.status}/> :
          <div className="trend-empty">{selected.ticker} · {selected.name} · {selected.status}</div>}
        <button className="card-switch back" onClick={() => switchCard(false)} aria-label="返回阶段走势">
          <ChevronRight/>阶段走势<i/><i/>
        </button>
      </section>
    </div>
  </div>;
}
