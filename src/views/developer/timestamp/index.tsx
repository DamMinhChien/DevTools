import { useEffect, useMemo, useState } from "react";
import { usePersistentState } from "../../../hooks/usePersistentState";
import "@aejkatappaja/phantom-ui";
import { useTranslation } from "../../../i18n/react";

type Unit = "s" | "ms" | "us" | "ns";
type UnitSetting = "auto" | Unit;
type InputZone = "local" | "utc";

const UNITS: Unit[] = ["s", "ms", "us", "ns"];
const UNIT_DIV: Record<Unit, bigint> = { s: 1n, ms: 1000n, us: 1000000n, ns: 1000000000n };
const MAX_MS = 8.64e15;

const LOCAL_TZ = Intl.DateTimeFormat().resolvedOptions().timeZone;

const TIMEZONES: string[] = (() => {
  try {
    const list = (Intl as unknown as { supportedValuesOf: (k: string) => string[] }).supportedValuesOf(
      "timeZone"
    );
    return Array.from(new Set(["UTC", LOCAL_TZ, ...list]));
  } catch {
    return ["UTC", LOCAL_TZ];
  }
})();

/** Đoán đơn vị theo số chữ số (giống epochconverter): 10-11 s, 12-14 ms, 15-17 µs, 18+ ns */
function detectUnit(str: string): Unit {
  const digits = str.replace(/^[-+]/, "").split(".")[0].length;
  if (digits <= 11) return "s";
  if (digits <= 14) return "ms";
  if (digits <= 17) return "us";
  return "ns";
}

/** Chuyển chuỗi timestamp sang mili giây (giữ chính xác với số nguyên lớn). */
function toMillis(str: string, unit: Unit): number | null {
  const s = str.trim();
  if (!s) return null;
  let ms: number;
  if (/^[-+]?\d+$/.test(s)) {
    // Số nguyên: dùng BigInt để không mất độ chính xác với µs/ns
    const big = BigInt(s);
    ms = unit === "s" ? Number(big) * 1000 : Number(big / (UNIT_DIV[unit] / 1000n));
  } else if (/^[-+]?\d*\.\d+$/.test(s)) {
    ms = (Number(s) * 1000) / Number(UNIT_DIV[unit]);
  } else {
    return null;
  }
  if (!Number.isFinite(ms) || Math.abs(ms) > MAX_MS) return null;
  return Math.trunc(ms);
}

/** Parse ngày giờ dạng chữ. Không có offset/Z thì hiểu theo `zone`. */
function parseHumanDate(str: string, zone: InputZone): number | null {
  const s = str.trim();
  if (!s) return null;
  // Có offset hoặc Z rõ ràng -> để Date tự parse
  if (/(Z|[+-]\d{2}:?\d{2})$/i.test(s) && /\d{4}-\d{2}-\d{2}/.test(s)) {
    const t = Date.parse(s.replace(" ", "T"));
    return Number.isNaN(t) ? null : t;
  }
  const m = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?)?$/.exec(s);
  if (!m) return null;
  const [y, mo, d, h = "0", mi = "0", se = "0", msRaw = "0"] = m.slice(1);
  const ms = Number(msRaw.padEnd(3, "0"));
  const args = [Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(se), ms] as const;
  const t = zone === "utc" ? Date.UTC(...args) : new Date(...args).getTime();
  return Number.isNaN(t) ? null : t;
}

const intlLocale = (lang: string) => (lang === "vi" ? "vi-VN" : "en-US");

function formatInZone(ms: number, timeZone: string, lang: string) {
  return new Intl.DateTimeFormat(intlLocale(lang), {
    dateStyle: "full",
    timeStyle: "long",
    timeZone,
  }).format(new Date(ms));
}

function relativeTime(ms: number, now: number, lang: string) {
  const diff = ms - now;
  const abs = Math.abs(diff);
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 365 * 86400000],
    ["month", 30 * 86400000],
    ["day", 86400000],
    ["hour", 3600000],
    ["minute", 60000],
    ["second", 1000],
  ];
  for (const [unit, size] of steps) {
    if (abs >= size || unit === "second") return rtf.format(Math.round(diff / size), unit);
  }
  return "";
}

