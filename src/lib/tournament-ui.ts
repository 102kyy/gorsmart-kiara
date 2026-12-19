export const CATEGORY_LABEL: Record<string, string> = {
  ms: "Tunggal Putra", ws: "Tunggal Putri", md: "Ganda Putra", wd: "Ganda Putri",
  xd: "Ganda Campuran", beregu: "Beregu", open: "Terbuka",
};

export const TSTATUS: Record<string, { label: string; cls: string }> = {
  draft: { label: "Draft", cls: "bg-[#E3E8E5] text-[#12261D]/70" },
  open_registration: { label: "Pendaftaran dibuka", cls: "bg-[#D9F0E3] text-[#0F4A35]" },
  ongoing: { label: "Berlangsung", cls: "bg-[#FFF0CC] text-[#8A5A00]" },
  completed: { label: "Selesai", cls: "bg-[#E3E8E5] text-[#12261D]" },
  cancelled: { label: "Dibatalkan", cls: "bg-[#FFE3DC] text-[#C93414]" },
};

export const REG_STATUS: Record<string, { label: string; cls: string }> = {
  pending: { label: "Menunggu", cls: "bg-[#FFF0CC] text-[#8A5A00]" },
  approved: { label: "Disetujui", cls: "bg-[#D9F0E3] text-[#0F4A35]" },
  rejected: { label: "Ditolak", cls: "bg-[#FFE3DC] text-[#C93414]" },
  withdrawn: { label: "Mundur", cls: "bg-[#E3E8E5] text-[#12261D]/60" },
};

export const PAY_STATUS: Record<string, string> = {
  unpaid: "Belum bayar", paid: "Sudah bayar", verified: "Terverifikasi", refunded: "Dikembalikan",
};

export const rupiah = (v: number | string): string =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(v) || 0);

export const tgl = (d: string): string =>
  new Date(`${d.slice(0, 10)}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });