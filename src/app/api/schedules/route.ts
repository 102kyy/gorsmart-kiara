import { NextRequest, NextResponse } from "next/server";
import { RowDataPacket } from "mysql2";
import { db } from "@/lib/db";

interface ScheduleRow extends RowDataPacket {
  id: number;
  court_id: number;
  court_code: string;
  court_name: string;
  schedule_date: string;
  start_time: string;
  end_time: string;
  price: string;
  is_peak: number;
  slot_status: string;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const date = searchParams.get("date"); // contoh: ?date=2026-12-05
    const courtId = searchParams.get("court_id");

    let query = `
      SELECT 
        cs.id,
        cs.court_id,
        c.court_code,
        c.name AS court_name,
        DATE_FORMAT(cs.schedule_date, '%Y-%m-%d') AS schedule_date,
        cs.start_time,
        cs.end_time,
        cs.price,
        cs.is_peak,
        cs.slot_status
      FROM court_schedules cs
      JOIN courts c ON cs.court_id = c.id
      WHERE 1=1
    `;
    const params: (string | number)[] = [];

    if (date) {
      query += " AND cs.schedule_date = ?";
      params.push(date);
    }

    if (courtId) {
      query += " AND cs.court_id = ?";
      params.push(Number(courtId));
    }

    query += " ORDER BY cs.schedule_date ASC, cs.start_time ASC, cs.court_id ASC";

    const [rows] = await db.query<ScheduleRow[]>(query, params);

    return NextResponse.json({
      success: true,
      total: rows.length,
      data: rows,
    });
  } catch (error) {
    console.error("GET /api/schedules error:", error);
    return NextResponse.json(
      { success: false, message: "Gagal mengambil jadwal lapangan" },
      { status: 500 }
    );
  }
}