const toLocalInput = (ms: number) => {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(
    d.getMinutes()
  )}:${p(d.getSeconds())}`;
};

function CopyBtn({ text }: { text: string }) {
  const { t } = useTranslation("timestamp");
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      disabled={!text}
      title={t("copy")}
      onClick={() => {
        navigator.clipboard.writeText(text);
        setOk(true);
        setTimeout(() => setOk(false), 1500);
      }}
      className="text-muted-foreground hover:text-primary transition-colors disabled:opacity-30 shrink-0"
    >
      <span className="material-symbols-outlined text-[18px]">{ok ? "check" : "content_copy"}</span>
    </button>
  );
}

function ResultRow({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="bg-muted/30 border border-border rounded-lg p-3 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <div className="text-xs font-semibold text-muted-foreground mb-1 uppercase tracking-wider">
          {label}
        </div>
        <div className={`text-foreground break-words ${mono ? "font-mono text-sm" : "font-medium"}`}>
          {value || "---"}
        </div>
      </div>
      <CopyBtn text={value} />
    </div>
  );
}

const inputCls =
  "bg-muted/50 border border-border rounded-lg px-3 py-2 text-sm outline-none focus:border-primary/50 text-foreground transition-colors";

export default function TimestampConverter() {
  const { t, i18n } = useTranslation("timestamp");
  const lang = i18n.language;
  const unitLabel = (u: Unit) => t(`unit.${u}`);
  const [now, setNow] = useState(() => Date.now());
  const [tsInput, setTsInput] = useState(() => String(Math.floor(Date.now() / 1000)));
  const [unitSetting, setUnitSetting] = usePersistentState<UnitSetting>("ts.unit", "auto");
  const [timeZone, setTimeZone] = usePersistentState<string>("ts.tz", LOCAL_TZ);

  const [dateInput, setDateInput] = useState(() => toLocalInput(Date.now()));
  const [inputZone, setInputZone] = usePersistentState<InputZone>("ts.inputZone", "local");

  // Đồng hồ chạy trực tiếp
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // ── Timestamp → Date ────────────────────────────────────────────────────────
  const detected = useMemo(() => detectUnit(tsInput.trim()), [tsInput]);
  const unit: Unit = unitSetting === "auto" ? detected : unitSetting;
  const ms = useMemo(() => toMillis(tsInput, unit), [tsInput, unit]);
  const validTs = ms !== null;

  // ── Date → Timestamp ────────────────────────────────────────────────────────
  const dateMs = useMemo(() => parseHumanDate(dateInput, inputZone), [dateInput, inputZone]);

  const nowSec = Math.floor(now / 1000);

  return (
    <phantom-ui>
      <div className="max-w-5xl mx-auto space-y-6">
        <header className="flex items-end justify-between border-b border-border/50 pb-2 shrink-0">
          <div>
            <div className="flex items-center gap-1.5 text-secondary-foreground font-semibold mb-1">
              <span className="material-symbols-outlined text-sm">schedule</span>
              <span className="text-xs uppercase tracking-widest text-muted-foreground">
                Format & Convert
              </span>
            </div>
            <h2 className="text-2xl font-bold text-primary">Unix Timestamp Converter</h2>
          </div>
        </header>

        {/* Đồng hồ hiện tại */}
        <div className="bg-primary/10 border border-primary/20 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-primary uppercase tracking-wider mb-1">
              {t("currentTimestamp")}
            </div>
            <div className="flex items-center gap-3">
              <span className="font-mono text-3xl font-bold text-foreground">{nowSec}</span>
              <CopyBtn text={String(nowSec)} />
            </div>
          </div>
          <div className="text-sm text-muted-foreground space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-mono">{now} ms</span>
              <CopyBtn text={String(now)} />
            </div>
            <div className="font-mono text-xs">{new Date(now).toISOString()}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Timestamp → Date */}
          <div className="bg-card border border-border rounded-xl p-5 shadow-sm space-y-4">
            <h3 className="font-semibold text-foreground flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-xl">123</span>
              {t("tsToDate")}
            </h3>

            <div className="flex gap-2">
              <input
                type="text"
                inputMode="decimal"
                value={tsInput}
                onChange={(e) => setTsInput(e.target.value)}
                placeholder={t("tsPlaceholder")}
                className={`${inputCls} flex-1 min-w-0 font-mono`}
              />
              <button
                onClick={() => setTsInput(String(Math.floor(Date.now() / 1000)))}
                className="px-4 py-2 bg-muted text-foreground text-sm font-semibold rounded-lg hover:bg-muted/80 transition-colors whitespace-nowrap"
              >
                Now
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="text-xs text-muted-foreground flex flex-col gap-1">
                {t("unitLabel")}
                <select
                  value={unitSetting}
                  onChange={(e) => setUnitSetting(e.target.value as UnitSetting)}
                  className={inputCls}
                >
                  <option value="auto">{t("autoDetect")}</option>
                  {UNITS.map((u) => (
                    <option key={u} value={u}>
                      {unitLabel(u)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs text-muted-foreground flex flex-col gap-1">
                {t("displayTimeZone")}
                <select
                  value={timeZone}
                  onChange={(e) => setTimeZone(e.target.value)}
                  className={inputCls}
                >
                  {TIMEZONES.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz === LOCAL_TZ ? t("yourMachineSuffix", { tz }) : tz}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {tsInput.trim() && (
              <p className="text-xs text-muted-foreground">
                {validTs
                  ? t("interpretedAs", { unit: unitLabel(unit), auto: unitSetting === "auto" ? t("autoSuffix") : "" })
                  : t("invalidTimestamp")}
              </p>
            )}

            <div className="space-y-3">
              <ResultRow
                label={t("timeInZone", { tz: timeZone })}
                value={validTs ? formatInZone(ms, timeZone, lang) : ""}
              />
              {timeZone !== LOCAL_TZ && (
                <ResultRow label={t("yourLocalTime")} value={validTs ? formatInZone(ms, LOCAL_TZ, lang) : ""} />
              )}
              <ResultRow label="UTC (GMT)" value={validTs ? new Date(ms).toUTCString() : ""} />
              <ResultRow label="ISO 8601" value={validTs ? new Date(ms).toISOString() : ""} mono />
              <ResultRow label={t("relative")} value={validTs ? relativeTime(ms, now, lang) : ""} />
              <ResultRow label={t("milliseconds")} value={validTs ? String(ms) : ""} mono />
            </div>
          </div>

          {/* Date → Timestamp */}
          <div className="bg-card border border-border rounded-xl p-5 shadow-sm space-y-4">
            <h3 className="font-semibold text-foreground flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-xl">calendar_month</span>
              {t("dateToTs")}
            </h3>

            <div className="flex gap-2">
              <input
                type="text"
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
                placeholder={t("datePlaceholder")}
                className={`${inputCls} flex-1 min-w-0 font-mono`}
              />
              <button
                onClick={() => setDateInput(inputZone === "utc" ? new Date().toISOString().slice(0, 19).replace("T", " ") : toLocalInput(Date.now()))}
                className="px-4 py-2 bg-muted text-foreground text-sm font-semibold rounded-lg hover:bg-muted/80 transition-colors whitespace-nowrap"
              >
                Now
              </button>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <label className="text-xs text-muted-foreground flex items-center gap-2">
                {t("inputAs")}
                <select
                  value={inputZone}
                  onChange={(e) => setInputZone(e.target.value as InputZone)}
                  className={inputCls}
                >
                  <option value="local">{t("localTimeOption", { tz: LOCAL_TZ })}</option>
                  <option value="utc">UTC (GMT)</option>
                </select>
              </label>
              <input
                type="datetime-local"
                step={1}
                onChange={(e) => {
                  if (e.target.value) setDateInput(e.target.value.replace("T", " "));
                }}
                className={`${inputCls} font-mono`}
                title={t("pickFromCalendar")}
              />
            </div>

            {dateInput.trim() && dateMs === null && (
              <p className="text-xs text-destructive">
                {t("dateParseError")}
              </p>
            )}

            <div className="space-y-3">
              <div className="bg-primary/10 border border-primary/20 rounded-lg p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-primary mb-1 uppercase tracking-wider">
                    {t("unixSeconds")}
                  </div>
                  <div className="font-mono text-2xl font-bold text-foreground">
                    {dateMs !== null ? Math.floor(dateMs / 1000) : "---"}
                  </div>
                </div>
                <CopyBtn text={dateMs !== null ? String(Math.floor(dateMs / 1000)) : ""} />
              </div>
              <ResultRow label={t("milliseconds")} value={dateMs !== null ? String(dateMs) : ""} mono />
              <ResultRow label="ISO 8601 (UTC)" value={dateMs !== null ? new Date(dateMs).toISOString() : ""} mono />
              <ResultRow label={t("relative")} value={dateMs !== null ? relativeTime(dateMs, now, lang) : ""} />
            </div>
          </div>
        </div>
      </div>
    </phantom-ui>
  );
}
