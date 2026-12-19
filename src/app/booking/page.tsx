"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Barlow, Barlow_Condensed } from "next/font/google";

const body = Barlow({ subsets: ["latin"], weight: ["400", "500", "600"] });
const head = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["700", "800"],
  style: "italic",
});

interface Court {
  id: number;
  name: string;
  floor_type?: string;
  hourly_rate?: number | string;
  peak_hourly_rate?: number | string | null;
  description?: string | null;
  photo_url?: string | null;
}

interface ScheduleSlot {
  id: number;
  court_id: number;
  court_name?: string;
  start_time: string;
  end_time: string;
  slot_status: string;
  price: number | string;
  isFallback?: boolean;
}

const isoDate = (base: Date, add = 0): string => {
  const d = new Date(base.getTime());
  d.setDate(d.getDate() + add);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
};

const rupiah = (v: number | string): string =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(v) || 0);

const jam = (t: string): string => (t || "").slice(0, 5);

const defaultSlots = (courtId: number, name: string, price: number): ScheduleSlot[] =>
  Array.from({ length: 14 }, (_, i) => {
    const h = 8 + i;
    return {
      id: -(courtId * 100 + h),
      court_id: courtId,
      court_name: name,
      start_time: `${String(h).padStart(2, "0")}:00:00`,
      end_time: `${String(h + 1).padStart(2, "0")}:00:00`,
      slot_status: "open",
      price,
      isFallback: true,
    };
  });

