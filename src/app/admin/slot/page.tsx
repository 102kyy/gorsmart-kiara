"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Barlow_Condensed } from "next/font/google";

const head = Barlow_Condensed({ subsets: ["latin"], weight: ["700", "800"], style: "italic" });

type Status = "open" | "booked" | "blocked" | "tournament";
interface Court { id: number; name: string; status: string }
interface Slot {
  hour: number; start: string; end: string; id: number | null; status: Status;
  price: string | number; booking_code: string | null; customer_name: string | null;
}

const isoDate = (add = 0): string => {
  const d = new Date();
  d.setDate(d.getDate() + add);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const rupiah = (v: number | string): string =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(v) || 0);

const cellStyle: Record<Status, string> = {
  open: "bg-white ring-1 ring-[#0F4A35]/25 hover:ring-[#0F4A35]",
  booked: "cursor-not-allowed bg-[#0F4A35] text-white",
  blocked: "bg-[repeating-linear-gradient(45deg,#E3E8E5,#E3E8E5_6px,#D5DBD8_6px,#D5DBD8_12px)] text-[#12261D]/70",
  tournament: "bg-[#FFF0CC] text-[#8A5A00] ring-1 ring-[#E8B84A]",
};
const label: Record<Status, string> = { open: "Kosong", booked: "Dipesan", blocked: "Diblokir", tournament: "Turnamen" };

