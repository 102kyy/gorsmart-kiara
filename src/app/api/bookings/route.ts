import { NextRequest, NextResponse } from "next/server";
import { ResultSetHeader, RowDataPacket } from "mysql2";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";

interface SlotCheckRow extends RowDataPacket {
  id: number;
  court_id: number;
  price: string;
  slot_status: string;
}

interface SlotInput {
  id?: number;
  court_id?: number;
  schedule_date?: string;
  start_time: string;
  end_time: string;
  price?: number;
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
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { success: false, message: "Silakan login dulu" },
      { status: 401 }
    );
  }
  const user_id = session.id;

  const connection = await db.getConnection();

  try {
    const body = await request.json();
    const {
      schedule_ids,
      slots: slotInputs,
      court_id,
      schedule_date,
      customer_name,
      customer_phone,
      notes,
    } = body as {
      schedule_ids?: number[];
      slots?: SlotInput[];
      court_id?: number;
      schedule_date?: string;
      customer_name?: string;
      customer_phone?: string;
      notes?: string;
    };

    // Biodata pemesan wajib diisi (divalidasi di server, bukan cuma di form)
    const cName = String(customer_name ?? "").trim();
    const cPhone = String(customer_phone ?? "").replace(/[\s-]/g, "");
    if (cName.length < 3) {
      return NextResponse.json(
        { success: false, message: "Nama pemesan wajib diisi (minimal 3 huruf)" },
        { status: 400 }
      );
    }
    if (!/^(\+62|62|0)8\d{7,12}$/.test(cPhone)) {
      return NextResponse.json(
        { success: false, message: "Nomor HP tidak valid, contoh: 081234567890" },
        { status: 400 }
      );
    }
    const finalNotes = [`Pemesan: ${cName} (${cPhone})`, String(notes ?? "").trim()]
      .filter(Boolean)
      .join(" — ");

    const ids: number[] = Array.isArray(schedule_ids) ? [...schedule_ids] : [];
    const hasSlotInputs = Array.isArray(slotInputs) && slotInputs.length > 0;

    if (ids.length === 0 && !hasSlotInputs) {
      return NextResponse.json(
        { success: false, message: "user_id dan jadwal (schedule_ids / slots) wajib diisi" },
        { status: 400 }
      );
    }

    await connection.beginTransaction();

    // Kalau belum ada id jadwal di DB, buat dulu baris court_schedules dari slots
    if (ids.length === 0 && hasSlotInputs) {
      for (const s of slotInputs!) {
        const cId = s.court_id ?? court_id;
        const date = s.schedule_date ?? schedule_date;

        if (!cId || !date || !s.start_time || !s.end_time) {
          await connection.rollback();
          return NextResponse.json(
            { success: false, message: "Data slot tidak lengkap (court/tanggal/jam)" },
            { status: 400 }
          );
        }

        // Harga ambil dari tabel courts, bukan dari client
        const [courtRows] = await connection.query<RowDataPacket[]>(
          `SELECT hourly_rate FROM courts WHERE id = ?`,
          [cId]
        );
        if (courtRows.length === 0) {
          await connection.rollback();
          return NextResponse.json(
            { success: false, message: `Lapangan ID ${cId} tidak ditemukan di database` },
            { status: 404 }
          );
        }
        const price = Number(courtRows[0].hourly_rate);

        await connection.query(
          `INSERT IGNORE INTO court_schedules
             (court_id, schedule_date, start_time, end_time, price, slot_status)
           VALUES (?, ?, ?, ?, ?, 'open')`,
          [cId, date, s.start_time, s.end_time, price]
        );

        const [found] = await connection.query<RowDataPacket[]>(
          `SELECT id FROM court_schedules
           WHERE court_id = ? AND schedule_date = ? AND start_time = ? AND end_time = ?`,
          [cId, date, s.start_time, s.end_time]
        );
        ids.push(found[0].id);
      }
    }

    const placeholders = ids.map(() => "?").join(",");
    const [slots] = await connection.query<SlotCheckRow[]>(
      `SELECT id, court_id, price, slot_status 
       FROM court_schedules 
       WHERE id IN (${placeholders}) 
       FOR UPDATE`,
      ids
    );

    if (slots.length !== ids.length) {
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
      [bookingCode, user_id, subtotal, discount, total, finalNotes]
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