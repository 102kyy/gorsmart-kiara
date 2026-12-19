// simpan di: src/lib/admin.ts  (menimpa yang lama)
import { promises as fs } from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";

export async function adminGuard(): Promise<NextResponse | null> {
  const s = await getSession();
  if (!s) return NextResponse.json({ success: false, message: "Belum login" }, { status: 401 });
  if (s.role !== "admin") return NextResponse.json({ success: false, message: "Khusus admin" }, { status: 403 });
  return null;
}

/* ---------- Kode lapangan otomatis ---------- */

// Meneruskan pola kode terakhir: LP-01, LP-02 -> LP-03 (awalan & jumlah digit mengikuti yang sudah ada)
export function nextCourtCode(codes: string[]): string {
  const parsed = codes
    .map((c) => c.match(/^(.*?)(\d+)$/))
    .filter((m): m is RegExpMatchArray => m !== null);
  if (parsed.length === 0) return "LP-01";
  const last = parsed[parsed.length - 1];
  const prefix = last[1];
  const width = last[2].length;
  const max = Math.max(...parsed.filter((m) => m[1] === prefix).map((m) => Number(m[2])));
  return `${prefix}${String(max + 1).padStart(width, "0")}`;
}

/* ---------- Foto lapangan ---------- */

export const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads", "courts");
export const UPLOAD_URL = "/uploads/courts";
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

// Cek isi file (bukan cuma nama/ekstensi) supaya yang masuk benar-benar gambar
export function detectImageExt(buf: Buffer): "jpg" | "png" | "webp" | null {
  if (buf.length > 12 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (buf.length > 12 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buf.length > 12 && buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return "webp";
  return null;
}

export async function removePhotoFile(url: string | null | undefined): Promise<void> {
  if (!url || !url.startsWith(UPLOAD_URL + "/")) return;
  await fs.unlink(path.join(UPLOAD_DIR, path.basename(url))).catch(() => {});
}

/* ---------- Validasi input lapangan ---------- */

const FLOORS = ["vinyl", "wooden", "mat", "other"];
const STATUSES = ["available", "maintenance", "inactive"];

export interface CourtInput {
  name: string;
  floor_type: string;
  hourly_rate: number;
  peak_hourly_rate: number | null;
  status: string;
  description: string | null;
}

export function parseCourtInput(b: Record<string, unknown>): { data?: CourtInput; error?: string } {
  const name = String(b.name ?? "").trim();
  const floor_type = String(b.floor_type ?? "");
  const status = String(b.status ?? "available");
  const hourly_rate = Number(b.hourly_rate);
  const peakRaw = String(b.peak_hourly_rate ?? "").trim();
  const peak = peakRaw === "" ? null : Number(peakRaw);
  const description = String(b.description ?? "").trim() || null;

  if (!name || name.length > 80) return { error: "Nama lapangan wajib diisi (maks. 80 karakter)" };
  if (!FLOORS.includes(floor_type)) return { error: "Jenis lantai tidak valid" };
  if (!STATUSES.includes(status)) return { error: "Status tidak valid" };
  if (!Number.isFinite(hourly_rate) || hourly_rate <= 0) return { error: "Harga per jam harus lebih dari 0" };
  if (peak !== null && (!Number.isFinite(peak) || peak < 0)) return { error: "Harga jam ramai tidak valid" };

  return { data: { name, floor_type, hourly_rate, peak_hourly_rate: peak, status, description } };
}