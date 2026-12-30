// The installed app may outlive multiple revisions of the ratio basket.
// Use the order and groups from the same member snapshot as the stages.
export function ratioRows(assets) {
  const lengths = [];
  let previous;
  for (const item of assets) {
    if (!lengths.length || item.region !== previous || lengths.at(-1) === 4) lengths.push(0);
    lengths[lengths.length - 1]++;
    previous = item.region;
  }
  return lengths;
}

export function ratioAssets(snapshot) {
  if (snapshot.viewKey !== "crossMarket" || !snapshot.markets.length) throw Error("Missing ratio snapshot");
  const seen = new Set();
  for (const item of snapshot.markets) {
    if (!item?.code || seen.has(item.code) || !item.region || !/^S[1-4]$/.test(item.stage) ||
        !Number.isFinite(item.momentum) || !Number.isFinite(Date.parse(item.stageAsOf)) || !(item.weeks > 0)) {
      throw Error("Invalid ratio snapshot");
    }
    seen.add(item.code);
  }
  return snapshot.markets;
}
