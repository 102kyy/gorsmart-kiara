import { NextRequest, NextResponse } from "next/server";
import { ResultSetHeader, RowDataPacket } from "mysql2";
import { db } from "@/lib/db";

interface SlotCheckRow extends RowDataPacket {
  id: number;
  court_id: number;
  price: string;
  slot_status: string;
}

export async function GET() {
  try {
    const [rows] = await db.query<RowDataPacket[]>(`
      SELECT 
        b.id,
        b.booking_code,
        u.full_name AS customer_name,
        b.booking_type,
        b.subtotal_amount,
        b.discount_amount,
        b.total_amount,
        b.booking_status,
        b.created_at
      FROM bookings b
      JOIN users u ON b.user_id = u.id
      ORDER BY b.created_at DESC
    `);

    return NextResponse.json({ success: true, data: rows });
  } catch (error) {
    console.error("GET /api/bookings error:", error);
    return NextResponse.json(
      { success: false, message: "Gagal mengambil data reservasi" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const connection = await db.getConnection();

  try {
    const body = await request.json();
    const { user_id, schedule_ids, notes } = body as {
      user_id?: number;
      schedule_ids?: number[];
      notes?: string;
    };

    if (!user_id || !Array.isArray(schedule_ids) || schedule_ids.length === 0) {
      return NextResponse.json(
        { success: false, message: "user_id dan schedule_ids wajib diisi" },
        { status: 400 }
      );
    }

    await connection.beginTransaction();

    const placeholders = schedule_ids.map(() => "?").join(",");
    const [slots] = await connection.query<SlotCheckRow[]>(
      `SELECT id, court_id, price, slot_status 
       FROM court_schedules 
       WHERE id IN (${placeholders}) 
       FOR UPDATE`,
      schedule_ids
    );

    if (slots.length !== schedule_ids.length) {
      await connection.rollback();
      return NextResponse.json(
        { success: false, message: "Sebagian slot jadwal tidak ditemukan" },
        { status: 404 }
      );
    }

    const unavailable = slots.find((s) => s.slot_status !== "open");
    if (unavailable) {
      await connection.rollback();
      return NextResponse.json(
        {
          success: false,
          message: `Slot ID ${unavailable.id} sudah tidak tersedia (${unavailable.slot_status})`,
        },
        { status: 409 }
      );
    }

    const subtotal = slots.reduce((sum, item) => sum + Number(item.price), 0);
    const discount = 0;
    const total = subtotal - discount;
    const bookingCode = `BKG-${Date.now()}`;

    const [bookingRes] = await connection.query<ResultSetHeader>(
      `INSERT INTO bookings 
        (booking_code, user_id, booking_type, subtotal_amount, discount_amount, total_amount, booking_status, notes)
       VALUES (?, ?, 'regular', ?, ?, ?, 'pending', ?)`,
      [bookingCode, user_id, subtotal, discount, total, notes || null]
    );

    const bookingId = bookingRes.insertId;

    for (const slot of slots) {
      await connection.query(
        `INSERT INTO booking_items (booking_id, court_schedule_id, court_id, item_price)
         VALUES (?, ?, ?, ?)`,
        [bookingId, slot.id, slot.court_id, slot.price]
      );

      await connection.query(
        `UPDATE court_schedules SET slot_status = 'booked' WHERE id = ?`,
        [slot.id]
      );
    }

    await connection.commit();

    return NextResponse.json(
      {
        success: true,
        message: "Reservasi berhasil dibuat",
        data: {
          booking_id: bookingId,
          booking_code: bookingCode,
          total_amount: total,
          slots_count: slots.length,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    await connection.rollback();
    console.error("POST /api/bookings error:", error);
    return NextResponse.json(
      { success: false, message: "Terjadi kesalahan saat memproses reservasi" },
      { status: 500 }
    );
  } finally {
    connection.release();
  }
}