export default function CustomerBookingPage(): React.JSX.Element {
  const router = useRouter();

  const [today, setToday] = useState("");
  const [tomorrow, setTomorrow] = useState("");
  const [date, setDate] = useState("");
  const [courtId, setCourtId] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [touched, setTouched] = useState({ name: false, phone: false });
  const [submitted, setSubmitted] = useState(false);

  const [courts, setCourts] = useState<Court[]>([]);
  const [dbSlots, setDbSlots] = useState<ScheduleSlot[]>([]);
  const [picked, setPicked] = useState<number[]>([]);

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const now = new Date();
    setToday(isoDate(now));
    setTomorrow(isoDate(now, 1));
    setDate((p) => p || isoDate(now));
  }, []);

  const loadData = useCallback(async () => {
    if (!date) return;
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ date });
      if (courtId) params.set("court_id", courtId);
      const [cRes, sRes] = await Promise.all([
        fetch("/api/courts", { cache: "no-store" }),
        fetch(`/api/schedules?${params.toString()}`, { cache: "no-store" }),
      ]);
      const cJson = await cRes.json();
      const sJson = await sRes.json();
      const cList: Court[] = Array.isArray(cJson) ? cJson : cJson.data ?? [];
      const sList: ScheduleSlot[] = Array.isArray(sJson) ? sJson : sJson.data ?? [];
      setCourts(cList);
      setDbSlots(sList);
      setPicked((prev) =>
        prev.filter((id) => id < 0 || sList.some((s) => s.id === id && s.slot_status === "open"))
      );
    } catch {
      setError("Data belum bisa dimuat. Cek apakah server dan MySQL sudah jalan.");
    } finally {
      setLoading(false);
    }
  }, [date, courtId]);

  useEffect(() => {
    if (date) loadData();
  }, [date, loadData]);

  const court = useMemo(
    () => courts.find((c) => String(c.id) === courtId) || null,
    [courts, courtId]
  );

  const slots = useMemo<ScheduleSlot[]>(() => {
    if (!courtId) return [];
    const rate = Number(court?.hourly_rate) > 0 ? Number(court?.hourly_rate) : 50000;
    const base = defaultSlots(Number(courtId), court?.name || `Lapangan ${courtId}`, rate);
    // Jadwal di database dibuat saat dibutuhkan, jadi tampilkan grid penuh
    // lalu timpa jam yang sudah ada di database (dipesan / diblokir / turnamen).
    const byHour = new Map(
      dbSlots
        .filter((s) => String(s.court_id) === courtId)
        .map((s) => [Number(String(s.start_time).slice(0, 2)), s])
    );
    return base.map((b) => {
      const real = byHour.get(Number(b.start_time.slice(0, 2)));
      return real ? { ...real, court_name: real.court_name || b.court_name } : b;
    });
  }, [courtId, dbSlots, court]);

  const chosen = useMemo(() => slots.filter((s) => picked.includes(s.id)), [slots, picked]);
  const total = useMemo(() => chosen.reduce((a, s) => a + Number(s.price || 0), 0), [chosen]);

  const toggle = (s: ScheduleSlot) => {
    if (s.slot_status !== "open") return;
    setPicked((p) => (p.includes(s.id) ? p.filter((id) => id !== s.id) : [...p, s.id]));
  };

  const cleanPhone = phone.replace(/[\s-]/g, "");
  const nameErr = name.trim().length < 3 ? "Isi nama pemesan, minimal 3 huruf." : "";
  const phoneErr = /^(\+62|62|0)8\d{7,12}$/.test(cleanPhone) ? "" : "Isi nomor HP yang valid, contoh 081234567890.";
  const showNameErr = (touched.name || submitted) && nameErr;
  const showPhoneErr = (touched.phone || submitted) && phoneErr;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (chosen.length === 0) {
      setError("Pilih minimal satu jam dulu ya.");
      return;
    }
    if (nameErr || phoneErr) {
      setError("Lengkapi data pemesan dulu sebelum booking.");
      return;
    }
    setSubmitting(true);
    setError("");

    const allReal = chosen.every((s) => !s.isFallback);

    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          schedule_ids: allReal ? chosen.map((s) => s.id) : [],
          court_id: Number(courtId),
          schedule_date: date,
          slots: chosen.map((s) => ({
            id: s.isFallback ? undefined : s.id,
            court_id: s.court_id,
            schedule_date: date,
            start_time: s.start_time,
            end_time: s.end_time,
          })),
          customer_name: name.trim(),
          customer_phone: cleanPhone,
          notes: notes.trim() || undefined,
        }),
      });
      if (res.status === 401) {
        router.push("/login?next=/booking");
        return;
      }
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || "Booking belum berhasil. Coba lagi sebentar.");
        return;
      }
      router.push(`/booking/${encodeURIComponent(json.data?.booking_code || "")}`);
    } catch {
      setError("Koneksi terputus saat mengirim booking. Coba lagi.");
    } finally {
      setSubmitting(false);
    }
  };

  const chip = (active: boolean) =>
    `rounded-full px-4 py-1.5 text-sm font-semibold transition ${
      active ? "bg-[#0F4A35] text-white" : "bg-white text-[#0F4A35] ring-1 ring-[#0F4A35]/25 hover:ring-[#0F4A35]"
    }`;

  return (
    <div className={`${body.className} min-h-[calc(100vh-4rem)] bg-[#EEF1EE] text-[#12261D]`}>
      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        <div className="mb-5 flex items-end justify-between">
          <div>
            <h1 className={`${head.className} text-4xl leading-none font-extrabold`}>Booking lapangan</h1>
            <p className="mt-1 text-sm text-[#12261D]/60">Pilih tanggal, lapangan, lalu jamnya.</p>
          </div>
          <button type="button" onClick={loadData} disabled={loading} className="text-sm font-semibold text-[#0F4A35] underline-offset-4 hover:underline disabled:opacity-50">
            {loading ? "Memuat..." : "Muat ulang"}
          </button>
        </div>

        {error && (
          <div className="mb-5 flex items-center justify-between gap-3 rounded-md border-l-4 border-[#FF4B2B] bg-white px-4 py-3 text-sm">
            <span>{error}</span>
            <button type="button" onClick={() => setError("")} className="font-semibold underline">
              Tutup
            </button>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="space-y-6">
            <section>
              <h2 className={`${head.className} text-2xl font-bold`}>Mau main kapan?</h2>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => { setDate(today); setPicked([]); }} className={chip(date === today)}>
                  Hari ini
                </button>
                <button type="button" onClick={() => { setDate(tomorrow); setPicked([]); }} className={chip(date === tomorrow)}>
                  Besok
                </button>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => { setDate(e.target.value); setPicked([]); }}
                  className="rounded-full bg-white px-4 py-1.5 text-sm font-medium ring-1 ring-[#0F4A35]/25 focus:ring-[#0F4A35] focus:outline-none"
                />
              </div>
            </section>

            <section>
              <h2 className={`${head.className} text-2xl font-bold`}>Di lapangan mana?</h2>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {courts.map((c) => {
                  const on = String(c.id) === courtId;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => { setCourtId(String(c.id)); setPicked([]); }}
                      className={`rounded-md p-3 text-left transition ${
                        on ? "bg-[#0F4A35] text-white" : "bg-white ring-1 ring-[#0F4A35]/20 hover:ring-[#0F4A35]"
                      }`}
                    >
                      {c.photo_url && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={c.photo_url} alt={c.name} className="mb-2 aspect-[16/9] w-full rounded-sm object-cover" />
                      )}
                      <span className={`${head.className} block text-xl leading-tight font-bold`}>{c.name}</span>
                      <span className={`block text-sm ${on ? "text-white/80" : "text-[#12261D]/70"}`}>
                        {rupiah(c.hourly_rate ?? 0)}/jam
                        {Number(c.peak_hourly_rate) > 0 ? `, ramai ${rupiah(c.peak_hourly_rate ?? 0)}` : ""}
                      </span>
                      {c.floor_type && (
                        <span className={`block text-sm ${on ? "text-white/80" : "text-[#12261D]/70"}`}>
                          Lantai {c.floor_type}
                        </span>
                      )}
                      {c.description && (
                        <span className={`mt-1 block text-xs ${on ? "text-white/70" : "text-[#12261D]/55"}`}>
                          {c.description}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            {courtId && (
              <section>
                <div className="flex items-baseline justify-between">
                  <h2 className={`${head.className} text-2xl font-bold`}>Pilih jamnya</h2>
                  <span className="text-sm text-[#12261D]/60">
                    {slots.filter((s) => s.slot_status === "open").length} jam masih kosong
                  </span>
                </div>
                <div className="mt-2 rounded-md bg-[#1B6B4D] p-3 ring-4 ring-white sm:p-4">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                    {slots.map((s) => {
                      const open = s.slot_status === "open";
                      const on = picked.includes(s.id);
                      return (
                        <button
                          key={s.id}
                          type="button"
                          disabled={!open}
                          onClick={() => toggle(s)}
                          className={`rounded-sm border-2 px-3 py-2.5 text-left transition ${
                            !open
                              ? "cursor-not-allowed border-white/15 bg-[#124C37] text-white/35 line-through"
                              : on
                              ? "border-[#FF4B2B] bg-[#FF4B2B] text-white"
                              : "border-white/80 text-white hover:bg-white/15"
                          }`}
                        >
                          <span className={`${head.className} block text-xl leading-tight font-bold`}>
                            {jam(s.start_time)}–{jam(s.end_time)}
                          </span>
                          <span className="text-xs">
                            {open ? rupiah(s.price) : s.slot_status === "blocked" ? "Tidak tersedia" : s.slot_status === "tournament" ? "Turnamen" : "Sudah terisi"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>
            )}
          </div>

          <aside>
            <form onSubmit={submit} noValidate className="rounded-md bg-white p-5 shadow-sm lg:sticky lg:top-6">
              <h2 className={`${head.className} text-2xl font-bold`}>Pesananmu</h2>

              <div className="mt-3 space-y-2">
                {chosen.length === 0 ? (
                  <p className="text-sm text-[#12261D]/60">Belum ada jam yang dipilih.</p>
                ) : (
                  chosen.map((s) => (
                    <div key={s.id} className="flex items-center justify-between border-b border-dashed border-[#12261D]/20 pb-2 text-sm">
                      <div>
                        <p className="font-semibold">{s.court_name || `Lapangan ${s.court_id}`}</p>
                        <p className="text-[#12261D]/60">{jam(s.start_time)}–{jam(s.end_time)}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold">{rupiah(s.price)}</p>
                        <button type="button" onClick={() => toggle(s)} className="text-xs text-[#C93414] hover:underline">
                          Hapus
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="mt-4 space-y-3 text-sm">
                <label className="block">
                  <span className="mb-1 block font-semibold">Nama pemesan <span className="text-[#C93414]">*</span></span>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                    placeholder="Nama lengkap kamu"
                    aria-invalid={!!showNameErr}
                    className={`w-full rounded-md bg-[#EEF1EE] px-3 py-2 focus:ring-2 focus:ring-[#0F4A35] focus:outline-none ${showNameErr ? "ring-2 ring-[#FF4B2B]" : ""}`}
                  />
                  {showNameErr && <span className="mt-1 block text-xs text-[#C93414]">{nameErr}</span>}
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold">No. HP <span className="text-[#C93414]">*</span></span>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    onBlur={() => setTouched((t) => ({ ...t, phone: true }))}
                    placeholder="081234567890"
                    aria-invalid={!!showPhoneErr}
                    className={`w-full rounded-md bg-[#EEF1EE] px-3 py-2 focus:ring-2 focus:ring-[#0F4A35] focus:outline-none ${showPhoneErr ? "ring-2 ring-[#FF4B2B]" : ""}`}
                  />
                  {showPhoneErr && <span className="mt-1 block text-xs text-[#C93414]">{phoneErr}</span>}
                </label>
                <label className="block">
                  <span className="mb-1 block font-semibold">Catatan (opsional)</span>
                  <input
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Misal: main ganda, pinjam net"
                    className="w-full rounded-md bg-[#EEF1EE] px-3 py-2 focus:ring-2 focus:ring-[#0F4A35] focus:outline-none"
                  />
                </label>
              </div>

              <div className="mt-5 flex items-end justify-between">
                <span className="text-sm font-semibold">Total</span>
                <span className={`${head.className} text-4xl leading-none font-extrabold`}>{rupiah(total)}</span>
              </div>

              <button
                type="submit"
                disabled={submitting || chosen.length === 0}
                className="mt-4 w-full rounded-md bg-[#FF4B2B] px-4 py-3 font-bold text-white transition hover:bg-[#E63B1C] disabled:cursor-not-allowed disabled:bg-[#12261D]/10 disabled:text-[#12261D]/35"
              >
                {submitting ? "Memproses..." : "Booking sekarang"}
              </button>
            </form>
          </aside>
        </div>
      </main>
    </div>
  );
}