// simpan di: src/app/admin/turnamen/page.tsx
"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Barlow_Condensed } from "next/font/google";
import { CATEGORY_LABEL, TSTATUS, rupiah, tgl } from "@/lib/tournament-ui";

const head = Barlow_Condensed({ subsets: ["latin"], weight: ["700", "800"], style: "italic" });

interface Tournament {
  id: number; tournament_code: string; title: string; category: string;
  registration_fee: string; prize_pool: string; max_teams: number;
  start_date: string; end_date: string; registration_deadline: string; status: string;
  team_approved: number; team_pending: number;
}
type Form = {
  title: string; category: string; registration_fee: string; prize_pool: string; max_teams: string;
  start_date: string; end_date: string; registration_deadline: string; status: string;
};
const EMPTY: Form = {
  title: "", category: "open", registration_fee: "0", prize_pool: "0", max_teams: "16",
  start_date: "", end_date: "", registration_deadline: "", status: "draft",
};

export default function AdminTournamentsPage(): React.JSX.Element {
  const router = useRouter();
  const [items, setItems] = useState<Tournament[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ ok: boolean; msg: string } | null>(null);
  const [modal, setModal] = useState<{ id: number | null } | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<Tournament | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/tournaments", { cache: "no-store" });
      if (res.status === 401) return router.push("/login?next=/admin/turnamen");
      if (res.status === 403) return router.push("/booking");
      const j = await res.json();
      if (!j.success) throw new Error();
      setItems(j.data);
    } catch {
      setNotice({ ok: false, msg: "Data turnamen belum bisa dimuat." });
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => { load(); }, [load]);

  const openAdd = () => { setForm(EMPTY); setFormError(""); setModal({ id: null }); };
  const openEdit = (t: Tournament) => {
    setForm({
      title: t.title, category: t.category,
      registration_fee: String(Math.round(Number(t.registration_fee))),
      prize_pool: String(Math.round(Number(t.prize_pool))),
      max_teams: String(t.max_teams), start_date: t.start_date, end_date: t.end_date,
      registration_deadline: t.registration_deadline, status: t.status,
    });
    setFormError("");
    setModal({ id: t.id });
  };
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((p) => ({ ...p, [k]: e.target.value }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modal) return;
    setSaving(true);
    setFormError("");
    try {
      const res = await fetch(modal.id ? `/api/admin/tournaments/${modal.id}` : "/api/admin/tournaments", {
        method: modal.id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.success) {
        setFormError(j.message || `Server mengembalikan error (${res.status}). Cek terminal npm run dev.`);
        return;
      }
      setModal(null);
      setNotice({ ok: true, msg: modal.id ? "Perubahan disimpan." : "Turnamen dibuat." });
      load();
    } catch {
      setFormError("Koneksi bermasalah, coba lagi.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!deleting) return;
    try {
      const res = await fetch(`/api/admin/tournaments/${deleting.id}`, { method: "DELETE" });
      const j = await res.json().catch(() => ({}));
      setNotice({ ok: !!j.success, msg: j.success ? "Turnamen dihapus." : j.message || "Gagal menghapus." });
      if (j.success) load();
    } catch {
      setNotice({ ok: false, msg: "Koneksi bermasalah, coba lagi." });
    } finally {
      setDeleting(null);
    }
  };

  const input = "w-full rounded-md bg-[#EEF1EE] px-3 py-2 text-sm focus:ring-2 focus:ring-[#0F4A35] focus:outline-none";

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className={`${head.className} text-4xl leading-none font-extrabold`}>Turnamen</h1>
          <p className="mt-1 text-sm text-[#12261D]/60">Buat turnamen, atur pendaftaran, dan setujui tim peserta.</p>
        </div>
        <button type="button" onClick={openAdd} className="rounded-md bg-[#FF4B2B] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#E63B1C]">
          + Buat turnamen
        </button>
      </div>

      {notice && (
        <div className={`mb-5 flex items-center justify-between rounded-md border-l-4 bg-white px-4 py-3 text-sm ${notice.ok ? "border-[#0F4A35]" : "border-[#FF4B2B]"}`}>
          <span>{notice.msg}</span>
          <button type="button" onClick={() => setNotice(null)} className="font-semibold underline">Tutup</button>
        </div>
      )}

      {loading && items.length === 0 ? (
        <div className="h-40 animate-pulse rounded-md bg-white" />
      ) : items.length === 0 ? (
        <p className="rounded-md bg-white p-6 text-sm text-[#12261D]/60">Belum ada turnamen. Klik “Buat turnamen” untuk mulai.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {items.map((t) => {
            const st = TSTATUS[t.status] ?? { label: t.status, cls: "bg-[#E3E8E5]" };
            return (
              <div key={t.id} className="flex flex-col rounded-md bg-white p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#12261D]/50">{t.tournament_code} • {CATEGORY_LABEL[t.category]}</p>
                    <h2 className={`${head.className} text-2xl leading-tight font-bold`}>{t.title}</h2>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${st.cls}`}>{st.label}</span>
                </div>
                <p className="mt-2 text-sm text-[#12261D]/70">{tgl(t.start_date)} – {tgl(t.end_date)}</p>
                <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
                  <div><dt className="text-xs text-[#12261D]/50">Biaya</dt><dd className="font-semibold">{Number(t.registration_fee) ? rupiah(t.registration_fee) : "Gratis"}</dd></div>
                  <div><dt className="text-xs text-[#12261D]/50">Hadiah</dt><dd className="font-semibold">{rupiah(t.prize_pool)}</dd></div>
                  <div><dt className="text-xs text-[#12261D]/50">Tim</dt><dd className="font-semibold">{t.team_approved}/{t.max_teams}</dd></div>
                </dl>
                {t.team_pending > 0 && (
                  <p className="mt-3 rounded-md bg-[#FFF0CC] px-3 py-1.5 text-xs font-semibold text-[#8A5A00]">{t.team_pending} tim menunggu persetujuan</p>
                )}
                <div className="mt-4 flex items-center justify-between border-t border-[#12261D]/10 pt-3 text-sm font-semibold">
                  <Link href={`/admin/turnamen/${t.id}`} className="text-[#0F4A35] hover:underline">Kelola peserta →</Link>
                  <div className="flex gap-3">
                    <button type="button" onClick={() => openEdit(t)} className="text-[#0F4A35] hover:underline">Edit</button>
                    <button type="button" onClick={() => setDeleting(t)} className="text-[#C93414] hover:underline">Hapus</button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={save} className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-md bg-white p-5">
            <h2 className={`${head.className} text-2xl font-bold`}>{modal.id ? "Edit turnamen" : "Buat turnamen"}</h2>
            <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <label className="col-span-2"><span className="mb-1 block font-semibold">Nama turnamen</span>
                <input required value={form.title} onChange={set("title")} placeholder="Piala GorSmart 2027" className={input} /></label>
              <label><span className="mb-1 block font-semibold">Kategori</span>
                <select value={form.category} onChange={set("category")} className={input}>
                  {Object.entries(CATEGORY_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select></label>
              <label><span className="mb-1 block font-semibold">Status</span>
                <select value={form.status} onChange={set("status")} className={input}>
                  {Object.entries(TSTATUS).map(([v, s]) => <option key={v} value={v}>{s.label}</option>)}
                </select></label>
              <label><span className="mb-1 block font-semibold">Biaya daftar (Rp)</span>
                <input required type="number" min={0} value={form.registration_fee} onChange={set("registration_fee")} className={input} /></label>
              <label><span className="mb-1 block font-semibold">Total hadiah (Rp)</span>
                <input required type="number" min={0} value={form.prize_pool} onChange={set("prize_pool")} className={input} /></label>
              <label><span className="mb-1 block font-semibold">Mulai</span>
                <input required type="date" value={form.start_date} onChange={set("start_date")} className={input} /></label>
              <label><span className="mb-1 block font-semibold">Selesai</span>
                <input required type="date" value={form.end_date} onChange={set("end_date")} className={input} /></label>
              <label><span className="mb-1 block font-semibold">Batas pendaftaran</span>
                <input required type="datetime-local" value={form.registration_deadline} onChange={set("registration_deadline")} className={input} /></label>
              <label><span className="mb-1 block font-semibold">Maksimal tim</span>
                <input required type="number" min={2} max={256} value={form.max_teams} onChange={set("max_teams")} className={input} /></label>
            </div>
            {formError && <p className="mt-3 border-l-4 border-[#FF4B2B] pl-3 text-sm">{formError}</p>}
            <div className="mt-5 flex justify-end gap-2 text-sm font-bold">
              <button type="button" onClick={() => setModal(null)} className="rounded-md px-4 py-2.5 text-[#12261D]/70 hover:bg-[#EEF1EE]">Batal</button>
              <button type="submit" disabled={saving} className="rounded-md bg-[#0F4A35] px-5 py-2.5 text-white hover:bg-[#0B3727] disabled:opacity-60">{saving ? "Menyimpan..." : "Simpan"}</button>
            </div>
          </form>
        </div>
      )}

      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-md bg-white p-5">
            <h2 className={`${head.className} text-2xl font-bold`}>Hapus {deleting.title}?</h2>
            <p className="mt-2 text-sm text-[#12261D]/70">Data peserta dan pertandingannya ikut terhapus. Hanya turnamen berstatus Draft atau Dibatalkan yang bisa dihapus.</p>
            <div className="mt-5 flex justify-end gap-2 text-sm font-bold">
              <button type="button" onClick={() => setDeleting(null)} className="rounded-md px-4 py-2.5 text-[#12261D]/70 hover:bg-[#EEF1EE]">Batal</button>
              <button type="button" onClick={remove} className="rounded-md bg-[#C93414] px-5 py-2.5 text-white hover:bg-[#A82A0F]">Hapus</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}