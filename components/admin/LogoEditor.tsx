"use client";
/**
 * Upload the logo shown on every screen (phones, projector, dashboard).
 * Stored in the database; big images are shrunk in the browser first.
 */
import { useRef, useState } from "react";
import { LOGO_SRC } from "@/lib/brand";

const MAX_BYTES = 480_000;

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("Could not read that file."));
    r.readAsDataURL(file);
  });
}

/** Shrinks a PNG/JPG/WebP to at most 1200×400 px, keeping transparency. */
async function shrink(dataUrl: string): Promise<string> {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const scale = Math.min(1, 1200 / img.naturalWidth, 400 / img.naturalHeight);
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(img, 0, 0, w, h);
  const png = canvas.toDataURL("image/png");
  if (png.length * 0.75 <= MAX_BYTES) return png;
  return canvas.toDataURL("image/webp", 0.9);
}

export function LogoEditor({ hostKey, logoVersion, onSaved }: { hostKey: string; logoVersion: number; onSaved: () => void }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const current = `/api/logo?v=${logoVersion}`;

  const send = async (method: "PUT" | "DELETE", body?: object, okText = "Saved.") => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/logo", {
        method,
        headers: { "Content-Type": "application/json", "x-host-key": hostKey },
        body: body ? JSON.stringify(body) : undefined,
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.message || "Could not save. Try again.");
      setPreview(null);
      if (fileRef.current) fileRef.current.value = "";
      setMsg({ ok: true, text: okText });
      onSaved();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Could not save. Try again." });
    } finally {
      setBusy(false);
    }
  };

  const onFile = async (file: File | undefined) => {
    setMsg(null);
    setPreview(null);
    if (!file) return;
    if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type)) {
      setMsg({ ok: false, text: "Please choose a PNG, JPG, WebP or SVG image." });
      return;
    }
    try {
      let url = await readAsDataUrl(file);
      if (file.type !== "image/svg+xml" && file.size > MAX_BYTES) url = await shrink(url);
      if (url.length * 0.75 > MAX_BYTES) throw new Error("That image is too large. Please use one under 500 KB.");
      setPreview(url);
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Could not read that image." });
    }
  };

  return (
    <section className="mt-6 rounded-3xl bg-white p-4 sm:p-6" aria-labelledby="logo-h">
      <h2 id="logo-h" className="font-display text-[22px] font-bold text-evergreen">
        Logo
      </h2>
      <p className="mt-1 max-w-[760px] text-[14px] leading-relaxed text-[#5c5747]">
        Upload your Morus AI logo (PNG with a transparent background works best, or SVG). It appears on the phones, the projector and this
        dashboard, always on a small cream label. Screens pick it up within about a minute.
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-6">
        <figure>
          <figcaption className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#5c5747]">{preview ? "New logo" : "Current logo"}</figcaption>
          <div className="mt-2 inline-flex items-center gap-3 rounded-2xl bg-evergreen p-4">
            <span className="inline-flex items-center rounded-[10px] bg-cream px-4 py-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={preview ?? current}
                alt="Logo preview"
                style={{ height: 44, width: "auto", maxWidth: 260, objectFit: "contain" }}
                onError={(e) => {
                  if (!e.currentTarget.src.endsWith(LOGO_SRC)) e.currentTarget.src = LOGO_SRC;
                }}
              />
            </span>
          </div>
        </figure>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex h-12 cursor-pointer items-center rounded-2xl border-2 border-[#E4DAC6] px-5 text-[15px] font-semibold hover:border-evergreen">
            Choose image…
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="sr-only"
              onChange={(e) => onFile(e.target.files?.[0])}
            />
          </label>
          {preview && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => send("PUT", { dataUrl: preview }, "Logo saved. Screens update within about a minute.")}
                className="h-12 rounded-2xl bg-evergreen px-6 text-[15px] font-semibold text-cream hover:bg-evergreen-deep disabled:opacity-50"
              >
                {busy ? "Saving…" : "Use this logo"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setPreview(null);
                  if (fileRef.current) fileRef.current.value = "";
                }}
                className="h-12 px-2 text-[14px] text-[#5c5747] underline underline-offset-4 hover:text-ink"
              >
                Cancel
              </button>
            </>
          )}
          {!preview && logoVersion > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (window.confirm("Remove the uploaded logo and go back to the built-in one?")) send("DELETE", undefined, "Back to the built-in logo.");
              }}
              className="h-12 px-2 text-[14px] text-[#5c5747] underline underline-offset-4 hover:text-ink"
            >
              Use the built-in logo
            </button>
          )}
        </div>
        {msg && (
          <p role={msg.ok ? "status" : "alert"} className={`w-full text-[14px] font-medium ${msg.ok ? "text-evergreen" : "text-cranberry"}`}>
            {msg.text}
          </p>
        )}
      </div>
    </section>
  );
}
