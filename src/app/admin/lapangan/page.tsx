// simpan di: src/app/admin/lapangan/page.tsx  (menimpa yang lama)
"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Barlow_Condensed } from "next/font/google";

const head = Barlow_Condensed({ subsets: ["latin"], weight: ["700", "800"], style: "italic" });

interface Court {
  id: number;
  court_code: string;
  name: string;
  floor_type: string;
  hourly_rate: string;
  peak_hourly_rate: string | null;
  status: string;
  description: string | null;
  photo_url: string | null;
  booking_count: number;
}

type Form = {
  name: string;
  floor_type: string;
  hourly_rate: string;
  peak_hourly_rate: string;
  status: string;
  description: string;
};

const EMPTY: Form = {
  name: "",
  floor_type: "vinyl",
  hourly_rate: "",
  peak_hourly_rate: "",
  status: "available",
  description: "",
};

const FLOOR: Record<string, string> = { vinyl: "Vinyl", wooden: "Kayu", mat: "Matras", other: "Lainnya" };
const STATUS: Record<string, { label: string; cls: string }> = {
  available: { label: "Tersedia", cls: "bg-[#D9F0E3] text-[#0F4A35]" },
  maintenance: { label: "Perawatan", cls: "bg-[#FFF0CC] text-[#8A5A00]" },
  inactive: { label: "Nonaktif", cls: "bg-[#E3E8E5] text-[#12261D]/60" },
};

const rupiah = (v: number | string): string =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(v) || 0);

