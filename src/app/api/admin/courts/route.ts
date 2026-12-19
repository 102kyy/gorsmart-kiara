// simpan di: src/app/api/admin/courts/route.ts
import { NextRequest, NextResponse } from "next/server";
import { ResultSetHeader, RowDataPacket } from "mysql2";
import { db } from "@/lib/db";
import { adminGuard, nextCourtCode, parseCourtInput } from "@/lib/admin";

export async function GET() {
  const denied = await adminGuard();
  if (denied) return denied;
  try {
    const [rows] = await db.query<RowDataPacket[]>(
      `SELECT c.id, c.court_code, c.name, c.floor_type, c.hourly_rate, c.peak_hourly_rate,
              c.status, c.description, c.photo_url,
              (SELECT COUNT(*) FROM booking_items bi WHERE bi.court_id = c.id) AS booking_count
       FROM courts c ORDER BY c.id ASC`
    );
    return NextResponse.json({
      success: true,
      data: rows,
      next_code: nextCourtCode(rows.map((r) => String(r.court_code))),
    });
  } catch (error) {
    console.error("GET /api/admin/courts error:", error);
    return NextResponse.json({ success: false, message: "Gagal mengambil data lapangan" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const denied = await adminGuard();
  if (denied) return denied;
  try {
    const { data, error } = parseCourtInput(await req.json());
    if (!data) return NextResponse.json({ success: false, message: error }, { status: 400 });

    // Kode dibuat server; kalau tabrakan (dua admin tambah bersamaan) coba lagi
    for (let attempt = 0; attempt < 3; attempt++) {
      const [codes] = await db.query<RowDataPacket[]>(`SELECT court_code FROM courts ORDER BY id ASC`);
      const code = nextCourtCode(codes.map((r) => String(r.court_code)));
      try {
        const [res] = await db.query<ResultSetHeader>(
          `INSERT INTO courts (court_code, name, floor_type, hourly_rate, peak_hourly_rate, status, description)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [code, data.name, data.floor_type, data.hourly_rate, data.peak_hourly_rate, data.status, data.description]
        );
        return NextResponse.json({ success: true, data: { id: res.insertId, court_code: code } }, { status: 201 });
      } catch (e) {
        if ((e as { code?: string }).code !== "ER_DUP_ENTRY") throw e;
      }
    }
    return NextResponse.json({ success: false, message: "Gagal membuat kode lapangan, coba lagi" }, { status: 409 });
  } catch (e) {
    console.error("POST /api/admin/courts error:", e);
    return NextResponse.json({ success: false, message: "Gagal menambah lapangan" }, { status: 500 });
  }
}