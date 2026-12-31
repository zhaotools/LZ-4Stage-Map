import { useRef } from "react";
import { Maximize2, X } from "lucide-react";
import { STAGE_PRESENTATION } from "../../app/lib/stage-presentation.mjs";

const descriptions = {
  S1: "下跌后转为整理，方向尚未明确。留意价格与 30 周均线的变化，低位整理不等于已经见底。",
  S2: "价格呈上升结构，重点看趋势能否延续。短期仍可能出现回撤。",
  S3: "价格在高位反复整理，原有上升结构出现变化。高位整理不等于已经见顶。",
  S4: "价格呈下降结构，重点看下行压力是否减弱。进入下降期不代表价格一定会继续下跌。",
};
const curve = import.meta.env.BASE_URL + "lz-4stage-substages.png";
const alt = "四季曲线展示低位整理、上升、高位整理和下降中的细分阶段位置，以及 30 周移动平均线";

export function SeasonGuide() {
  const zoom = useRef<HTMLDialogElement>(null);
  return <article className="season-guide" aria-label="四季框架">
    <section className="seasons" aria-label="四季介绍">
      {(Object.keys(descriptions) as (keyof typeof descriptions)[]).map(stage => {
        const { title, season, color, background } = STAGE_PRESENTATION[stage];
        return <section key={stage} style={{ background, borderTopColor: color }}>
          <h2 style={{ color }}>{title} {stage}｜{season}</h2>
          <p>{descriptions[stage]}</p>
        </section>;
      })}
    </section>
    <section className="season-chart">
      <h2>四季曲线</h2>
      <p>图中标出了典型走势中各细分阶段的大致位置。实际阶段不一定依次出现，30 周均线也不是唯一判断依据。</p>
      <button aria-label="放大四季曲线" onClick={() => zoom.current?.showModal()}>
        <img src={curve} alt={alt} />
        <Maximize2 size={18} />
      </button>
    </section>
    <dialog className="curve-zoom" aria-label="四季曲线大图" ref={zoom}>
      <button aria-label="关闭大图" onClick={() => zoom.current?.close()}><X /></button>
      <img src={curve} alt={alt} />
    </dialog>
  </article>;
}
