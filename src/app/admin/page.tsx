"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Barlow_Condensed } from "next/font/google";

const head = Barlow_Condensed({ subsets: ["latin"], weight: ["700", "800"], style: "italic" });

interface Dashboard {
  admin_name: string;
  stats: { bookingsToday: number; revenueMonth: number; pending: number; slotsToday: number; customers: number };
  recent: { id: number; booking_code: string; customer_name: string; total_amount: string; booking_status: string; created_at: string }[];
  courts: { id: number; name: string; status: string; hourly_rate: string }[];
}

const rupiah = (v: number | string): string =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(v) || 0);

const STATUS: Record<string, { label: string; cls: string }> = {
  pending: { label: "Menunggu bayar", cls: "bg-[#FFE3DC] text-[#C93414]" },
  confirmed: { label: "Terkonfirmasi", cls: "bg-[#D9F0E3] text-[#0F4A35]" },
  completed: { label: "Selesai", cls: "bg-[#E3E8E5] text-[#12261D]" },
  cancelled: { label: "Dibatalkan", cls: "bg-[#E3E8E5] text-[#12261D]/60" },
  expired: { label: "Kedaluwarsa", cls: "bg-[#E3E8E5] text-[#12261D]/60" },
};

const COURT_STATUS: Record<string, string> = {
  available: "Tersedia",
  maintenance: "Perawatan",
  inactive: "Nonaktif",
};

export default function AdminDashboardPage(): React.JSX.Element {
  const router = useRouter();
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/dashboard", { cache: "no-store" });
      if (res.status === 401) return router.push("/login?next=/admin");
      if (res.status === 403) return router.push("/booking");
      const json = await res.json();
      if (!json.success) throw new Error(json.message);
      setData(json.data);
    } catch {
      setError("Dashboard belum bisa dimuat. Cek koneksi server dan MySQL.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  const tanggal = new Date().toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  const cards = data
    ? [
        { label: "Booking main hari ini", value: String(data.stats.bookingsToday), hint: `${data.stats.slotsToday} jam terpesan`, accent: true },
        { label: "Pendapatan bulan ini", value: rupiah(data.stats.revenueMonth), hint: "Booking terkonfirmasi & selesai" },
        { label: "Menunggu pembayaran", value: String(data.stats.pending), hint: "Perlu dicek kasir" },
        { label: "Pelanggan terdaftar", value: String(data.stats.customers), hint: "Customer & member" },
      ]
    : [];

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className={`${head.className} text-4xl leading-none font-extrabold`}>
            Halo, {data?.admin_name ?? "Admin"}
          </h1>
          <p className="mt-1 text-sm text-[#12261D]/60">{tanggal}</p>
        </div>
        <button type="button" onClick={load} disabled={loading} className="text-sm font-semibold text-[#0F4A35] underline-offset-4 hover:underline disabled:opacity-50">
          {loading ? "Memuat..." : "Muat ulang"}
        </button>
      </div>

      {error && <div className="mb-5 rounded-md border-l-4 border-[#FF4B2B] bg-white px-4 py-3 text-sm">{error}</div>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {loading && !data
          ? Array.from({ length: 4 }, (_, i) => <div key={i} className="h-28 animate-pulse rounded-md bg-white" />)
          : cards.map((c) => (
              <div key={c.label} className={`rounded-md p-4 ${c.accent ? "bg-[#0F4A35] text-white" : "bg-white"}`}>
                <p className={`text-sm ${c.accent ? "text-white/75" : "text-[#12261D]/60"}`}>{c.label}</p>
                <p className={`${head.className} mt-1 text-4xl leading-none font-extrabold break-words`}>{c.value}</p>
                <p className={`mt-2 text-xs ${c.accent ? "text-white/65" : "text-[#12261D]/50"}`}>{c.hint}</p>
              </div>
            ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_260px]">
        <section className="rounded-md bg-white p-5">
          <h2 className={`${head.className} text-2xl font-bold`}>Booking terbaru</h2>
          {data && data.recent.length === 0 ? (
            <p className="mt-3 text-sm text-[#12261D]/60">Belum ada booking masuk.</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[460px] text-left text-sm">
                <thead className="text-xs text-[#12261D]/50">
                  <tr>
                    <th className="pb-2 font-semibold">Kode</th>
                    <th className="pb-2 font-semibold">Pemesan</th>
                    <th className="pb-2 font-semibold">Total</th>
                    <th className="pb-2 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data?.recent.map((b) => {
                    const st = STATUS[b.booking_status] ?? { label: b.booking_status, cls: "bg-[#E3E8E5]" };
                    return (
                      <tr key={b.id} className="border-t border-[#12261D]/10">
                        <td className="py-2.5 font-semibold tabular-nums">{b.booking_code}</td>
                        <td className="py-2.5">{b.customer_name}</td>
                        <td className="py-2.5 tabular-nums">{rupiah(b.total_amount)}</td>
                        <td className="py-2.5">
                          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${st.cls}`}>{st.label}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="h-fit rounded-md bg-white p-5">
          <h2 className={`${head.className} text-2xl font-bold`}>Lapangan</h2>
          <div className="mt-3 space-y-3">
            {data?.courts.map((c) => (
              <div key={c.id} className="flex items-center justify-between text-sm">
                <div>
                  <p className="font-semibold">{c.name}</p>
                  <p className="text-xs text-[#12261D]/55">{rupiah(c.hourly_rate)}/jam</p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    c.status === "available" ? "bg-[#D9F0E3] text-[#0F4A35]" : "bg-[#FFE3DC] text-[#C93414]"
                  }`}
                >
                  {COURT_STATUS[c.status] ?? c.status}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}