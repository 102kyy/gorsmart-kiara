import { NextResponse } from "next/server";
import { RowDataPacket } from "mysql2";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";

const num = async (sql: string): Promise<number> => {
  const [rows] = await db.query<RowDataPacket[]>(sql);
  return Number(rows[0]?.n ?? 0);
};

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ success: false, message: "Belum login" }, { status: 401 });
  }
  if (session.role !== "admin") {
    return NextResponse.json({ success: false, message: "Khusus admin" }, { status: 403 });
  }

  try {
    const [bookingsToday, revenueMonth, pending, slotsToday, customers] = await Promise.all([
      num(`SELECT COUNT(DISTINCT b.id) AS n
           FROM bookings b
           JOIN booking_items bi ON bi.booking_id = b.id
           JOIN court_schedules cs ON cs.id = bi.court_schedule_id
           WHERE cs.schedule_date = CURDATE()
             AND b.booking_status IN ('pending','confirmed','completed')`),
      num(`SELECT COALESCE(SUM(total_amount),0) AS n FROM bookings
           WHERE booking_status IN ('confirmed','completed')
             AND YEAR(created_at) = YEAR(CURDATE()) AND MONTH(created_at) = MONTH(CURDATE())`),
      num(`SELECT COUNT(*) AS n FROM bookings WHERE booking_status = 'pending'`),
      num(`SELECT COUNT(*) AS n FROM court_schedules
           WHERE schedule_date = CURDATE() AND slot_status = 'booked'`),
      num(`SELECT COUNT(*) AS n FROM users WHERE role IN ('customer','member')`),
    ]);

    const [recent] = await db.query<RowDataPacket[]>(
      `SELECT b.id, b.booking_code, u.full_name AS customer_name,
              b.total_amount, b.booking_status, b.created_at
       FROM bookings b JOIN users u ON u.id = b.user_id
       ORDER BY b.created_at DESC LIMIT 8`
    );
    const [courts] = await db.query<RowDataPacket[]>(
      `SELECT id, name, status, hourly_rate FROM courts ORDER BY id ASC`
    );

    return NextResponse.json({
      success: true,
      data: {
        admin_name: session.name,
        stats: { bookingsToday, revenueMonth, pending, slotsToday, customers },
        recent,
        courts,
      },
    });
  } catch (error) {
    console.error("GET /api/admin/dashboard error:", error);
    return NextResponse.json({ success: false, message: "Gagal memuat dashboard" }, { status: 500 });
  }
}