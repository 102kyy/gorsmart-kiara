export const CATEGORIES = ["ms", "ws", "md", "wd", "xd", "beregu", "open"];
export const STATUSES = ["draft", "open_registration", "ongoing", "completed", "cancelled"];

export interface TournamentInput {
  title: string;
  category: string;
  registration_fee: number;
  prize_pool: number;
  max_teams: number;
  start_date: string;
  end_date: string;
  registration_deadline: string; // "YYYY-MM-DD HH:mm:00"
  status: string;
}

const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

export function parseTournamentInput(b: Record<string, unknown>): { data?: TournamentInput; error?: string } {
  const title = String(b.title ?? "").trim();
  const category = String(b.category ?? "");
  const status = String(b.status ?? "draft");
  const fee = Number(b.registration_fee ?? 0);
  const prize = Number(b.prize_pool ?? 0);
  const max = Number(b.max_teams);
  const start = String(b.start_date ?? "");
  const end = String(b.end_date ?? "");
  const dl = String(b.registration_deadline ?? "").replace("T", " ");

  if (!title || title.length > 150) return { error: "Nama turnamen wajib diisi (maks. 150 karakter)" };
  if (!CATEGORIES.includes(category)) return { error: "Kategori tidak valid" };
  if (!STATUSES.includes(status)) return { error: "Status tidak valid" };
  if (!Number.isFinite(fee) || fee < 0) return { error: "Biaya pendaftaran tidak valid" };
  if (!Number.isFinite(prize) || prize < 0) return { error: "Total hadiah tidak valid" };
  if (!Number.isInteger(max) || max < 2 || max > 256) return { error: "Maksimal tim harus 2 sampai 256" };
  if (!isDate(start) || !isDate(end)) return { error: "Tanggal mulai dan selesai wajib diisi" };
  if (end < start) return { error: "Tanggal selesai tidak boleh sebelum tanggal mulai" };
  if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(dl)) return { error: "Batas pendaftaran wajib diisi" };

  return {
    data: {
      title, category, registration_fee: fee, prize_pool: prize, max_teams: max,
      start_date: start, end_date: end, registration_deadline: `${dl.slice(0, 16)}:00`, status,
    },
  };
}

export function nextTournamentCode(codes: string[], year: number): string {
  const prefix = `TRN-${year}-`;
  const nums = codes.filter((c) => c.startsWith(prefix)).map((c) => Number(c.slice(prefix.length))).filter(Number.isFinite);
  return `${prefix}${String((nums.length ? Math.max(...nums) : 0) + 1).padStart(3, "0")}`;
}