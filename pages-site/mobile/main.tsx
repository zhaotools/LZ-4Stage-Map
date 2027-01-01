import { useEffect, useRef, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { Check, LogOut, Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { getMyScanAssets, getMyScanCount, type MyScanAsset, getMemberProfile, getMemberSession, getMemberSnapshot, isProfileActive, onMemberAuthChange, signInMember, signOutMember, type MemberProfile } from "../../app/lib/member-api";
import { isSupabaseConfigured } from "../../app/lib/supabase";
import { TurnstileWidget } from "../../app/components/turnstile-widget";
import { startWeeklyRefresh, validateSnapshot } from "../../app/lib/weekly-refresh.mjs";
import { Board, aiTabs, aiCount, markets, marketOrder, sections, type Asset, type View } from "./board";
import { ratioAssets } from "./ratios.mjs";
import { SeasonGuide } from "./season-guide";
import { checkRelease } from "./release.mjs";
import "./mobile.css";

const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim();
const appName = "四季地图";
const logo = import.meta.env.BASE_URL + "mobile/stages-v5-192.png";
function Login({ message, reload }: { message: string; reload: () => void }) {
  const [token, setToken] = useState<string | null>(null);
  const [reset, setReset] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setBusy(true);
    try {
      await signInMember(String(data.get("email")), String(data.get("password")), token ?? undefined);
      reload();
    } catch {
      setError("登录失败，请检查邮箱、密码和网络连接");
      setReset(n => n + 1);
      setBusy(false);
    }
  }
  return <main className="gate"><form onSubmit={submit}>
    <img src={logo} width="54" height="54" alt={appName} />
    <h1>{appName}</h1>
    <label>会员邮箱<input name="email" type="email" autoComplete="username" required /></label>
    <label>密码<input name="password" type="password" autoComplete="current-password" required /></label>
    {siteKey && <TurnstileWidget siteKey={siteKey} resetKey={reset} onToken={setToken} />}
    {(error || message) && <p role="alert">{error || message}</p>}
    <button disabled={busy || (!!siteKey && !token)}>{busy ? "正在登录…" : "登录并进入"}</button>
  </form></main>;
}

type Page = View | "watchlist";
function initialView(): Page {
  try {
    const last = localStorage.getItem("lz-mobile-view");
    return last === "watchlist" || last === "aiChina" ? last : markets.find(m => m.key === last)?.key ?? "global";
  } catch { return "global"; }
}

const desktopQuery = window.matchMedia("(min-width: 1200px) and (hover: hover) and (pointer: fine) and (not (horizontal-viewport-segments: 2))");
const collapseKey = "lz-mobile-nav-collapsed";

function App() {
  const [desktop, setDesktop] = useState(desktopQuery.matches);
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem(collapseKey) === "1"; }
    catch { return false; }
  });
  useEffect(() => {
    const update = () => setDesktop(desktopQuery.matches);
    desktopQuery.addEventListener("change", update);
    return () => desktopQuery.removeEventListener("change", update);
  }, []);
  function toggleSidebar() {
    setCollapsed(!collapsed);
    try { localStorage.setItem(collapseKey, collapsed ? "0" : "1"); } catch { /* Private browsing */ }
  }

  useEffect(() => {
    const installed = (navigator as Navigator & { standalone?: boolean }).standalone
      || matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches;
    if (!installed) return;
    const controller = new AbortController();
    const check = () => {
      if (!document.hidden && navigator.onLine) void checkRelease(controller.signal);
    };
    check();
    document.addEventListener("visibilitychange", check);
    window.addEventListener("pageshow", check);
    window.addEventListener("focus", check);
    window.addEventListener("online", check);
    return () => {
      controller.abort();
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("pageshow", check);
      window.removeEventListener("focus", check);
      window.removeEventListener("online", check);
    };
  }, []);

  const [guide, setGuide] = useState(false);
  const [view, setView] = useState(initialView);
  const [data, setData] = useState<{ profile: MemberProfile; assets: Asset[]; entries: MyScanAsset[]; view: Page }>();
  const [badge, setBadge] = useState<{ user: string; count: number }>();
  const userId = data?.profile.user_id;
  const refreshCount = () => {
    if (!userId || view === "watchlist") return;
    void getMyScanCount().then(count => setBadge({ user: userId, count })).catch(() => {});
  };
  useEffect(() => {
    if (!desktop || !userId || view === "watchlist") return;
    refreshCount();
    const resume = () => { if (!document.hidden) refreshCount(); };
    document.addEventListener("visibilitychange", resume);
    return () => document.removeEventListener("visibilitychange", resume);
  }, [desktop, userId, view]);
  const [login, setLogin] = useState<string>();
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const menu = useRef<HTMLDialogElement>(null);
  const reload = () => setVersion(v => v + 1);
  useEffect(() => {
    if (!isSupabaseConfigured) { setFailed(true); return; }
    let user: string | undefined;
    let disposed = false;
    let sequence = 0;
    let expiry: number | undefined;
    function lock(message = "") {
      sequence++;
      setBadge(undefined);
      setData(undefined);
      setLogin(message);
      setFailed(false);
    }
    async function refresh() {
      const ticket = ++sequence;
      const current = () => !disposed && ticket === sequence;
      try {
        const session = await getMemberSession();
        if (!current()) return false;
        if (!session) { lock(); return false; }
        user = session.user.id;
        const [profile, snapshot, entries] = await Promise.all([
          getMemberProfile(),
          view === "watchlist" ? null : getMemberSnapshot<Asset>(view),
          view === "watchlist" ? getMyScanAssets() : [],
        ]);
        if (!current()) return false;
        if (profile.user_id !== user || !isProfileActive(profile)) {
          lock("会员资格未生效或已过期"); return false;
        }
        let assets: Asset[] = [];
        if (view === "watchlist") {
          setBadge({ user, count: entries.length });
        } else {
          if (!snapshot) throw Error("Missing map");
          validateSnapshot(snapshot, "markets");
          if (view === "crossMarket") {
            assets = ratioAssets(snapshot);
          } else {
            const byCode = new Map(snapshot.markets.map(m => [m.code, m]));
            assets = marketOrder[view].map(code => byCode.get(code)).filter((m): m is Asset => !!m);
            if (!assets.length || assets.length !== marketOrder[view].length) throw Error("Incomplete map");
          }
        }
        clearTimeout(expiry);
        if (profile.role !== "admin" && profile.expires_at) {
          expiry = window.setTimeout(() => {
            if (!isProfileActive(profile)) lock("会员资格已过期");
            else void refresh();
          }, Math.min(2147483647, Date.parse(profile.expires_at) - Date.now() + 1));
        }
        setLogin(undefined);
        setFailed(false);
        setData({ profile, assets, entries, view });
        try { localStorage.setItem("lz-mobile-view", view); } catch { /* Private browsing */ }
        return true;
      } catch {
        if (current()) { setData(undefined); setLogin(undefined); setFailed(true); }
        return false;
      }
    }
    const unsubscribe = onMemberAuthChange(session => {
      if (!session) lock();
      else if (user && user !== session.user.id) { setData(undefined); reload(); }
    });
    const weekly = startWeeklyRefresh(refresh);
    const resume = () => { if (!document.hidden) void refresh(); };
    const poll = view === "watchlist" && !guide ? window.setInterval(() => {
      if (!document.hidden && navigator.onLine) void refresh();
    }, 60_000) : undefined;
    const restore = (e: PageTransitionEvent) => { if (e.persisted) resume(); };
    if (!navigator.onLine) setFailed(true);
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("online", resume);
    window.addEventListener("pageshow", restore);
    return () => {
      disposed = true;
      clearTimeout(expiry);
      unsubscribe();
      weekly.stop();
      window.clearInterval(poll);
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("online", resume);
      window.removeEventListener("pageshow", restore);
    };
  }, [view, version, guide]);

  if (login !== undefined) return <Login message={login} reload={() => { setLogin(undefined); reload(); }} />;
  if (failed) return <main className="gate"><section>{view === "crossMarket" ? "跨市场数据暂时无法加载，请重试" : "暂时无法加载行情，请检查网络"}
    <button onClick={() => { setFailed(false); reload(); }}>重新加载</button>
    <button onClick={() => { setFailed(false); setView("global"); reload(); }}>返回全球市场</button>
    <button onClick={() => setLogin("")}>重新登录</button></section></main>;
  const isAI = view === "aiIndustry" || view === "aiChina";
  const menuView = isAI ? "aiIndustry" : view;
  if (!data || (!desktop && !isAI && data.view !== view)) return <main className="gate" role="status">正在加载四季地图</main>;
  const title = guide ? "四季框架" : view === "watchlist" ? "我的自选" : markets.find(m => m.key === menuView)?.name;
  const navigation = (
    <nav aria-label="市场导航">
      <header><strong>{appName}</strong>
        {desktop
          ? <button aria-label="收起菜单" title="收起菜单" onClick={toggleSidebar}><PanelLeftClose size={19}/></button>
          : <button aria-label="关闭菜单" onClick={() => menu.current?.close()}><X /></button>}
      </header>
      <div className="market-list">
        {sections.map(section => <section key={section.title} aria-label={section.title}>
          <h2>{section.title}</h2>
          {section.items.map(m => <button key={m.key} aria-current={!guide && m.key === menuView} onClick={() => {
            menu.current?.close();
            setGuide(false);
            if (m.key !== menuView) setView(m.key);
          }}>
            {m.name}
            {!desktop && !guide && m.key === menuView && <Check size={16}/>}
            <small>{m.key === "aiIndustry" ? aiCount : m.key === data.view ? data.assets.length : marketOrder[m.key].length}</small>
          </button>)}
        </section>)}
        <section aria-label="个人中心">
          <h2>个人中心</h2>
          <button aria-current={!guide && view === "watchlist"} onClick={() => {
            menu.current?.close();
            if (view === "watchlist" && !guide) reload();
            setGuide(false);
            setView("watchlist");
          }}>
            我的自选{!desktop && !guide && view === "watchlist" && <Check size={16}/>}
            {badge && badge.user === userId && <small>{badge.count}</small>}
          </button>
          <button aria-current={guide} onClick={() => { menu.current?.close(); setGuide(true); }}>
            四季框架{!desktop && guide && <Check size={16}/>}
          </button>
        </section>
      </div>
      <footer><span>{data.profile.display_name}</span><button onClick={async () => {
        menu.current?.close();
        try { await signOutMember(); } catch { window.alert("退出失败，请检查网络后重试"); }
      }}><LogOut size={16}/>退出登录</button></footer>
    </nav>
  );
  return <main className={desktop ? "app desktop" : "app"}>
    {desktop && !collapsed && navigation}
    <header>
      {desktop ? <>
        {collapsed && <button aria-label="展开菜单" title="展开菜单" onClick={toggleSidebar}><PanelLeftOpen size={20}/></button>}
        <strong>{title}</strong>
      </> : <>
        <button aria-label="切换市场" onClick={() => { refreshCount(); menu.current?.showModal(); }}><Menu size={22}/>{title}</button>
        {(!isAI || guide) && <span>{appName}</span>}
      </>}
      {isAI && !guide && <div className="industry-tabs" role="group" aria-label="人工智能">
        {aiTabs.map(({ key, label }) => <button key={key} aria-pressed={view === key} onClick={() => setView(key)}>
          {label} <small>{marketOrder[key].length}</small>
        </button>)}
      </div>}
    </header>
    {guide ? <SeasonGuide /> : data.view !== view
      ? <div className="loading-market" role="status">正在加载{title}</div>
      : view !== "watchlist" ? <Board key={data.profile.user_id + view} view={view} assets={data.assets} />
      : data.entries.length ? <Board key={data.profile.user_id + view} view={view} entries={data.entries} userId={data.profile.user_id} />
      : <section className="watch-empty"><h1>还没有自选资产</h1><p>在网页版「自选扫描」中添加资产后，这里会自动同步。</p></section>}
    {!desktop && <dialog ref={menu} aria-label="市场导航" onClick={e => { if (e.target === menu.current) menu.current.close(); }}>
      {navigation}
    </dialog>}
  </main>;
}
createRoot(document.getElementById("root")!).render(<App/>);
