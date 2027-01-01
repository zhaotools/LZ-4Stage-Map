"use client";

import { type FormEvent, useState } from "react";
import { ChevronLeft, ChevronRight, Clock3, Plus, Search, Trash2 } from "lucide-react";

import { stageConfirmationTimeFor } from "@/app/lib/confirmation-time.mjs";
import { STAGE_PRESENTATION } from "@/app/lib/stage-presentation.mjs";
import { indexCodeOptionsFor, matchS2ScanRules } from "@/app/lib/index-scan.mjs";
import { tradingViewChartUrlFor } from "@/app/lib/tradingview-link.mjs";
import type { MyScanAsset, MyScanLookupAsset, MyScanRegion, StockRadarRuleId } from "@/app/lib/member-api";

const regions: MyScanRegion[] = ["美股", "A股", "港股", "加密"];
const placeholders: Record<MyScanRegion, string> = {
  美股: "例如 AAPL、SPX、GOLD（黄金期货）、SILVER（白银期货）",
  A股: "例如 600519、000300 或 399006",
  港股: "例如 0700、HSI 或 HSTECH",
  加密: "例如 BTC、ETH、SOL 或 HYPE",
};

type Props = {
  assets: MyScanAsset[];
  loading: boolean;
  loadError: string | null;
  onReload: () => Promise<void>;
  onLookup: (region: MyScanRegion, code: string) => Promise<MyScanLookupAsset>;
  onAdd: (assetKey: string) => Promise<"fresh" | "waiting" | { error: string }>;
  onScan: (assetKey: string) => Promise<"fresh" | "waiting">;
  onRemove: (assetKey: string) => Promise<void>;
  onReorder: (assetKeys: string[]) => Promise<void>;
};