export default function AdminSlotPage(): React.JSX.Element {
  const router = useRouter();
  const [date, setDate] = useState("");
  const [courts, setCourts] = useState<Court[]>([]);
  const [courtId, setCourtId] = useState("");
  const [slots, setSlots] = useState<Slot[]>([]);
  const [picked, setPicked] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; msg: string } | null>(null);

  useEffect(() => {
    setDate(isoDate());
    fetch("/api/admin/courts", { cache: "no-store" })
      .then(async (r) => {
        if (r.status === 401) return router.push("/login?next=/admin/slot");
        if (r.status === 403) return router.push("/booking");
        const j = await r.json();
        setCourts(j.data ?? []);
        if (j.data?.length) setCourtId(String(j.data[0].id));
      })
      .catch(() => setNotice({ ok: false, msg: "Daftar lapangan belum bisa dimuat." }));
  }, [router]);

  const load = useCallback(async () => {
    if (!date || !courtId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/slots?date=${date}&court_id=${courtId}`, { cache: "no-store" });
      const j = await res.json();
      if (!j.success) throw new Error(j.message);
      setSlots(j.data.slots);
    } catch {
      setNotice({ ok: false, msg: "Slot belum bisa dimuat." });
    } finally {
      setLoading(false);
    }
  }, [date, courtId]);

  useEffect(() => {
    load();
  }, [load]);

  const pickedSlots = useMemo(() => slots.filter((s) => picked.includes(s.hour)), [slots, picked]);
  const nOpen = pickedSlots.filter((s) => s.status === "open").length;
  const nClosed = pickedSlots.filter((s) => s.status === "blocked" || s.status === "tournament").length;

  const toggle = (s: Slot) => {
    if (s.status === "booked") return;
    setPicked((p) => (p.includes(s.hour) ? p.filter((h) => h !== s.hour) : [...p, s.hour]));
  };

  const apply = async (action: "block" | "open" | "tournament") => {
    const eligible = pickedSlots.filter((s) => (action === "open" ? s.status !== "open" : s.status === "open"));
    if (eligible.length === 0) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/slots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ court_id: Number(courtId), date, action, hours: eligible.map((s) => s.hour) }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.success) {
        setNotice({ ok: false, msg: j.message || `Server error (${res.status})` });
      } else {
        const { changed, skipped } = j.data;
        setNotice({ ok: true, msg: `${changed} jam diubah${skipped ? `, ${skipped} dilewati (status sudah berubah)` : ""}.` });
        setPicked([]);
        load();
      }
    } catch {
      setNotice({ ok: false, msg: "Koneksi bermasalah, coba lagi." });
    } finally {
      setSaving(false);
    }
  };

  const chip = (on: boolean) =>
    `rounded-full px-4 py-1.5 text-sm font-semibold transition ${on ? "bg-[#0F4A35] text-white" : "bg-white text-[#0F4A35] ring-1 ring-[#0F4A35]/25"}`;

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <h1 className={`${head.className} text-4xl leading-none font-extrabold`}>Kelola slot</h1>
      <p className="mt-1 text-sm text-[#12261D]/60">Blokir jam untuk perawatan, acara, atau tandai sebagai jam turnamen.</p>

      {notice && (
        <div className={`mt-4 flex items-center justify-between rounded-md border-l-4 bg-white px-4 py-3 text-sm ${notice.ok ? "border-[#0F4A35]" : "border-[#FF4B2B]"}`}>
          <span>{notice.msg}</span>
          <button type="button" onClick={() => setNotice(null)} className="font-semibold underline">Tutup</button>
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => { setDate(isoDate()); setPicked([]); }} className={chip(date === isoDate())}>Hari ini</button>
        <button type="button" onClick={() => { setDate(isoDate(1)); setPicked([]); }} className={chip(date === isoDate(1))}>Besok</button>
        <input
          type="date"
          value={date}
          onChange={(e) => { setDate(e.target.value); setPicked([]); }}
          className="rounded-full bg-white px-4 py-1.5 text-sm font-medium ring-1 ring-[#0F4A35]/25 focus:ring-[#0F4A35] focus:outline-none"
        />
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {courts.map((c) => (
          <button key={c.id} type="button" onClick={() => { setCourtId(String(c.id)); setPicked([]); }} className={chip(String(c.id) === courtId)}>
            {c.name}
          </button>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#12261D]/65">
        {(Object.keys(label) as Status[]).map((k) => (
          <span key={k} className="flex items-center gap-1.5">
            <span className={`h-3 w-3 rounded-sm ${k === "open" ? "bg-white ring-1 ring-[#0F4A35]/40" : k === "booked" ? "bg-[#0F4A35]" : k === "blocked" ? "bg-[#D5DBD8]" : "bg-[#FFF0CC] ring-1 ring-[#E8B84A]"}`} />
            {label[k]}
          </span>
        ))}
      </div>

      <div className={`mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 ${loading ? "opacity-60" : ""}`}>
        {slots.map((s) => {
          const on = picked.includes(s.hour);
          return (
            <button
              key={s.hour}
              type="button"
              disabled={s.status === "booked"}
              onClick={() => toggle(s)}
              className={`rounded-md p-3 text-left transition ${cellStyle[s.status]} ${on ? "ring-4 ring-[#FF4B2B]" : ""}`}
            >
              <span className={`${head.className} block text-xl leading-tight font-bold`}>{s.start}–{s.end}</span>
              <span className="block text-xs font-semibold">{label[s.status]}</span>
              <span className="block truncate text-xs opacity-75">
                {s.status === "booked" ? `${s.customer_name ?? ""} • ${s.booking_code ?? ""}` : rupiah(s.price)}
              </span>
            </button>
          );
        })}
      </div>

      <div className="sticky bottom-4 mt-5 flex flex-wrap items-center justify-between gap-3 rounded-md bg-white p-4 shadow-lg">
        <p className="text-sm">
          <strong>{picked.length}</strong> jam dipilih
          <span className="text-[#12261D]/50"> (jam yang sudah dipesan tidak bisa diubah)</span>
        </p>
        <div className="flex flex-wrap gap-2 text-sm font-bold">
          <button type="button" disabled={saving || nOpen === 0} onClick={() => apply("block")} className="rounded-md bg-[#12261D] px-4 py-2 text-white disabled:opacity-30">
            Blokir ({nOpen})
          </button>
          <button type="button" disabled={saving || nOpen === 0} onClick={() => apply("tournament")} className="rounded-md bg-[#E8B84A] px-4 py-2 text-[#3B2A00] disabled:opacity-30">
            Tandai turnamen ({nOpen})
          </button>
          <button type="button" disabled={saving || nClosed === 0} onClick={() => apply("open")} className="rounded-md bg-[#0F4A35] px-4 py-2 text-white disabled:opacity-30">
            Buka kembali ({nClosed})
          </button>
        </div>
      </div>
    </div>
  );
}