export default function AdminCourtsPage(): React.JSX.Element {
  const router = useRouter();
  const [courts, setCourts] = useState<Court[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ ok: boolean; msg: string } | null>(null);

  const [modal, setModal] = useState<{ id: number | null } | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<Court | null>(null);
  const [nextCode, setNextCode] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/courts", { cache: "no-store" });
      if (res.status === 401) return router.push("/login?next=/admin/lapangan");
      if (res.status === 403) return router.push("/booking");
      const json = await res.json();
      if (!json.success) throw new Error();
      setCourts(json.data);
      setNextCode(json.next_code ?? "");
    } catch {
      setNotice({ ok: false, msg: "Data lapangan belum bisa dimuat." });
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  const resetPhoto = (current: string | null = null) => {
    setPhotoFile(null);
    setRemovePhoto(false);
    setPhotoPreview(current);
  };

  const openAdd = () => {
    setForm(EMPTY);
    setFormError("");
    resetPhoto();
    setModal({ id: null });
  };

  const onPickPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 2 * 1024 * 1024) {
      setFormError("Ukuran foto maksimal 2 MB.");
      e.target.value = "";
      return;
    }
    setFormError("");
    setPhotoFile(f);
    setRemovePhoto(false);
    setPhotoPreview(URL.createObjectURL(f));
  };

  const openEdit = (c: Court) => {
    setForm({
      name: c.name,
      floor_type: c.floor_type,
      hourly_rate: String(Math.round(Number(c.hourly_rate))),
      peak_hourly_rate: c.peak_hourly_rate ? String(Math.round(Number(c.peak_hourly_rate))) : "",
      status: c.status,
      description: c.description ?? "",
    });
    setFormError("");
    resetPhoto(c.photo_url);
    setModal({ id: c.id });
  };

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((p) => ({ ...p, [k]: e.target.value }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modal) return;
    setSaving(true);
    setFormError("");
    try {
      const res = await fetch(modal.id ? `/api/admin/courts/${modal.id}` : "/api/admin/courts", {
        method: modal.id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFormError(json.message || "Belum berhasil disimpan.");
        return;
      }

      const courtId: number = modal.id ?? json.data.id;
      let photoMsg = "";
      if (photoFile) {
        const fd = new FormData();
        fd.append("photo", photoFile);
        const pr = await fetch(`/api/admin/courts/${courtId}/photo`, { method: "POST", body: fd });
        const pj = await pr.json();
        if (!pr.ok || !pj.success) photoMsg = ` Tapi foto gagal diunggah: ${pj.message}`;
      } else if (removePhoto && modal.id) {
        await fetch(`/api/admin/courts/${courtId}/photo`, { method: "DELETE" });
      }

      setModal(null);
      setNotice({
        ok: !photoMsg,
        msg: (modal.id ? "Perubahan disimpan." : "Lapangan baru ditambahkan.") + photoMsg,
      });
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
      const res = await fetch(`/api/admin/courts/${deleting.id}`, { method: "DELETE" });
      const json = await res.json();
      setNotice({ ok: res.ok && json.success, msg: json.success ? "Lapangan dihapus." : json.message });
      if (json.success) load();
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
          <h1 className={`${head.className} text-4xl leading-none font-extrabold`}>Kelola lapangan</h1>
          <p className="mt-1 text-sm text-[#12261D]/60">Atur harga, jenis lantai, dan status tiap lapangan.</p>
        </div>
        <button type="button" onClick={openAdd} className="rounded-md bg-[#FF4B2B] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#E63B1C]">
          + Tambah lapangan
        </button>
      </div>

      {notice && (
        <div className={`mb-5 flex items-center justify-between rounded-md border-l-4 bg-white px-4 py-3 text-sm ${notice.ok ? "border-[#0F4A35]" : "border-[#FF4B2B]"}`}>
          <span>{notice.msg}</span>
          <button type="button" onClick={() => setNotice(null)} className="font-semibold underline">Tutup</button>
        </div>
      )}

      {loading && courts.length === 0 ? (
        <div className="h-40 animate-pulse rounded-md bg-white" />
      ) : courts.length === 0 ? (
        <p className="rounded-md bg-white p-6 text-sm text-[#12261D]/60">Belum ada lapangan. Klik “Tambah lapangan” untuk mulai.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {courts.map((c) => {
            const st = STATUS[c.status] ?? { label: c.status, cls: "bg-[#E3E8E5]" };
            return (
              <div key={c.id} className="flex flex-col rounded-md bg-white p-5">
                <div className="-mx-5 -mt-5 mb-4 aspect-[16/9] overflow-hidden rounded-t-md bg-[#E3E8E5]">
                  {c.photo_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.photo_url} alt={c.name} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-sm text-[#12261D]/40">Belum ada foto</div>
                  )}
                </div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#12261D]/50">{c.court_code}</p>
                    <h2 className={`${head.className} text-2xl leading-tight font-bold`}>{c.name}</h2>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${st.cls}`}>{st.label}</span>
                </div>

                <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
                  <div>
                    <dt className="text-xs text-[#12261D]/50">Harga/jam</dt>
                    <dd className="font-semibold tabular-nums">{rupiah(c.hourly_rate)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#12261D]/50">Jam ramai</dt>
                    <dd className="font-semibold tabular-nums">{c.peak_hourly_rate ? rupiah(c.peak_hourly_rate) : "-"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#12261D]/50">Lantai</dt>
                    <dd className="font-semibold">{FLOOR[c.floor_type] ?? c.floor_type}</dd>
                  </div>
                </dl>

                <p className="mt-3 flex-1 text-sm text-[#12261D]/65">{c.description || "Belum ada keterangan."}</p>

                <div className="mt-4 flex items-center justify-between border-t border-[#12261D]/10 pt-3 text-sm">
                  <span className="text-xs text-[#12261D]/50">{c.booking_count} booking</span>
                  <div className="flex gap-3 font-semibold">
                    <button type="button" onClick={() => openEdit(c)} className="text-[#0F4A35] hover:underline">Edit</button>
                    <button type="button" onClick={() => setDeleting(c)} className="text-[#C93414] hover:underline">Hapus</button>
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
            <h2 className={`${head.className} text-2xl font-bold`}>{modal.id ? "Edit lapangan" : "Tambah lapangan"}</h2>

            <div className="mt-4 grid grid-cols-3 gap-3 text-sm">
              <label className="col-span-1">
                <span className="mb-1 block font-semibold">Kode</span>
                <input
                  readOnly
                  value={modal.id ? courts.find((c) => c.id === modal.id)?.court_code ?? "" : nextCode}
                  className={`${input} cursor-not-allowed text-[#12261D]/60`}
                />
              </label>
              <label className="col-span-2">
                <span className="mb-1 block font-semibold">Nama lapangan</span>
                <input required value={form.name} onChange={set("name")} placeholder="Lapangan 1 (Utama)" className={input} />
              </label>
              <label>
                <span className="mb-1 block font-semibold">Lantai</span>
                <select value={form.floor_type} onChange={set("floor_type")} className={input}>
                  {Object.entries(FLOOR).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </label>
              <label className="col-span-2">
                <span className="mb-1 block font-semibold">Status</span>
                <select value={form.status} onChange={set("status")} className={input}>
                  {Object.entries(STATUS).map(([v, s]) => <option key={v} value={v}>{s.label}</option>)}
                </select>
              </label>
              <label className="col-span-3 sm:col-span-1">
                <span className="mb-1 block font-semibold">Harga/jam (Rp)</span>
                <input required type="number" min={1} value={form.hourly_rate} onChange={set("hourly_rate")} placeholder="50000" className={input} />
              </label>
              <label className="col-span-3 sm:col-span-2">
                <span className="mb-1 block font-semibold">Harga jam ramai (Rp, opsional)</span>
                <input type="number" min={0} value={form.peak_hourly_rate} onChange={set("peak_hourly_rate")} placeholder="60000" className={input} />
              </label>
              <div className="col-span-3">
                <span className="mb-1 block font-semibold">Foto lapangan</span>
                <div className="flex items-center gap-3">
                  <div className="h-20 w-32 shrink-0 overflow-hidden rounded-md bg-[#E3E8E5]">
                    {photoPreview && !removePhoto ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={photoPreview} alt="Pratinjau" className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-[#12261D]/40">Belum ada</div>
                    )}
                  </div>
                  <div className="space-y-1 text-xs">
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={onPickPhoto} className="block w-full text-xs file:mr-2 file:rounded-md file:border-0 file:bg-[#0F4A35] file:px-3 file:py-1.5 file:font-semibold file:text-white" />
                    <p className="text-[#12261D]/50">JPG, PNG, atau WEBP. Maksimal 2 MB.</p>
                    {(photoPreview || photoFile) && !removePhoto && (
                      <button type="button" onClick={() => { setRemovePhoto(true); setPhotoFile(null); }} className="font-semibold text-[#C93414] hover:underline">
                        Hapus foto
                      </button>
                    )}
                  </div>
                </div>
              </div>
              <label className="col-span-3">
                <span className="mb-1 block font-semibold">Keterangan</span>
                <textarea rows={3} value={form.description} onChange={set("description")} placeholder="Misal: lampu bebas silau, ruang gerak lega." className={input} />
              </label>
            </div>

            {formError && <p className="mt-3 border-l-4 border-[#FF4B2B] pl-3 text-sm">{formError}</p>}

            <div className="mt-5 flex justify-end gap-2 text-sm font-bold">
              <button type="button" onClick={() => setModal(null)} className="rounded-md px-4 py-2.5 text-[#12261D]/70 hover:bg-[#EEF1EE]">
                Batal
              </button>
              <button type="submit" disabled={saving} className="rounded-md bg-[#0F4A35] px-5 py-2.5 text-white hover:bg-[#0B3727] disabled:opacity-60">
                {saving ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </form>
        </div>
      )}

      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-md bg-white p-5">
            <h2 className={`${head.className} text-2xl font-bold`}>Hapus {deleting.name}?</h2>
            <p className="mt-2 text-sm text-[#12261D]/70">
              Jadwal lapangan ini ikut terhapus. Kalau sudah pernah dibooking, hapus akan ditolak, dan sebaiknya ubah statusnya jadi Nonaktif.
            </p>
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