const stageColors = {
  S1: STAGE_PRESENTATION.S1.color,
  S2: STAGE_PRESENTATION.S2.color,
  S3: STAGE_PRESENTATION.S3.color,
  S4: STAGE_PRESENTATION.S4.color,
} as const;
const stages = ["S1", "S2", "S3", "S4"] as const;
const stageSeasons = { S1: STAGE_PRESENTATION.S1.season, S2: STAGE_PRESENTATION.S2.season, S3: STAGE_PRESENTATION.S3.season, S4: STAGE_PRESENTATION.S4.season } as const;
const matchRules: Array<{ id: StockRadarRuleId; label: string; description: string }> = [
  { id: "s4Recovery", label: "转向S2观察", description: "当前主阶段 S1 / S3 / S4 · 本周观察转向 S2" },
  { id: "s2aEntry", label: "进入S2A", description: "当前进入S2A阶段" },
  { id: "s2Early", label: "S2早期阶段", description: "S2持续时间不超过4周" },
];
function momentumDirection(momentum: number) {
  return momentum > 0 ? "上升" : momentum < 0 ? "下降" : "持平";
}
export function MyScanPage({ assets, loading, loadError, onReload, onLookup, onAdd, onScan, onRemove, onReorder }: Props) {
  const [region, setRegion] = useState<MyScanRegion>("美股");
  const [matchFilter, setMatchFilter] = useState<StockRadarRuleId | "matched" | null>(null);
  const [stageFilter, setStageFilter] = useState<(typeof stages)[number] | "全部">("全部");
  const [code, setCode] = useState("");
  const [candidate, setCandidate] = useState<MyScanLookupAsset | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [querying, setQuerying] = useState(false);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [reordering, setReordering] = useState(false);
  const [scanning, setScanning] = useState<string | null>(null);
  const atLimit = assets.length >= 20;
  const analyzedTotal = assets.reduce((total, asset) => total + (asset.result ? 1 : 0), 0);
  const stageCounts = assets.reduce<Record<(typeof stages)[number], number>>((counts, asset) => {
    if (asset.result) counts[asset.result.stage] += 1;
    return counts;
  }, { S1: 0, S2: 0, S3: 0, S4: 0 });
  const scanResults = assets.filter((asset) => asset.scanStatus === "fresh").map((asset) => asset.result).filter((result): result is NonNullable<typeof result> => Boolean(result));
  const matchCount = (rule: StockRadarRuleId | "matched") => scanResults.filter((result) => {
    const matched = matchS2ScanRules(result);
    return rule === "matched" ? matched.length > 0 : matched.includes(rule);
  }).length;
  const matchesFilter = (result: MyScanAsset["result"]) => {
    if (!matchFilter) return true;
    if (!result) return false;
    const matched = matchS2ScanRules(result);
    return matchFilter === "matched" ? matched.length > 0 : matched.includes(matchFilter);
  };
  const filteredAssets = assets.filter((asset) => (stageFilter === "全部" || asset.result?.stage === stageFilter) && (!matchFilter || asset.scanStatus === "fresh") && matchesFilter(asset.result));

  const reorderAssets = async (sourceKey: string, targetKey: string) => {
    if (stageFilter !== "全部") {
      setMessage("请先显示全部资产后再调整顺序。");
      return;
    }
    const sourceIndex = assets.findIndex((asset) => asset.assetKey === sourceKey);
    const targetIndex = assets.findIndex((asset) => asset.assetKey === targetKey);
    if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex) return;
    const nextAssets = [...assets];
    const [moved] = nextAssets.splice(sourceIndex, 1);
    nextAssets.splice(targetIndex, 0, moved);
    setReordering(true);
    try {
      await onReorder(nextAssets.map((asset) => asset.assetKey));
      setMessage("显示顺序已保存。");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "保存显示顺序失败，请稍后重试");
    } finally {
      setReordering(false);
    }
  };

  const moveAsset = (assetKey: string, direction: -1 | 1) => {
    if (stageFilter !== "全部") {
      setMessage("请先显示全部资产后再调整顺序。");
      return;
    }
    const index = assets.findIndex((asset) => asset.assetKey === assetKey);
    const target = assets[index + direction];
    if (target) void reorderAssets(assetKey, target.assetKey);
  };

  const submitLookup = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCandidate(null);
    setMessage(null);
    setQuerying(true);
    try {
      const asset = await onLookup(region, code);
      setCandidate(asset);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "资产代码查询失败，请稍后重试");
    } finally {
      setQuerying(false);
    }
  };

  const addCandidate = async () => {
    if (!candidate || atLimit) return;
    setAdding(true);
    setMessage(null);
    try {
      const status = await onAdd(candidate.assetKey);
      setMessage(typeof status === "object"
        ? `已加入 ${candidate.displayCode}，但即时计算未完成：${status.error}`
        : status === "waiting"
          ? `已加入 ${candidate.displayCode}，该资产正在计算，请稍后刷新。`
          : `已加入 ${candidate.displayCode}，阶段结果已更新。`);
      setCandidate(null);
      setCode("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "加入失败，请稍后重试");
    } finally {
      setAdding(false);
    }
  };

  const scanAsset = async (asset: MyScanAsset) => {
    setScanning(asset.assetKey);
    setMessage(null);
    try {
      const status = await onScan(asset.assetKey);
      setMessage(status === "fresh" ? `${asset.displayCode} 的阶段结果已更新。` : `${asset.displayCode} 正在计算，请稍后刷新。`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "即时计算失败，请稍后重试");
    } finally {
      setScanning(null);
    }
  };

  const removeAsset = async (asset: MyScanAsset) => {
    setRemoving(asset.assetKey);
    setMessage(null);
    try {
      await onRemove(asset.assetKey);
      setMessage(`已从我的扫描移除 ${asset.displayCode}。`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "移除失败，请稍后重试");
    } finally {
      setRemoving(null);
    }
  };

  return (
    <section className="my-scan-page" aria-labelledby="my-scan-title">
      <div className="my-scan-head">
        <span className="section-kicker">STAGE SCAN · WATCHLIST</span>
        <div className="my-scan-toolbar">
          <h2 id="my-scan-title">我的自选资产</h2>
          <div className="my-scan-region-tabs" role="group" aria-label="选择资产市场">
            {regions.map((item) => (
              <button key={item} type="button" className={region === item ? "active" : ""} onClick={() => { setRegion(item); setCandidate(null); setMessage(null); }} aria-pressed={region === item}>{item}</button>
            ))}
          </div>
          <form className="my-scan-search" onSubmit={submitLookup}>
            <input aria-label="资产代码" list="my-scan-index-code-options" value={code} onChange={(event) => setCode(event.target.value)} placeholder={placeholders[region]} autoComplete="off" maxLength={20} disabled={querying} />
            <datalist id="my-scan-index-code-options">{indexCodeOptionsFor(region).map((indexCode: string) => <option key={indexCode} value={indexCode} />)}</datalist>
            <button type="submit" disabled={querying || !code.trim()}><Search size={16} />{querying ? "验证中…" : "查询"}</button>
          </form>
          <div className="my-scan-count"><strong>{assets.length}</strong><span>/ 20</span></div>
        </div>
        {candidate && (
          <div className="my-scan-candidate" aria-live="polite">
            <div><strong>{candidate.displayCode}</strong><span>{candidate.name}</span><small>{candidate.region} · {candidate.exchange} · {candidate.primaryProvider}</small></div>
            <button type="button" onClick={addCandidate} disabled={adding || atLimit}><Plus size={16} />{atLimit ? "已达20个上限" : adding ? "加入并计算中…" : "加入我的扫描"}</button>
          </div>
        )}
        {message && <p className="my-scan-message" role="status">{message}</p>}
      </div>

      <div className="my-scan-match-head"><h3>阶段匹配</h3><button type="button" onClick={() => setMatchFilter(null)} aria-pressed={matchFilter === null}>全部结果</button></div>
      <div className="my-scan-match-summary" aria-label="S2阶段匹配结果">
        <button type="button" className={`radar-rule-card radar-rule-all ${matchFilter === "matched" ? "selected" : ""}`} aria-pressed={matchFilter === "matched"} onClick={() => setMatchFilter(matchFilter === "matched" ? null : "matched")}><span>本周匹配</span><strong>{matchCount("matched")}</strong><small>不重复资产</small></button>
        {matchRules.map((rule) => <button key={rule.id} type="button" className={`radar-rule-card radar-rule-${rule.id} ${matchFilter === rule.id ? "selected" : ""}`} aria-pressed={matchFilter === rule.id} onClick={() => setMatchFilter(matchFilter === rule.id ? null : rule.id)}><span>{rule.label}</span><strong>{matchCount(rule.id)}</strong><small>{rule.description}</small></button>)}
      </div>

      <div className="my-scan-list-head">
        <div><h3>资产列表</h3><p>使用卡片右上角的箭头调整显示顺序；相同代码在全站只计算一次。</p></div>
        <section className="stage-distribution my-scan-stage-distribution" aria-label={`我的扫描四阶段占比分布，按 ${analyzedTotal} 个已有结果的资产计算`}>
          <div className="distribution-bar">
            {stages.map((stage) => {
              const percent = analyzedTotal ? Math.round((stageCounts[stage] / analyzedTotal) * 100) : 0;
              const selected = stageFilter === stage;
              const muted = stageFilter !== "全部" && !selected;
              return (
                <button
                  key={stage}
                  type="button"
                  className={`distribution-segment ${selected ? "selected" : ""} ${muted ? "muted" : ""}`}
                  style={{ background: `color-mix(in srgb, ${stageColors[stage]} 14%, var(--canvas))` }}
                  onClick={() => setStageFilter(selected ? "全部" : stage)}
                  aria-pressed={selected}
                  aria-label={`${stage} ${stageSeasons[stage]}，占比 ${percent}%，${stageCounts[stage]} 个资产`}
                >
                  <span className="distribution-fill" aria-hidden="true" style={{ width: `${percent}%`, background: stageColors[stage] }} />
                  <span className="distribution-label"><b style={{ color: percent === 100 ? "#fff" : stageColors[stage], textShadow: percent === 100 ? "none" : undefined }}>{stage} {stageSeasons[stage]}</b></span>
                  <span className="distribution-value"><strong>{percent}%</strong></span>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {loadError ? (
        <div className="my-scan-empty error"><p>{loadError}</p><button type="button" onClick={() => void onReload()}>重新读取</button></div>
      ) : loading && !assets.length ? (
        <div className="my-scan-empty"><p>正在读取我的扫描…</p></div>
      ) : !assets.length ? (
        <div className="my-scan-empty"><Search size={26} /><h3>还没有添加资产</h3><p>先选择市场，再输入精确资产代码。最多可添加20个。</p></div>
      ) : !filteredAssets.length ? (
        <div className="my-scan-empty"><Search size={26} /><h3>当前没有{stageFilter}资产</h3><p>再次点击已选阶段可恢复显示全部资产。</p></div>
      ) : (
        <div className="my-scan-grid">
          {filteredAssets.map((asset) => {
            const result = asset.result;
            const assetIndex = assets.findIndex((item) => item.assetKey === asset.assetKey);
            const staleAfterFailure = asset.scanStatus === "error" && Boolean(result);
            const observationLabel = result?.observationStage === "UNCONFIRMED"
              ? result.observation.match(/^S[1-4]/)?.[0] ?? result.observation
              : result?.observationStage;
            const observationStage = observationLabel?.match(/^S[1-4]/)?.[0] as keyof typeof stageColors | undefined;
            const maDirection = result ? momentumDirection(result.momentum) : "";
            const maColor = maDirection === "上升" ? stageColors.S2 : maDirection === "下降" ? stageColors.S4 : undefined;
            const openResult = () => {
              if (result) window.open(tradingViewChartUrlFor(result), "_blank", "noopener,noreferrer");
            };
            return (
              <article
                key={asset.assetKey}
                className={`my-scan-card ${result ? `stage-${result.stage.toLowerCase()} clickable` : "pending"}`}
                role={result ? "link" : undefined}
                tabIndex={result ? 0 : undefined}
                aria-label={result ? `${asset.displayCode} ${asset.name}，在TradingView新标签页打开` : undefined}
                onClick={result ? openResult : undefined}
                onKeyDown={result ? (event) => {
                  if (event.currentTarget !== event.target || (event.key !== "Enter" && event.key !== " ")) return;
                  event.preventDefault();
                  openResult();
                } : undefined}
              >
                <div className="my-scan-card-head">
                  <div><span>{asset.region}</span><small>{asset.exchange}</small></div>
                  <div className="my-scan-card-actions">
                    <button type="button" className="my-scan-order-button" onClick={(event) => { event.stopPropagation(); moveAsset(asset.assetKey, -1); }} disabled={reordering || assetIndex <= 0} aria-label={`前移 ${asset.displayCode}`} title="前移"><ChevronLeft size={15} /></button>
                    <small className="my-scan-position">{assetIndex + 1}</small>
                    <button type="button" className="my-scan-order-button" onClick={(event) => { event.stopPropagation(); moveAsset(asset.assetKey, 1); }} disabled={reordering || assetIndex >= assets.length - 1} aria-label={`后移 ${asset.displayCode}`} title="后移"><ChevronRight size={15} /></button>
                    <button type="button" className="my-scan-remove-button" onClick={(event) => { event.stopPropagation(); void removeAsset(asset); }} disabled={removing === asset.assetKey} aria-label={`移除 ${asset.displayCode}`}><Trash2 size={15} /></button>
                  </div>
                </div>
                <div className="my-scan-card-title"><strong>{asset.displayCode}</strong><span>{asset.name}</span></div>
                {result && asset.scanStatus === "fresh" && matchS2ScanRules(result).length > 0 && <div className="my-scan-match-badges">{matchRules.filter((rule) => matchS2ScanRules(result).includes(rule.id)).map((rule) => <span key={rule.id}>{rule.label}</span>)}</div>}
                {result ? (
                  <>
                    <dl className="my-scan-card-meta">
                      <div><dt>当前阶段</dt><dd><b style={{ color: stageColors[result.stage] }}>{result.subStage}</b> · {result.stageDetail}</dd></div>
                      <div><dt>主阶段持续</dt><dd>{result.weeks}周</dd></div>
                      <div><dt>本阶段起始时间</dt><dd>{stageConfirmationTimeFor(result)}</dd></div>
                      <div><dt>本周观察</dt><dd style={{ color: observationStage ? stageColors[observationStage] : undefined }}>{observationLabel}</dd></div>
                      <div><dt>30周均线：</dt><dd style={{ color: maColor }}>{maDirection} · 近5周 {result.momentum.toFixed(2)}%</dd></div>
                    </dl>
                    {staleAfterFailure && <p className="my-scan-status warning">本次更新失败，保留上期结果 <button type="button" onClick={(event) => { event.stopPropagation(); void scanAsset(asset); }} disabled={scanning === asset.assetKey}>{scanning === asset.assetKey ? "计算中…" : "立即重试"}</button></p>}
                    {result.dataStatus === "cache" && <p className="my-scan-status warning">沿用市场地图缓存阶段结果</p>}
                  </>
                ) : asset.scanStatus === "error" ? (
                  <div className="my-scan-pending error"><Clock3 size={18} /><strong>数据暂不可用</strong><span>可以立即重试计算。</span><button type="button" onClick={() => void scanAsset(asset)} disabled={scanning === asset.assetKey}>{scanning === asset.assetKey ? "计算中…" : "立即计算"}</button></div>
                ) : (
                  <div className="my-scan-pending"><Clock3 size={18} /><strong>{scanning === asset.assetKey ? "正在计算阶段" : "等待首次计算"}</strong><span>新增资产会即时计算；已有资产可点击下方按钮。</span><button type="button" onClick={() => void scanAsset(asset)} disabled={scanning === asset.assetKey}>{scanning === asset.assetKey ? "计算中…" : "立即计算"}</button></div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
