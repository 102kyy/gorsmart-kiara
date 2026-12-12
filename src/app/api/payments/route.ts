import { NextRequest, NextResponse } from "next/server";
import { ResultSetHeader, RowDataPacket } from "mysql2";
import { db } from "@/lib/db";

interface PaymentBody {
  booking_id?: number;
  amount?: number;
  payment_method?: string;
  reference_code?: string;
}

interface BookingRow extends RowDataPacket {
  id: number;
  booking_code: string;
  total_amount: string | number;
  booking_status: string;
}

export async function POST(req: NextRequest) {
  let connection;

  try {
    const body = (await req.json()) as PaymentBody;
    const bookingId = Number(body.booking_id);
    const paymentMethod = (body.payment_method || "transfer").trim();
    const referenceCode =
      body.reference_code?.trim() || `PAY-${Date.now()}`;

    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      return NextResponse.json(
        { success: false, message: "booking_id tidak valid" },
        { status: 400 }
      );
    }

    connection = await db.getConnection();
    await connection.beginTransaction();

    const [bookings] = await connection.query<BookingRow[]>(
      `SELECT id, booking_code, total_amount, booking_status
       FROM bookings
       WHERE id = ? FOR UPDATE`,
      [bookingId]
    );

    if (bookings.length === 0) {
      await connection.rollback();
      return NextResponse.json(
        { success: false, message: "Data booking tidak ditemukan" },
        { status: 404 }
      );
    }

    const booking = bookings[0];

    if (booking.booking_status === "cancelled") {
      await connection.rollback();
      return NextResponse.json(
        { success: false, message: "Booking sudah dibatalkan, tidak bisa dibayar" },
        { status: 400 }
      );
    }

    if (booking.booking_status === "confirmed") {
      await connection.rollback();
      return NextResponse.json(
        { success: false, message: "Booking ini sudah terkonfirmasi lunas" },
        { status: 409 }
      );
    }

    const totalAmount = Number(booking.total_amount);
    const paidAmount =
      body.amount !== undefined && body.amount !== null
        ? Number(body.amount)
        : totalAmount;

    if (Number.isNaN(paidAmount) || paidAmount < totalAmount) {
      await connection.rollback();
      return NextResponse.json(
        {
          success: false,
          message: `Nominal pembayaran kurang. Total tagihan: ${totalAmount}`,
        },
        { status: 400 }
      );
    }

    const [paymentResult] = await connection.query<ResultSetHeader>(
      `INSERT INTO payments (
        booking_id,
        payment_code,
        payment_method,
        amount,
        payment_status,
        paid_at
      ) VALUES (?, ?, ?, ?, 'paid', NOW())`,
      [bookingId, referenceCode, paymentMethod, paidAmount]
    );

    await connection.query(
      `UPDATE bookings
       SET booking_status = 'confirmed'
       WHERE id = ?`,
      [bookingId]
    );

    await connection.commit();

    return NextResponse.json(
      {
        success: true,
        message: "Pembayaran berhasil dan booking terkonfirmasi",
        data: {
          payment_id: paymentResult.insertId,
          payment_code: referenceCode,
          booking_id: booking.id,
          booking_code: booking.booking_code,
          amount_paid: paidAmount,
          booking_status: "confirmed",
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (connection) {
      await connection.rollback();
    }
    console.error("POST /api/payments error:", error);
    return NextResponse.json(
      { success: false, message: "Terjadi kesalahan saat memproses pembayaran" },
      { status: 500 }
    );
  } finally {
    if (connection) {
      connection.release();
    }
  }
}