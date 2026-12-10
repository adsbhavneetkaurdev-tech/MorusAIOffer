"use client";
/**
 * /admin — live leads dashboard + CSV export. Protected by HOST_KEY.
 * The key is kept in sessionStorage (this tab only) and sent as a header.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import type { AdminSummary, InventoryRow } from "@/lib/admin";
import { formatClock } from "@/lib/useSession";
import { DownloadIcon, ResetIcon } from "../Icons";
import { LogoLabel } from "../Logo";
import { DropControls } from "./DropControls";
import { LogoEditor } from "./LogoEditor";
import { OffersEditor } from "./OffersEditor";
import { SettingsEditor } from "./SettingsEditor";

const KEY_STORE = "giftdrop:adminKey";

function readKey() {
  try {
    return sessionStorage.getItem(KEY_STORE);
  } catch {
    return null;
  }
}
function writeKey(k: string | null) {
  try {
    if (k) sessionStorage.setItem(KEY_STORE, k);
    else sessionStorage.removeItem(KEY_STORE);
  } catch {}
}

const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

export function AdminDashboard() {
  const [key, setKey] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [data, setData] = useState<AdminSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [downloading, setDownloading] = useState(false);

  // Accept ?key=... once (e.g. a bookmarked link), then strip it from the address bar.
  useEffect(() => {
    const url = new URL(window.location.href);
    const fromUrl = url.searchParams.get("key");
    if (fromUrl) {
      writeKey(fromUrl);
      url.searchParams.delete("key");
      window.history.replaceState(null, "", url.pathname + url.search);
    }
    setKey(fromUrl || readKey());
  }, []);

  const load = useCallback(async (k: string) => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/summary", { headers: { "x-host-key": k }, cache: "no-store" });
      if (res.status === 401) {
        writeKey(null);
        setKey(null);
        setData(null);
        setError("That host key didn't work. Use the same HOST_KEY as the projector link.");
        return;
      }
      if (!res.ok) throw new Error();
      setData(await res.json());
      setError(null);
    } catch {
      setError("Couldn't reach the server. Retrying…");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!key) return;
    load(key);
    const id = setInterval(() => !document.hidden && load(key), 10_000);
    return () => clearInterval(id);
  }, [key, load]);

  const exportCsv = async () => {
    if (!key) return;
    setDownloading(true);
    try {
      const res = await fetch("/api/admin/leads", { headers: { "x-host-key": key }, cache: "no-store" });
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "gift-drop-leads.csv";
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch {
      setError("The CSV export failed. Please try again.");
    } finally {
      setDownloading(false);
    }
  };

  const leads = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    if (!q) return data.leads;
    return data.leads.filter((l) =>
      [l.name, l.email, l.company, l.phone, l.code, l.bonusCode, l.prizeLabel, l.bonusLabel].join(" ").toLowerCase().includes(q),
    );
  }, [data, query]);

  /* ------------------------------- sign in -------------------------------- */
  if (!key) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-evergreen-glow px-4 py-10">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const k = draft.trim();
            if (!k) return;
            writeKey(k);
            setError(null);
            setKey(k);
          }}
          className="w-full max-w-[400px] rounded-3xl bg-cream p-7 text-ink shadow-[0_30px_60px_-25px_rgba(0,0,0,0.7)]"
        >
          <LogoLabel height={30} />
          <h1 className="mt-5 font-display text-[28px] font-bold leading-tight text-evergreen">Gift drop dashboard</h1>
          <p className="mt-1 text-[15px] text-[#5c5747]">Enter the host key to run the drop and see the leads.</p>
          <label htmlFor="hostkey" className="mt-5 block text-[14px] font-semibold">
            Host key
          </label>
          <input
            id="hostkey"
            type="password"
            autoComplete="current-password"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="mt-1.5 block h-14 w-full rounded-2xl border-2 border-[#E4DAC6] bg-white px-4 text-[17px] focus:border-evergreen focus:outline-none"
          />
          {error && <p role="alert" className="mt-2 text-[14px] font-medium text-cranberry">{error}</p>}
          <button type="submit" className="mt-5 h-14 w-full rounded-2xl bg-evergreen text-[16px] font-semibold text-cream hover:bg-evergreen-deep">
            Open dashboard
          </button>
        </form>
      </div>
    );
  }

  /* ------------------------------ dashboard ------------------------------- */
  const s = data?.session;
  const remaining = s?.endsAt ? Math.max(0, Date.parse(s.endsAt) - s.serverNow) : null;
  const statusText = !s ? "Loading…" : s.status === "waiting" ? "Not started" : s.status === "live" ? "Live" : "Closed";

  return (
    <div className="min-h-[100dvh] bg-cream-deep text-ink">
      <header className="bg-evergreen-glow text-cream">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-4 px-4 py-5 sm:px-6">
          <LogoLabel height={28} />
          <div className="mr-auto">
            <p className="eyebrow text-[11px] text-gold-light">Christmas gift drop</p>
            <h1 className="font-display text-[24px] font-bold leading-tight">Gift drop dashboard</h1>
          </div>
          <span
            className={`inline-flex h-9 items-center rounded-full px-4 text-[14px] font-semibold ${
              s?.status === "live" ? "bg-cranberry text-cream" : "border border-evergreen-line text-mist"
            }`}
          >
            {statusText}
          </span>
          <button
            onClick={exportCsv}
            disabled={downloading || !data}
            className="inline-flex h-12 items-center gap-2 rounded-2xl bg-gold px-5 text-[15px] font-semibold text-ink hover:bg-gold-light disabled:opacity-60"
          >
            <DownloadIcon size={18} /> {downloading ? "Exporting…" : "Export CSV"}
          </button>
          <button
            onClick={() => key && load(key)}
            aria-label="Refresh now"
            className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-evergreen-line text-cream hover:bg-evergreen-line/40"
          >
            <ResetIcon size={18} className={loading ? "animate-spin motion-reduce:animate-none" : ""} />
          </button>
          <button
            onClick={() => {
              writeKey(null);
              setKey(null);
              setData(null);
            }}
            className="h-12 rounded-2xl px-3 text-[14px] text-mist underline-offset-4 hover:underline"
          >
            Sign out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-[1240px] px-4 py-6 sm:px-6">
        {data?.session.storeKind === "memory" && (
          <p role="alert" className="mb-5 rounded-2xl bg-cranberry px-4 py-3 text-[14px] font-medium text-cream">
            Test mode: no shared database is connected. On Vercel, leads saved in this mode can be lost. Connect Upstash Redis (see README) before the event.
          </p>
        )}
        {error && data && (
          <p role="status" className="mb-5 rounded-2xl bg-gold/25 px-4 py-3 text-[14px] font-medium text-ink">
            {error}
          </p>
        )}

        {data && key && (
          <DropControls
            session={data.session}
            hostKey={key}
            onChange={(session) => {
              setData((d) => (d ? { ...d, session } : d));
              load(key);
            }}
          />
        )}

        {/* stats */}
        <section className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="Totals">
          <Stat label="Gifts unwrapped" value={data?.totals.unwrapped} />
          <Stat label="Leads (claimed)" value={data?.totals.claimed} accent />
          <Stat label="Unwrapped, not claimed" value={data?.totals.unclaimed} />
          <Stat label="Bonus gifts given" value={data ? `${data.totals.bonusesGiven} / ${data.totals.bonusesTotal}` : undefined} />
        </section>

        {/* inventory */}
        <section className="mt-6 grid gap-4 lg:grid-cols-2">
          <Card title="Morus AI prizes">
            {data?.prizes.map((r) => <InvRow key={r.id} r={r} />)}
          </Card>
          <Card title="Bonus gifts">
            {data?.bonuses.map((r) => <InvRow key={r.id} r={r} />)}
          </Card>
        </section>

        {data && key && (
          <SettingsEditor
            settings={data.settings}
            defaults={data.defaultSettings}
            prizeInventory={data.prizes}
            bonusInventory={data.bonuses}
            offers={data.offers}
            hostKey={key}
            onSaved={() => load(key)}
          />
        )}

        {data && key && (
          <OffersEditor
            offers={data.offers}
            defaults={data.defaultOffers}
            inventory={data.bonuses}
            hostKey={key}
            onSaved={(offers) => {
              setData((d) => (d ? { ...d, offers } : d));
              load(key);
            }}
          />
        )}

        {data && key && <LogoEditor hostKey={key} logoVersion={data.session.logoVersion} onSaved={() => load(key)} />}

        {/* leads */}
        <section className="mt-6 rounded-3xl bg-white p-4 shadow-[0_1px_0_rgba(0,0,0,0.05)] sm:p-6">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="mr-auto font-display text-[22px] font-bold text-evergreen">
              Leads <span className="text-[16px] font-medium text-[#5c5747]">({data?.leads.length ?? 0})</span>
            </h2>
            <label className="w-full sm:w-[300px]">
              <span className="sr-only">Search leads</span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name, email, code…"
                className="h-12 w-full rounded-2xl border-2 border-[#E4DAC6] bg-white px-4 text-[16px] focus:border-evergreen focus:outline-none"
              />
            </label>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse text-left text-[14px]">
              <thead>
                <tr className="border-b-2 border-[#E4DAC6] text-[12px] uppercase tracking-[0.08em] text-[#5c5747]">
                  <th className="py-2 pr-3 font-semibold">Time</th>
                  <th className="py-2 pr-3 font-semibold">Name</th>
                  <th className="py-2 pr-3 font-semibold">Contact</th>
                  <th className="py-2 pr-3 font-semibold">Brokerage</th>
                  <th className="py-2 pr-3 font-semibold">Prize</th>
                  <th className="py-2 pr-3 font-semibold">Bonus</th>
                  <th className="py-2 font-semibold">Consent</th>
                </tr>
              </thead>
              <tbody>
                {leads.map((l) => (
                  <tr key={l.code} className="border-b border-[#EFE7D6] align-top">
                    <td className="whitespace-nowrap py-3 pr-3 text-[#5c5747]">
                      {time(l.claimedAt)}
                      {l.position !== null && <span className="block text-[12px]">#{l.position}</span>}
                    </td>
                    <td className="py-3 pr-3 font-semibold">{l.name}</td>
                    <td className="py-3 pr-3">
                      <a href={`mailto:${l.email}`} className="block text-evergreen underline-offset-2 hover:underline">{l.email}</a>
                      <a href={`tel:${l.phone.replace(/[^\d+]/g, "")}`} className="block text-[#5c5747]">{l.phone}</a>
                    </td>
                    <td className="py-3 pr-3">{l.company}</td>
                    <td className="py-3 pr-3">
                      <span className="block">{l.prizeLabel.replace(": AI-ready Website + AI Agent", "")}</span>
                      <code className="text-[13px] font-semibold text-evergreen">{l.code}</code>
                    </td>
                    <td className="py-3 pr-3">
                      {l.bonusLabel ? (
                        <>
                          <span className="block">{l.bonusLabel}</span>
                          <code className="text-[13px] font-semibold text-cranberry">{l.bonusCode}</code>
                        </>
                      ) : (
                        <span className="text-[#8b8574]">None</span>
                      )}
                    </td>
                    <td className="py-3">{l.consent ? "Yes" : "No"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {data && leads.length === 0 && (
              <p className="py-10 text-center text-[15px] text-[#5c5747]">
                {data.leads.length === 0 ? "No leads yet. They appear here as guests claim their gifts." : "No leads match that search."}
              </p>
            )}
          </div>
        </section>

        {/* unclaimed */}
        {data && data.unclaimed.length > 0 && (
          <details className="mt-6 rounded-3xl bg-white p-4 sm:p-6">
            <summary className="cursor-pointer font-display text-[18px] font-bold text-evergreen">
              Unwrapped but not claimed yet ({data.unclaimed.length})
            </summary>
            <p className="mt-2 text-[14px] text-[#5c5747]">These guests saw their prize but haven&rsquo;t filled in the form, so there are no contact details.</p>
            <ul className="mt-3 divide-y divide-[#EFE7D6] text-[14px]">
              {data.unclaimed.map((u) => (
                <li key={u.position} className="flex flex-wrap gap-x-4 py-2">
                  <span className="w-12 text-[#5c5747]">#{u.position}</span>
                  <span className="w-20 text-[#5c5747]">{time(u.unwrappedAt)}</span>
                  <span>{u.prizeLabel}</span>
                  {u.bonusLabel && <span className="font-semibold text-cranberry">+ {u.bonusLabel}</span>}
                </li>
              ))}
            </ul>
          </details>
        )}

        <p className="mt-6 text-[13px] text-[#5c5747]">
          {data ? `Updated ${new Date(data.generatedAt).toLocaleTimeString()} · refreshes every 10 seconds.` : "Loading…"} Leads from earlier rounds (before a Reset) are archived in the database, not shown here.
        </p>
      </main>
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: number | string | undefined; accent?: boolean }) {
  return (
    <div className={`rounded-3xl p-5 ${accent ? "bg-evergreen text-cream" : "bg-white"}`}>
      <p className={`text-[13px] font-medium ${accent ? "text-mist" : "text-[#5c5747]"}`}>{label}</p>
      <p className={`mt-1 font-display text-[36px] font-bold leading-none tabular-nums ${accent ? "text-gold" : "text-evergreen"}`}>{value ?? "–"}</p>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-3xl bg-white p-5 sm:p-6">
      <h2 className="font-display text-[18px] font-bold text-evergreen">{title}</h2>
      <div className="mt-3 space-y-3">{children}</div>
    </div>
  );
}

function InvRow({ r }: { r: InventoryRow }) {
  const pct = r.quantity ? Math.min(100, (r.given / r.quantity) * 100) : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-[14px]">
        <span className="font-medium">{r.label}</span>
        <span className="shrink-0 tabular-nums text-[#5c5747]">
          <strong className="text-ink">{r.given}</strong> / {r.quantity} given · {r.left} left
          {r.extra > 0 && <span className="text-cranberry"> · +{r.extra} as fallback</span>}
        </span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#EFE7D6]" role="presentation">
        <div className="h-full rounded-full bg-gold" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
