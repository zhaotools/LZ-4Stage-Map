// Display-only stage wording and palette. Stage and substage calculations remain separate.
export const STAGE_PRESENTATION = {
  S1: { title: "低位整理", season: "春季", color: "#3f7fd2", dark: "#3f7fd2", background: "#e9f1fb" },
  S2: { title: "上升趋势", season: "夏季", color: "#329b57", dark: "#329b57", background: "#e7f5ec" },
  S3: { title: "高位整理", season: "秋季", color: "#d68428", dark: "#d68428", background: "#fcf0e1" },
  S4: { title: "下降趋势", season: "冬季", color: "#d0444e", dark: "#d0444e", background: "#fae9eb" },
};

export function formatMa30Change(momentum) {
  const direction = momentum > 0 ? "上升 ↑" : momentum < 0 ? "下降 ↓" : "持平 →";
  return `${direction} · 5周变化 ${momentum > 0 ? "+" : ""}${momentum.toFixed(2)}%`;
}
