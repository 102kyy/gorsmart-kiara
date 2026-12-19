import { NextRequest, NextResponse } from "next/server";
import { RowDataPacket } from "mysql2";
import { db } from "@/lib/db";
import { adminGuard } from "@/lib/admin";

const OPEN_HOUR = 8;
const CLOSE_HOUR = 22; // jam terakhir mulai 21:00
const isDate = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
const hh = (h: number) => `${String(h).padStart(2, "0")}:00:00`;
const fail = (message: string, status: number) => NextResponse.json({ success: false, message }, { status });

export async function GET(req: NextRequest) {
  const denied = await adminGuard();
  if (denied) return denied;

  const date = req.nextUrl.searchParams.get("date");
  const courtId = Number(req.nextUrl.searchParams.get("court_id"));
  if (!isDate(date) || !courtId) return fail("date dan court_id wajib diisi", 400);

  try {
    const [courts] = await db.query<RowDataPacket[]>(`SELECT id, name, hourly_rate FROM courts WHERE id = ?`, [courtId]);
    if (courts.length === 0) return fail("Lapangan tidak ditemukan", 404);

    const [rows] = await db.query<RowDataPacket[]>(
      `SELECT cs.id, TIME_FORMAT(cs.start_time, '%H:%i') AS start_time, cs.price, cs.slot_status,
         (SELECT b.booking_code FROM booking_items bi JOIN bookings b ON b.id = bi.booking_id
            WHERE bi.court_schedule_id = cs.id ORDER BY bi.id DESC LIMIT 1) AS booking_code,
         (SELECT u.full_name FROM booking_items bi JOIN bookings b ON b.id = bi.booking_id
            JOIN users u ON u.id = b.user_id
            WHERE bi.court_schedule_id = cs.id ORDER BY bi.id DESC LIMIT 1) AS customer_name
       FROM court_schedules cs
       WHERE cs.court_id = ? AND cs.schedule_date = ?`,
      [courtId, date]
    );
    const byHour = new Map(rows.map((r) => [Number(String(r.start_time).slice(0, 2)), r]));

    const slots = [];
    for (let h = OPEN_HOUR; h < CLOSE_HOUR; h++) {
      const r = byHour.get(h);
      slots.push({
        hour: h,
        start: `${String(h).padStart(2, "0")}:00`,
        end: `${String(h + 1).padStart(2, "0")}:00`,
        id: r ? Number(r.id) : null, // null = belum dibuat di DB (dianggap kosong)
        status: r ? r.slot_status : "open",
        price: r ? r.price : courts[0].hourly_rate,
        booking_code: r?.booking_code ?? null,
        customer_name: r?.customer_name ?? null,
      });
    }
    return NextResponse.json({ success: true, data: { court: courts[0], slots } });
  } catch (e) {
    console.error("GET /api/admin/slots error:", e);
    return fail("Gagal mengambil data slot", 500);
  }
}

export async function POST(req: NextRequest) {
  const denied = await adminGuard();
  if (denied) return denied;

  const body = await req.json().catch(() => ({}));
  const courtId = Number(body.court_id);
  const { date, action } = body as { date?: string; action?: string };
  const hours: number[] = Array.isArray(body.hours) ? body.hours.map(Number) : [];

  if (!courtId || !isDate(date)) return fail("court_id dan date wajib diisi", 400);
  if (!["block", "open", "tournament"].includes(String(action))) return fail("Aksi tidak valid", 400);
  if (hours.length === 0 || hours.some((h) => !Number.isInteger(h) || h < OPEN_HOUR || h >= CLOSE_HOUR)) {
    return fail("Pilih jam yang valid", 400);
  }

  const from = action === "open" ? ["blocked", "tournament"] : ["open"];
  const to = action === "open" ? "open" : action === "block" ? "blocked" : "tournament";

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [courts] = await conn.query<RowDataPacket[]>(`SELECT hourly_rate FROM courts WHERE id = ?`, [courtId]);
    if (courts.length === 0) {
      await conn.rollback();
      return fail("Lapangan tidak ditemukan", 404);
    }

    let changed = 0;
    let skipped = 0;
    for (const h of hours) {
      // slot dibuat dulu kalau belum ada, lalu dikunci supaya aman dari booking bersamaan
      await conn.query(
        `INSERT IGNORE INTO court_schedules (court_id, schedule_date, start_time, end_time, price, slot_status)
         VALUES (?, ?, ?, ?, ?, 'open')`,
        [courtId, date, hh(h), hh(h + 1), courts[0].hourly_rate]
      );
      const [r] = await conn.query<RowDataPacket[]>(
        `SELECT id, slot_status FROM court_schedules
         WHERE court_id = ? AND schedule_date = ? AND start_time = ? FOR UPDATE`,
        [courtId, date, hh(h)]
      );
      if (!r[0] || !from.includes(r[0].slot_status)) {
        skipped++;
        continue;
      }
      await conn.query(`UPDATE court_schedules SET slot_status = ? WHERE id = ?`, [to, r[0].id]);
      changed++;
    }
    await conn.commit();
    return NextResponse.json({ success: true, data: { changed, skipped } });
  } catch (e) {
    await conn.rollback();
    console.error("POST /api/admin/slots error:", e);
    return fail("Gagal mengubah slot", 500);
  } finally {
    conn.release();
  }
}