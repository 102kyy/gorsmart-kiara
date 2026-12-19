"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Barlow_Condensed } from "next/font/google";
import { CATEGORY_LABEL, PAY_STATUS, REG_STATUS, TSTATUS, rupiah, tgl } from "@/lib/tournament-ui";

const head = Barlow_Condensed({ subsets: ["latin"], weight: ["700", "800"], style: "italic" });

interface Tournament {
  id: number; tournament_code: string; title: string; category: string; registration_fee: string;
  prize_pool: string; max_teams: number; start_date: string; end_date: string;
  registration_deadline: string; status: string;
}
interface Team {
  id: number; team_name: string; player_1_name: string; player_2_name: string | null;
  contact_phone: string; payment_status: string; registration_status: string;
}
const EMPTY = { team_name: "", players: "", contact_phone: "" };
const countPlayers = (s: string) => s.split(/[,;\n]+/).map((n) => n.trim()).filter(Boolean).length;

export default function AdminTournamentDetailPage(): React.JSX.Element {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const [t, setT] = useState<Tournament | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ ok: boolean; msg: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/tournaments/${id}`, { cache: "no-store" });
      if (res.status === 401) return router.push(`/login?next=/admin/turnamen/${id}`);
      if (res.status === 403) return router.push("/booking");
      const j = await res.json();
      if (!j.success) throw new Error(j.message);
      setT(j.data.tournament);
      setTeams(j.data.teams);
    } catch (e) {
      setNotice({ ok: false, msg: e instanceof Error && e.message ? e.message : "Data belum bisa dimuat." });
    } finally {
      setLoading(false);
    }
  }, [id, router]);

  useEffect(() => { load(); }, [load]);

  const patch = async (teamId: number, body: Record<string, string>) => {
    const res = await fetch(`/api/admin/tournaments/${id}/teams/${teamId}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok || !j.success) setNotice({ ok: false, msg: j.message || `Server error (${res.status})` });
    load();
  };

  const removeTeam = async (team: Team) => {
    await fetch(`/api/admin/tournaments/${id}/teams/${team.id}`, { method: "DELETE" });
    setNotice({ ok: true, msg: `Tim ${team.team_name} dihapus.` });
    load();
  };

  const addTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      const res = await fetch(`/api/admin/tournaments/${id}/teams`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.success) { setFormError(j.message || `Server error (${res.status})`); return; }
      setAdding(false);
      setForm(EMPTY);
      setNotice({ ok: true, msg: "Peserta ditambahkan, statusnya menunggu persetujuan." });
      load();
    } catch {
      setFormError("Koneksi bermasalah, coba lagi.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="mx-auto max-w-5xl px-4 py-6"><div className="h-40 animate-pulse rounded-md bg-white" /></div>;
  if (!t) return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <p className="rounded-md bg-white p-6 text-sm">{notice?.msg ?? "Turnamen tidak ditemukan."}</p>
      <Link href="/admin/turnamen" className="mt-3 inline-block text-sm font-semibold text-[#0F4A35] underline">← Kembali</Link>
    </div>
  );

  const st = TSTATUS[t.status] ?? { label: t.status, cls: "bg-[#E3E8E5]" };
  const approved = teams.filter((x) => x.registration_status === "approved").length;
  const input = "w-full rounded-md bg-[#EEF1EE] px-3 py-2 text-sm focus:ring-2 focus:ring-[#0F4A35] focus:outline-none";

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <Link href="/admin/turnamen" className="text-sm font-semibold text-[#0F4A35] hover:underline">← Semua turnamen</Link>

      <div className="mt-3 rounded-md bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-[#12261D]/50">{t.tournament_code} • {CATEGORY_LABEL[t.category]}</p>
            <h1 className={`${head.className} text-4xl leading-none font-extrabold`}>{t.title}</h1>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${st.cls}`}>{st.label}</span>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div><dt className="text-xs text-[#12261D]/50">Tanggal</dt><dd className="font-semibold">{tgl(t.start_date)} – {tgl(t.end_date)}</dd></div>
          <div><dt className="text-xs text-[#12261D]/50">Biaya daftar</dt><dd className="font-semibold">{Number(t.registration_fee) ? rupiah(t.registration_fee) : "Gratis"}</dd></div>
          <div><dt className="text-xs text-[#12261D]/50">Total hadiah</dt><dd className="font-semibold">{rupiah(t.prize_pool)}</dd></div>
          <div><dt className="text-xs text-[#12261D]/50">Tim disetujui</dt><dd className="font-semibold">{approved} / {t.max_teams}</dd></div>
        </dl>
      </div>

      {notice && (
        <div className={`mt-4 flex items-center justify-between rounded-md border-l-4 bg-white px-4 py-3 text-sm ${notice.ok ? "border-[#0F4A35]" : "border-[#FF4B2B]"}`}>
          <span>{notice.msg}</span>
          <button type="button" onClick={() => setNotice(null)} className="font-semibold underline">Tutup</button>
        </div>
      )}

      <div className="mt-6 flex items-end justify-between">
        <h2 className={`${head.className} text-2xl font-bold`}>Peserta ({teams.length})</h2>
        <button type="button" onClick={() => { setForm(EMPTY); setFormError(""); setAdding(true); }} className="rounded-md bg-[#FF4B2B] px-4 py-2 text-sm font-bold text-white hover:bg-[#E63B1C]">
          + Tambah peserta
        </button>
      </div>

      {teams.length === 0 ? (
        <p className="mt-3 rounded-md bg-white p-6 text-sm text-[#12261D]/60">Belum ada tim yang mendaftar.</p>
      ) : (
        <div className="mt-3 overflow-x-auto rounded-md bg-white p-2">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs text-[#12261D]/50">
              <tr><th className="p-3 font-semibold">Tim</th><th className="p-3 font-semibold">Kontak</th><th className="p-3 font-semibold">Pembayaran</th><th className="p-3 font-semibold">Status</th><th className="p-3 font-semibold">Aksi</th></tr>
            </thead>
            <tbody>
              {teams.map((x) => {
                const rs = REG_STATUS[x.registration_status] ?? { label: x.registration_status, cls: "bg-[#E3E8E5]" };
                return (
                  <tr key={x.id} className="border-t border-[#12261D]/10 align-top">
                    <td className="p-3"><p className="font-semibold">{x.team_name}</p><p className="text-xs text-[#12261D]/55">{[x.player_1_name, x.player_2_name].filter(Boolean).join(", ")}</p>
                      <p className="text-xs font-semibold text-[#0F4A35]">{countPlayers([x.player_1_name, x.player_2_name].filter(Boolean).join(","))} pemain</p></td>
                    <td className="p-3 tabular-nums">{x.contact_phone}</td>
                    <td className="p-3">
                      <select value={x.payment_status} onChange={(e) => patch(x.id, { payment_status: e.target.value })} className="rounded-md bg-[#EEF1EE] px-2 py-1 text-xs font-semibold">
                        {Object.entries(PAY_STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                    </td>
                    <td className="p-3"><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${rs.cls}`}>{rs.label}</span></td>
                    <td className="p-3">
                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs font-bold">
                        {x.registration_status !== "approved" && <button type="button" onClick={() => patch(x.id, { registration_status: "approved" })} className="text-[#0F4A35] hover:underline">Setujui</button>}
                        {x.registration_status !== "rejected" && <button type="button" onClick={() => patch(x.id, { registration_status: "rejected" })} className="text-[#C93414] hover:underline">Tolak</button>}
                        <button type="button" onClick={() => removeTeam(x)} className="text-[#12261D]/50 hover:underline">Hapus</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {adding && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={addTeam} className="w-full max-w-md rounded-md bg-white p-5">
            <h2 className={`${head.className} text-2xl font-bold`}>Tambah peserta</h2>
            <div className="mt-4 space-y-3 text-sm">
              <label className="block"><span className="mb-1 block font-semibold">Nama tim</span><input required value={form.team_name} onChange={(e) => setForm({ ...form, team_name: e.target.value })} className={input} /></label>
              <label className="block">
                <span className="mb-1 block font-semibold">Nama pemain</span>
                <input
                  required
                  value={form.players}
                  onChange={(e) => setForm({ ...form, players: e.target.value })}
                  placeholder="Budi, Andi, Citra"
                  className={input}
                />
                <span className="mt-1 block text-xs text-[#12261D]/55">
                  Tunggal: tulis satu nama. Ganda atau regu: pisahkan dengan koma.
                  {form.players.trim() && <strong className="text-[#0F4A35]"> {countPlayers(form.players)} pemain</strong>}
                </span>
              </label>
              <label className="block"><span className="mb-1 block font-semibold">No. HP</span><input required value={form.contact_phone} onChange={(e) => setForm({ ...form, contact_phone: e.target.value })} className={input} /></label>
            </div>
            {formError && <p className="mt-3 border-l-4 border-[#FF4B2B] pl-3 text-sm">{formError}</p>}
            <div className="mt-5 flex justify-end gap-2 text-sm font-bold">
              <button type="button" onClick={() => setAdding(false)} className="rounded-md px-4 py-2.5 text-[#12261D]/70 hover:bg-[#EEF1EE]">Batal</button>
              <button type="submit" disabled={saving} className="rounded-md bg-[#0F4A35] px-5 py-2.5 text-white disabled:opacity-60">{saving ? "Menyimpan..." : "Simpan"}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}