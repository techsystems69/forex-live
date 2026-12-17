"use client";

import Image from "next/image";
import { formatRate, rateDecimals } from "@/lib/format-rate";
import { tickerFontCss, type TickerDirection, type TickerSpeed } from "@/lib/ticker-style";
import { SCROLL_SPEEDS, tvPalette, type AdFit, type ScrollSpeed, type TvPalette } from "@/lib/tv-theme";
import LockScreen from "./LockScreen";
import Ticker from "./Ticker";
import { useEffect, useMemo, useRef, useState } from "react";

// ─── Types ────────────────────────────────────────────────────────────────────

interface TickerItem {
  message: string;
  text_color?: string | null;
  font_family?: string | null;
  font_size?: number | null;
}

interface CustomerInfo {
  name: string;
  business_name: string | null;
  logo_url: string | null;
  primary_color: string;
  base_currency: string;
}

interface ColumnDef {
  key: string;
  label: string;
  color: string;
  visible: boolean;
  order: number;
  is_builtin: boolean;
}

interface CurrencyRate {
  code: string;
  name: string;
  flag_path: string;
  decimal_places: number;
  buy: number;
  sell: number;
  transfer: number;
  extra_values?: Record<string, number>;
  prev_buy?: number | null;
  prev_sell?: number | null;
  prev_transfer?: number | null;
}

interface AdItem {
  id: string;
  file_url: string;
  file_type: "image" | "video";
  duration_seconds: number;
}

interface TVData {
  status: "ok" | "not_found" | "expired" | "locked" | "awaiting_password";
  bg_color?: string | null;
  rate_motion?: "pages" | "scroll";
  scroll_speed?: ScrollSpeed;
  ad_fit?: AdFit;
  screen_layout?: string;
  branch_name?: string;
  screen_orientation?: string;
  rates_per_page?: number | null;
  customer?: CustomerInfo;
  currencies?: CurrencyRate[];
  ads?: AdItem[];
  ticker?: (string | TickerItem)[];
  ticker_speed?: TickerSpeed;
  ticker_direction?: TickerDirection;
  template_columns?: ColumnDef[];
}

// ─── Constants ────────────────────────────────────────────────────────────────

const POLL_INTERVAL_MS = 30_000;
const HEARTBEAT_INTERVAL_MS = 30_000;
const RATE_PAGE_INTERVAL_MS = 8000;
const ORANGE = "#ef6c21";
const INK = "#17131a";
const WHITE = "#ffffff";
const PAPER = "#f2eee8";
/** ▲ or ▼ for the way a rate last moved. Keeps its space when there is nothing to show, so digits stay lined up. */
function Trend({ value, previous, palette }: { value: number; previous: number | null | undefined; palette: TvPalette }) {
  const direction = previous && previous > 0 && value !== previous ? (value > previous ? "up" : "down") : null;
  return (
    <svg
      viewBox="0 0 10 10"
      role={direction ? "img" : undefined}
      aria-label={direction ? (direction === "up" ? "Went up" : "Went down") : undefined}
      aria-hidden={direction ? undefined : true}
      style={{ display: "inline-block", width: "0.42em", height: "0.42em", marginRight: "0.18em", verticalAlign: "0.12em", visibility: direction ? "visible" : "hidden" }}
    >
      <path d={direction === "down" ? "M0 1h10L5 9.5z" : "M0 9h10L5 .5z"} fill={direction === "down" ? palette.down : palette.up} />
    </svg>
  );
}

const BUY_COLOR = "#16a34a";
const SELL_COLOR = "#dc2626";

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** The previous value, rounded like the shown one, so changes too small to see get no arrow. */
function previousRate(rate: CurrencyRate, key: string): number | null {
  const previous = (rate as unknown as Record<string, number | null | undefined>)[`prev_${key}`];
  if (previous == null) return null;
  const current = (rate as unknown as Record<string, number>)[key] ?? 0;
  return Number(Number(previous).toFixed(rateDecimals(current, rate.decimal_places)));
}

function columnValue(rate: CurrencyRate, col: ColumnDef): number {
  return col.is_builtin
    ? (rate as unknown as Record<string, number>)[col.key] ?? 0
    : rate.extra_values?.[col.key] ?? 0;
}

function getOrCreateSessionKey(): string {
  const KEY = "tv_session_key";
  try {
    const existing = localStorage.getItem(KEY);
    if (existing) return existing;
    const key = crypto.randomUUID();
    localStorage.setItem(KEY, key);
    return key;
  } catch {
    return crypto.randomUUID();
  }
}

function useWindowSize() {
  const [size, setSize] = useState({
    width: typeof window !== "undefined" ? window.innerWidth : 1920,
    height: typeof window !== "undefined" ? window.innerHeight : 1080,
  });
  useEffect(() => {
    const handler = () => setSize({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, []);
  return size;
}

function RotationWrapper({ needsRotation, children }: { needsRotation: boolean; children: React.ReactNode }) {
  if (!needsRotation) return <>{children}</>;
  return (
    <div style={{ position: "fixed", inset: 0 }}>
      <div
        style={{
          position: "absolute",
          width: "100vh",
          height: "100vw",
          top: "calc(50vh - 50vw)",
          left: "calc(50vw - 50vh)",
          transform: "rotate(90deg)",
          transformOrigin: "center center",
          overflow: "hidden",
        }}
      >
        {children}
      </div>
    </div>
  );
}

function useDateTime() {
  const [dt, setDt] = useState({ time: "", date: "" });
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setDt({
        time: now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }),
        date: now.toLocaleDateString("en-GB", {
          weekday: "short",
          day: "numeric",
          month: "short",
          year: "numeric",
        }),
      });
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);
  return dt;
}

// ─── Full-screen state screens ────────────────────────────────────────────────

function FullScreen({ title, body }: { title: string; body: string }) {
  return (
    <div
      style={{
        width: "100vw",
        height: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: PAPER,
        fontFamily: "'Barlow', sans-serif",
        gap: "1.5vh",
      }}
    >
      <div style={{ fontSize: "clamp(20px, 2vw, 80px)", fontWeight: 700, color: INK }}>
        {title}
      </div>
      {body && (
        <div style={{ fontSize: "clamp(12px, 1vw, 40px)", color: "#756d78" }}>{body}</div>
      )}
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&family=Barlow:wght@500;600;700&family=Roboto+Mono:wght@500;700&display=swap');`}</style>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function LiveDisplay({ token }: { token: string | null }) {
  const [tvData, setTvData] = useState<TVData | null>(null);
  const [loading, setLoading] = useState(!!token);
  const [reload, setReload] = useState(0);
  const [ratePage, setRatePage] = useState(0);
  const [ratesChanging, setRatesChanging] = useState(false);
  const [adIndex, setAdIndex] = useState(0);
  const { time, date } = useDateTime();
  const sessionKeyRef = useRef<string>("");

  // ── Data polling ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (!token) return;

    let cancelled = false;

    const fetchData = async () => {
      try {
        const res = await fetch(`/api/tv/data?token=${encodeURIComponent(token)}`);
        const json: TVData = await res.json();
        // A server error carries no status: keep showing the last good rates.
        if (!cancelled && json.status) setTvData(json);
      } catch {
        // keep stale data on network error
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchData();
    const t = setInterval(fetchData, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, [token, reload]);

  // ── Heartbeat ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!token) return;

    sessionKeyRef.current = getOrCreateSessionKey();

    const beat = () => {
      fetch("/api/tv/heartbeat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, session_key: sessionKeyRef.current }),
      }).catch(() => {});
    };

    beat();
    const t = setInterval(beat, HEARTBEAT_INTERVAL_MS);
    return () => clearInterval(t);
  }, [token, reload]);

  // ── Derived values needed by hooks (computed before any early return) ──────
  const isPortrait = (tvData?.screen_orientation ?? "landscape") === "portrait";
  const { width: windowWidth, height: windowHeight } = useWindowSize();
  // When portrait layout is active on a physical landscape screen, rotate 90°
  const needsRotation = isPortrait && windowWidth > windowHeight;
  // Use the long dimension as the effective height for rate-per-page calculation
  const portraitDisplayHeight = needsRotation ? windowWidth : windowHeight;
  // Anything else, including the old 'portrait' value, gets the standard split.
  const savedLayout = tvData?.screen_layout;
  const layout =
    savedLayout === "rates-wide" || savedLayout === "rates-full" || savedLayout === "ads-full"
      ? savedLayout
      : "split-standard";
  // Upright screens stack rates over ads, so a taller rates area holds more rows (standard is 65%).
  const uprightRowShare = layout === "rates-full" ? 100 / 65 : layout === "rates-wide" ? 75 / 65 : 1;
  const autoRatesPerPage = isPortrait
    ? Math.round(Math.min(Math.max(8, Math.round(portraitDisplayHeight / 240)), 16) * uprightRowShare)
    : Math.min(Math.max(7, Math.round(windowHeight / 180)), 16);
  const RATES_PER_PAGE = tvData?.rates_per_page ?? autoRatesPerPage;
  // Scale row-level font sizes down when showing more items than auto-detected baseline
  const densityScale = autoRatesPerPage / RATES_PER_PAGE;
  const currencies = tvData?.currencies ?? [];
  const ads = useMemo(() => tvData?.ads ?? [], [tvData]);
  // Scrolling only makes sense when the rates do not all fit at once.
  const scrolling = tvData?.rate_motion === "scroll" && currencies.length > RATES_PER_PAGE;
  const totalRatePages = Math.max(Math.ceil(currencies.length / RATES_PER_PAGE), 1);

  // ── Rate page cycling ─────────────────────────────────────────────────────
  useEffect(() => {
    if (currencies.length === 0 || scrolling) return;
    let transitionTimer: ReturnType<typeof setTimeout> | undefined;
    const pageTimer = setInterval(() => {
      setRatesChanging(true);
      transitionTimer = setTimeout(() => {
        setRatePage((p) => (p + 1) % totalRatePages);
        setRatesChanging(false);
      }, 350);
    }, RATE_PAGE_INTERVAL_MS);
    return () => {
      clearInterval(pageTimer);
      if (transitionTimer) clearTimeout(transitionTimer);
    };
  }, [totalRatePages, currencies.length, scrolling]);

  // ── Ad cycling (timer for images; videos advance via onEnded) ────────────
  useEffect(() => {
    if (ads.length === 0) return;
    const currentAd = ads[adIndex];
    if (!currentAd || currentAd.file_type === "video") return;
    const duration = (currentAd.duration_seconds ?? 10) * 1000;
    const t = setTimeout(() => {
      setAdIndex((i) => (i + 1) % ads.length);
    }, duration);
    return () => clearTimeout(t);
  }, [adIndex, ads]);

  // ── Guard states ──────────────────────────────────────────────────────────
  if (!token) {
    return (
      <FullScreen
        title="Screen not configured"
        body="Add ?token=YOUR_SCREEN_TOKEN to the URL, or scan the QR code from your admin panel."
      />
    );
  }
  if (loading) {
    return <FullScreen title="Loading…" body="" />;
  }
  if (!tvData || tvData.status === "not_found") {
    return (
      <FullScreen
        title="Invalid token"
        body="This screen is not linked to any branch. Re-scan the QR code."
      />
    );
  }
  if (tvData.status === "locked") {
    return <LockScreen token={token} onUnlocked={() => setReload((n) => n + 1)} />;
  }
  if (tvData.status === "awaiting_password") {
    return <FullScreen title="Screen not activated" body="Your provider needs to set a password for this screen." />;
  }
  if (tvData.status === "expired") {
    return (
      <FullScreen
        title="Subscription expired"
        body="Please contact your service provider to renew."
      />
    );
  }

  // ── Display values ────────────────────────────────────────────────────────
  const customer = tvData.customer!;
  const ticker = tvData.ticker ?? [];
  const palette = tvPalette(tvData.bg_color);
  const brandColor = customer.primary_color || "#4c195a";
  const PURPLE = palette.on(brandColor);
  const displayName = customer.business_name || customer.name;
  const branchName = tvData.branch_name ?? "";

  // Resolve visible columns from template or fall back to hardcoded defaults
  const chosenColumns: ColumnDef[] = tvData.template_columns
    ? tvData.template_columns.filter((c) => c.visible).sort((a, b) => a.order - b.order)
    : [
        { key: "buy",      label: "BUY",      color: BUY_COLOR,  visible: true, order: 0, is_builtin: true },
        { key: "sell",     label: "SELL",     color: SELL_COLOR, visible: true, order: 1, is_builtin: true },
        { key: "transfer", label: "TRANSFER", color: brandColor, visible: true, order: 2, is_builtin: true },
      ];
  const visibleColumns = chosenColumns.map((c) => ({ ...c, color: palette.on(c.color) }));

  // A page number left over from a longer list falls back to the first page.
  const page = ratePage < totalRatePages ? ratePage : 0;
  // When scrolling, the list is drawn twice so it can loop without a gap.
  const visibleRates = scrolling
    ? [...currencies, ...currencies]
    : currencies.slice(page * RATES_PER_PAGE, (page + 1) * RATES_PER_PAGE);
  const scrollSeconds = currencies.length * (SCROLL_SPEEDS[tvData.scroll_speed ?? "normal"] ?? SCROLL_SPEEDS.normal);
  const tickerItems: TickerItem[] = (
    ticker.length > 0 ? ticker : ["Exchange rates shown are for reference only"]
  ).map((t) => (typeof t === "string" ? { message: t } : t));

  // ── Layout resolution ─────────────────────────────────────────────────────
  // Wide screens put rates and ads side by side; upright screens stack them.
  // "Ads only" gives the whole screen to the ads: no header, rates or ticker.
  const adsOnly   = layout === 'ads-full'
  const showRates = !adsOnly
  const showAds   = layout !== 'rates-full'
  const adStyle: React.CSSProperties = { ...promotionMedia, objectFit: tvData.ad_fit ?? "contain" }

  // ── Portrait-aware styles ──────────────────────────────────────────────────
  // In portrait, vw units become tiny (narrow screen) — swap to vh/vmin throughout.
  // Rate numbers also need to be capped by column width so they never overflow.

  const split = layout === 'rates-wide' ? [75, 25] : layout === 'split-standard' ? [64, 36] : null
  const mainStyle: React.CSSProperties = {
    minHeight: 0,
    display: "grid",
    gridTemplateColumns: !isPortrait && split ? `${split[0]}% ${split[1]}%` : "minmax(0, 1fr)",
    // Upright: the ads get the bottom 35%, or 25% when the rates are given more room.
    gridTemplateRows: isPortrait && split ? `minmax(0, 1fr) ${layout === 'rates-wide' ? 25 : 35}%` : "minmax(0, 1fr)",
  }

  // Narrower currency column in portrait gives each rate column more room
  const colsGrid = isPortrait
    ? `1.1fr repeat(${visibleColumns.length}, 1fr)`
    : `1.3fr repeat(${visibleColumns.length}, 1fr)`;

  // Scale row-level fonts by densityScale so more rows = proportionally smaller text.
  // Header row stays fixed; only row content (rates, currency, flag) scales.
  // vmax = long axis, vmin = short axis — correct for both native portrait and rotated landscape
  const ds = densityScale;
  // The widest number, with its arrow, has to fit inside one column on one line.
  const longestRate = Math.max(
    4,
    ...currencies.flatMap((rate) =>
      visibleColumns.map((col) => formatRate(columnValue(rate, col), rate.decimal_places).length),
    ),
  );
  const ratesWidth = isPortrait ? 91 : (split ? split[0] : 100) - 3.2;
  const columnWidth = ratesWidth / ((isPortrait ? 1.1 : 1.3) + visibleColumns.length);
  const fitSize = `${(columnWidth / (longestRate * 0.47 + 0.8)).toFixed(2)}${isPortrait ? "vmin" : "vw"}`;
  const ratesCellFontSize = isPortrait
    ? `clamp(10px, min(${(3.5 * ds).toFixed(2)}vmax, ${(30 * ds / (1.1 + visibleColumns.length)).toFixed(2)}vmin, ${fitSize}), ${Math.round(140 * ds)}px)`
    : `clamp(14px, min(${(3.2 * ds).toFixed(2)}vw, ${fitSize}), ${Math.round(140 * ds)}px)`;

  // Upright columns are narrow, so the longest heading sets the limit there.
  const longestLabel = Math.max(8, ...visibleColumns.map((col) => col.label.length));
  const headerCellFontSize = isPortrait
    ? `clamp(12px, min(1.7vmax, ${(columnWidth / (longestLabel * 0.7)).toFixed(2)}vmin), 68px)`
    : "clamp(18px, 1.9vw, 80px)";
  const uprightCurrencyWidth = (91 * 1.1) / (1.1 + visibleColumns.length);
  const currencyCodeFontSize = isPortrait
    ? `clamp(12px, min(${(2.3 * ds).toFixed(2)}vmax, ${(uprightCurrencyWidth * 0.3).toFixed(2)}vmin), ${Math.round(88 * ds)}px)`
    : `clamp(14px, ${(2.2 * ds).toFixed(2)}vw, ${Math.round(100 * ds)}px)`;
  const currencyNameFontSize = isPortrait
    ? `clamp(7px, min(${(1.1 * ds).toFixed(2)}vmax, ${(uprightCurrencyWidth * 0.12).toFixed(2)}vmin), ${Math.round(34 * ds)}px)`
    : `clamp(9px, ${(1.1 * ds).toFixed(2)}vw, ${Math.round(44 * ds)}px)`;
  const flagWidth = isPortrait
    ? `clamp(18px, min(${(2.1 * ds).toFixed(2)}vmax, ${(uprightCurrencyWidth * 0.25).toFixed(2)}vmin), ${Math.round(88 * ds)}px)`
    : `clamp(24px, ${(2.8 * ds).toFixed(2)}vw, ${Math.round(110 * ds)}px)`;

  const promotionPanelStyle: React.CSSProperties = adsOnly
    ? { ...promotionPanel, borderLeft: "none" }
    : isPortrait
      ? { ...promotionPanel, borderLeft: "none", borderTop: `3px solid ${palette.line}` }
      : { ...promotionPanel, borderLeft: `3px solid ${palette.line}` }

  // Per-element portrait overrides (p-prefixed = portrait-aware computed style)
  const pScreen: React.CSSProperties = {
    ...screenStyle,
    gridTemplateRows: adsOnly ? "1fr" : isPortrait ? "8vmax 1fr 5.5vmax" : "10vh 1fr 8vh",
    backgroundColor: palette.bg,
    color: palette.text,
    // When rotated, let the rotation wrapper control outer dimensions
    ...(needsRotation && { width: "100%", height: "100%" }),
  };
  const pHeader: React.CSSProperties = {
    ...header,
    backgroundColor: palette.surface,
    padding: isPortrait ? "0 4.5vmin" : "0 1.6vw",
    gap: isPortrait ? "1.5vmin" : "2vw",
  };
  const pBrand: React.CSSProperties = {
    ...brand,
    gap: isPortrait ? "1.5vmin" : "0.9vw",
  };
  const pLogoStyle: React.CSSProperties = {
    height: isPortrait ? "4vmax" : "6vh",
    maxWidth: isPortrait ? "18vmin" : "10vw",
    objectFit: "contain",
  };
  const pBrandName: React.CSSProperties = {
    ...brandName,
    fontSize: isPortrait ? "clamp(13px, 2.8vmax, 48px)" : "clamp(18px, 1.6vw, 64px)",
  };
  const pHeaderTitle: React.CSSProperties = {
    ...headerTitle,
    color: palette.text,
    fontSize: isPortrait ? "clamp(11px, 1.7vmax, 40px)" : "clamp(20px, 1.8vw, 72px)",
    gap: isPortrait ? "0.8vmax" : "0.65vw",
  };
  const pLiveDot: React.CSSProperties = {
    ...liveDot,
    width: isPortrait ? "1vmax" : "0.8vw",
    height: isPortrait ? "1vmax" : "0.8vw",
    minWidth: isPortrait ? "9px" : "12px",
    minHeight: isPortrait ? "9px" : "12px",
  };
  const pBranchInBrand: React.CSSProperties = {
    color: palette.muted,
    fontFamily: "'Barlow Condensed', sans-serif",
    fontSize: isPortrait ? "clamp(8px, 1.1vmax, 28px)" : "clamp(11px, 0.95vw, 36px)",
    fontWeight: 700,
    letterSpacing: "0.14em",
    marginTop: "0.25vmax",
  };
  const pClock: React.CSSProperties = {
    ...clock,
    minWidth: isPortrait ? "auto" : "8.6vw",
    paddingLeft: isPortrait ? "3vmin" : "1.4vw",
  };
  const pClockTime: React.CSSProperties = {
    ...clockTime,
    fontSize: isPortrait ? "clamp(16px, 2.8vmax, 76px)" : "clamp(26px, 2.4vw, 100px)",
  };
  const pClockDate: React.CSSProperties = {
    ...clockDate,
    color: palette.muted,
    fontSize: isPortrait ? "clamp(8px, 1.1vmax, 28px)" : "clamp(12px, 1vw, 40px)",
  };
  const pRatesSection: React.CSSProperties = {
    ...ratesSection,
    backgroundColor: palette.bg,
    padding: isPortrait ? "0.8vmax 4.5vmin 1.4vmax" : "1.5vh 1.6vw 2.2vh",
  };
  const pTable: React.CSSProperties = {
    ...table,
    gridTemplateRows: isPortrait ? "5.5vmax 0.6vmax 1fr" : "7vh 0.8vh 1fr",
  };
  const pCurrencyCol: React.CSSProperties = {
    ...currencyColumn,
    gap: isPortrait ? "1.5vmin" : "0.7vw",
  };
  const pTickerItem: React.CSSProperties = {
    ...tickerItem,
    fontSize: isPortrait ? "clamp(12px, 1.8vmax, 48px)" : "clamp(16px, 1.8vw, 72px)",
    gap: isPortrait ? "5vmin" : "2.4vw",
    paddingLeft: isPortrait ? "5vmin" : "2.4vw",
  };

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <RotationWrapper needsRotation={needsRotation}>
    <div style={pScreen}>
      {/* ── Header ── */}
      {!adsOnly && <header style={{ ...pHeader, borderBottomColor: ORANGE }}>
        {/* Brand + Branch */}
        <div style={pBrand}>
          {customer.logo_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={customer.logo_url}
              alt=""
              style={pLogoStyle}
            />
          )}
          <div>
            <div style={{ ...pBrandName, color: PURPLE }}>{displayName}</div>
            {branchName && (
              <div style={pBranchInBrand}>{branchName.toUpperCase()}</div>
            )}
          </div>
        </div>

        {/* Centre title */}
        <div style={pHeaderTitle}>
          <span style={{ ...pLiveDot, backgroundColor: ORANGE }} />
          LIVE EXCHANGE RATES
        </div>

        {/* Right: clock */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end" }}>
          <div style={{ ...pClock, borderLeftColor: PURPLE }}>
            <span style={{ ...pClockTime, color: PURPLE }}>{time}</span>
            <span style={pClockDate}>{date}</span>
          </div>
        </div>
      </header>}

      {/* ── Main ── */}
      <main style={mainStyle}>
        {/* Rates */}
        {showRates && <section style={pRatesSection}>
          <div style={pTable}>
            {/* Column headers */}
            <div style={{ ...tableHeader, borderBottomColor: PURPLE, gridTemplateColumns: colsGrid }}>
              <div style={{ ...headerCell, ...pCurrencyCol, color: palette.muted, fontSize: headerCellFontSize }}>CURRENCY</div>
              {visibleColumns.map((col) => (
                <div key={col.key} style={{ ...headerCell, color: col.color, fontSize: headerCellFontSize }}>
                  {col.label.toUpperCase()}
                </div>
              ))}
            </div>

            {/* Progress bar */}
            <div style={{ ...rateProgressTrack, backgroundColor: palette.track }}>
              {!scrolling && <div key={page} style={{ ...rateProgress, backgroundColor: ORANGE }} />}
            </div>

            {/* Rows */}
            <div style={{ minHeight: 0, overflow: "hidden" }}>
            <div
              style={{
                ...tableBody,
                gridTemplateRows: `repeat(${visibleRates.length || 1}, minmax(0, 1fr))`,
                ...(scrolling
                  ? {
                      // Each row keeps the height it would have on one page.
                      height: `${(visibleRates.length / RATES_PER_PAGE) * 100}%`,
                      animation: `rateScroll ${scrollSeconds}s linear infinite`,
                    }
                  : {
                      height: "100%",
                      opacity: ratesChanging ? 0 : 1,
                      transform: ratesChanging ? "translateY(1vh)" : "translateY(0)",
                    }),
              }}
            >
              {visibleRates.map((rate, index) => (
                  <div
                    key={`${rate.code}-${index}`}
                    style={{
                      ...rateRow,
                      gridTemplateColumns: colsGrid,
                      borderBottomColor: palette.line,
                      // Stripes follow the currency, so both copies of a scrolling list match.
                      backgroundColor: (index % (currencies.length || 1)) % 2 === 1 ? palette.stripe : "transparent",
                    }}
                  >
                    {/* Currency cell */}
                    <div style={{ ...rateCell, ...pCurrencyCol }}>
                      <Image
                        src={rate.flag_path}
                        alt=""
                        width={54}
                        height={36}
                        style={{ ...flagStyle, width: flagWidth }}
                        unoptimized
                      />
                      <div>
                        <div style={{ ...currencyCode, color: palette.text, fontSize: currencyCodeFontSize }}>{rate.code}</div>
                        <div style={{ ...currencyName, color: palette.muted, fontSize: currencyNameFontSize }}>{rate.name}</div>
                      </div>
                    </div>

                    {/* Rate cells */}
                    {visibleColumns.map((col) => {
                      const value = columnValue(rate, col);
                      return (
                        <div
                          key={col.key}
                          style={{ ...rateCell, color: col.color, fontWeight: 800, textAlign: "right", whiteSpace: "nowrap", fontSize: ratesCellFontSize }}
                        >
                          {col.is_builtin && (
                            <Trend
                              value={Number(formatRate(value, rate.decimal_places))}
                              previous={previousRate(rate, col.key)}
                              palette={palette}
                            />
                          )}
                          {formatRate(value, rate.decimal_places)}
                        </div>
                      );
                    })}
                  </div>
              ))}
            </div>
            </div>
          </div>
        </section>}

        {/* Ads panel */}
        {showAds && <aside style={{ ...promotionPanelStyle, backgroundColor: "#211725" }}>
          {ads.length === 0 ? (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <div style={{ color: "rgba(255,255,255,0.15)", fontSize: "clamp(14px,1.2vw,48px)", fontWeight: 700, letterSpacing: "0.1em" }}>
                {displayName.toUpperCase()}
              </div>
            </div>
          ) : (() => {
            const ad = ads[adIndex];
            if (!ad) return null;
            return (
              <div key={ad.id} style={promotionSlide}>
                {ad.file_type === "video" ? (
                  <video
                    src={ad.file_url}
                    autoPlay
                    muted
                    playsInline
                    loop={ads.length === 1}
                    onEnded={() => setAdIndex((i) => (i + 1) % ads.length)}
                    style={adStyle}
                  />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={ad.file_url} alt="" style={adStyle} />
                )}
              </div>
            );
          })()}

        </aside>}
      </main>

      {/* ── Ticker ── */}
      {!adsOnly && <footer style={{ ...footer, borderTop: `2px solid ${palette.line}` }}>
        <Ticker speed={tvData.ticker_speed} direction={tvData.ticker_direction}>
          {tickerItems.map((item, index) => (
            <span
              key={index}
              style={{
                ...pTickerItem,
                ...(item.text_color ? { color: item.text_color } : {}),
                ...(item.font_family ? { fontFamily: tickerFontCss(item.font_family) } : {}),
                ...(item.font_size ? { fontSize: `calc(${pTickerItem.fontSize} * ${item.font_size / 100})` } : {}),
              }}
            >
              {item.message}
              <span style={{ color: ORANGE, fontWeight: 700 }}> /</span>
            </span>
          ))}
        </Ticker>

        {/* Powered by badge */}
        <div style={poweredByWrapper}>
          <span style={{ ...poweredByLabel, ...(isPortrait && { fontSize: "clamp(7px, 0.7vmax, 24px)" }) }}>Powered by</span>
          <div style={poweredByPill}>
            <Image
              src="/brand/brandLogo.png"
              alt="TechBiz Systems Services"
              width={90}
              height={30}
              style={{ ...poweredByLogo, ...(isPortrait && { height: "clamp(22px, 2vmax, 76px)" }) }}
              unoptimized
            />
          </div>
        </div>
      </footer>}

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&family=Barlow:wght@500;600;700&family=Roboto+Mono:wght@500;700&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        html, body { width: 100%; height: 100%; overflow: hidden; background: ${palette.bg}; display: block !important; min-height: unset !important; flex-direction: unset !important; }
        @keyframes rateScroll { from { transform: translateY(0); } to { transform: translateY(-50%); } }
        @keyframes rateProgress { from { transform: scaleX(0); } to { transform: scaleX(1); } }
        @keyframes livePulse { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.4; transform: scale(0.75); } }
      `}</style>
    </div>
    </RotationWrapper>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const screenStyle: React.CSSProperties = {
  width: "100vw",
  height: "100vh",
  overflow: "hidden",
  display: "grid",
  gridTemplateRows: "10vh 1fr 8vh",
  backgroundColor: PAPER,
  color: INK,
  fontFamily: "'Barlow', sans-serif",
};

const header: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr auto 1fr",
  alignItems: "center",
  gap: "2vw",
  padding: "0 1.6vw",
  backgroundColor: WHITE,
  borderBottom: `0.6vh solid`,
};

const brand: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "0.9vw",
};

const brandName: React.CSSProperties = {
  fontFamily: "'Barlow Condensed', sans-serif",
  fontSize: "clamp(18px, 1.6vw, 64px)",
  fontWeight: 800,
  letterSpacing: "0.06em",
};

const headerTitle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "0.65vw",
  color: INK,
  fontFamily: "'Barlow Condensed', sans-serif",
  fontSize: "clamp(20px, 1.8vw, 72px)",
  fontWeight: 700,
  letterSpacing: "0.06em",
  whiteSpace: "nowrap",
};

const liveDot: React.CSSProperties = {
  width: "0.8vw",
  height: "0.8vw",
  minWidth: "12px",
  minHeight: "12px",
  borderRadius: "50%",
  animation: "livePulse 2s ease-in-out infinite",
};


const clock: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  minWidth: "8.6vw",
  paddingLeft: "1.4vw",
  borderLeft: "2px solid",
  lineHeight: 1,
};

const clockTime: React.CSSProperties = {
  fontFamily: "'Roboto Mono', monospace",
  fontSize: "clamp(26px, 2.4vw, 100px)",
  fontWeight: 700,
  letterSpacing: "0.02em",
};

const clockDate: React.CSSProperties = {
  marginTop: "0.7vh",
  color: "#756d78",
  fontFamily: "'Barlow Condensed', sans-serif",
  fontSize: "clamp(12px, 1vw, 40px)",
  fontWeight: 600,
  textTransform: "uppercase",
  letterSpacing: "0.08em",
};

const ratesSection: React.CSSProperties = {
  minHeight: 0,
  display: "flex",
  flexDirection: "column",
  padding: "1.5vh 1.6vw 2.2vh",
  backgroundColor: PAPER,
};

const table: React.CSSProperties = {
  flex: 1,
  minHeight: 0,
  display: "grid",
  gridTemplateRows: "7vh 0.8vh 1fr",
};

const tableHeader: React.CSSProperties = {
  display: "grid",
  alignItems: "center",
  borderBottom: "0.5vh solid",
};

const headerCell: React.CSSProperties = {
  color: "#756d78",
  fontFamily: "'Barlow Condensed', sans-serif",
  fontSize: "clamp(18px, 1.9vw, 80px)",
  fontWeight: 700,
  letterSpacing: "0.13em",
  textAlign: "right",
  overflow: "hidden",
};

const currencyColumn: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "0.7vw",
  textAlign: "left",
  overflow: "hidden",
};

const tableBody: React.CSSProperties = {
  minHeight: 0,
  display: "grid",
  gridTemplateRows: "repeat(7, minmax(0, 1fr))",
  transition: "opacity 350ms ease, transform 350ms ease",
};

const rateProgressTrack: React.CSSProperties = {
  overflow: "hidden",
  backgroundColor: "#b8afa8",
};

const rateProgress: React.CSSProperties = {
  width: "100%",
  height: "100%",
  transformOrigin: "left center",
  animation: `rateProgress ${RATE_PAGE_INTERVAL_MS}ms linear forwards`,
};

const rateRow: React.CSSProperties = {
  minHeight: 0,
  display: "grid",
  alignItems: "center",
  borderBottom: "2px solid #c0b8b0",
};

const rateCell: React.CSSProperties = {
  color: INK,
  fontFamily: "'Barlow Condensed', sans-serif",
  fontSize: "clamp(28px, 3.2vw, 140px)",
  fontWeight: 800,
  textAlign: "right",
  fontVariantNumeric: "tabular-nums",
};

const flagStyle: React.CSSProperties = {
  width: "clamp(36px, 2.8vw, 110px)",
  height: "auto",
  maxHeight: "4.5vh",
  objectFit: "contain",
  flexShrink: 0,
  boxShadow: "0 0 0 1px rgba(23,19,26,0.12)",
};

const currencyCode: React.CSSProperties = {
  color: INK,
  fontFamily: "'Barlow Condensed', sans-serif",
  fontSize: "clamp(20px, 2.2vw, 100px)",
  fontWeight: 800,
  lineHeight: 1,
  letterSpacing: "0.04em",
};

const currencyName: React.CSSProperties = {
  marginTop: "0.3vh",
  color: "#6b6070",
  fontFamily: "'Barlow', sans-serif",
  fontSize: "clamp(12px, 1.1vw, 44px)",
  fontWeight: 600,
};

const promotionPanel: React.CSSProperties = {
  minHeight: 0,
  position: "relative",
  overflow: "hidden",
  borderLeft: "3px solid #c0b8b0",
};

const promotionSlide: React.CSSProperties = {
  position: "absolute",
  inset: 0,
  transition: "opacity 1s ease",
};

const promotionMedia: React.CSSProperties = {
  width: "100%",
  height: "100%",
  display: "block",
};

const footer: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  backgroundColor: INK,
  color: WHITE,
  overflow: "hidden",
};

const tickerItem: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: "2.4vw",
  paddingLeft: "2.4vw",
  fontFamily: "'Barlow Condensed', sans-serif",
  fontSize: "clamp(16px, 1.8vw, 72px)",
  fontWeight: 700,
  letterSpacing: "0.05em",
};

const poweredByWrapper: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: "clamp(2px, 0.4vh, 5px)",
  paddingLeft: "clamp(12px, 1.6vw, 28px)",
  paddingRight: "clamp(12px, 1.8vw, 32px)",
  borderLeft: "1px solid rgba(255,255,255,0.12)",
  flexShrink: 0,
};

const poweredByLabel: React.CSSProperties = {
  color: "rgba(255,255,255,0.45)",
  fontFamily: "'Barlow', sans-serif",
  fontSize: "clamp(7px, 0.6vw, 24px)",
  fontWeight: 600,
  letterSpacing: "0.12em",
  textTransform: "uppercase",
  whiteSpace: "nowrap",
};

const poweredByPill: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
};

const poweredByLogo: React.CSSProperties = {
  height: "clamp(22px, 3.2vh, 76px)",
  width: "auto",
  objectFit: "contain",
  display: "block",
  filter: "brightness(0) invert(1)",
};
