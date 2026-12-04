import { NextResponse } from "next/server";
import { RowDataPacket } from "mysql2";
import { db } from "@/lib/db";

interface CourtRow extends RowDataPacket {
  id: number;
  court_code: string;
  name: string;
  floor_type: string;
  hourly_rate: string;
  peak_hourly_rate: string | null;
  status: string;
  description: string | null;
}

export async function GET() {
  try {
    const [rows] = await db.query<CourtRow[]>(
      `SELECT id, court_code, name, floor_type, hourly_rate, peak_hourly_rate, status, description
       FROM courts
       ORDER BY id ASC`
    );

    return NextResponse.json({
      success: true,
      data: rows,
    });
  } catch (error) {
    console.error("GET /api/courts error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil data lapangan",
      },
      { status: 500 }
    );
  }
}