import { Suspense } from "react";
import Link from "next/link";
import { RowDataPacket } from "mysql2";
import { Barlow, Barlow_Condensed } from "next/font/google";
import { db } from "@/lib/db";

const body = Barlow({ subsets: ["latin"], weight: ["400", "500", "600"] });
const head = Barlow_Condensed({ subsets: ["latin"], weight: ["700", "800"], style: "italic" });

const rupiah = (v: number | string): string =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(v) || 0);

const tanggal = (d: Date | string) =>
  new Date(d).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" });

const statusLabel: Record<string, string> = {
  pending: "Menunggu pembayaran",
  confirmed: "Terkonfirmasi",
  completed: "Selesai",
  cancelled: "Dibatalkan",
  expired: "Kedaluwarsa",
};

async function BookingDetail({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const bookingCode = decodeURIComponent(code);

  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT b.id, b.booking_code, b.total_amount, b.booking_status, b.notes
     FROM bookings b WHERE b.booking_code = ?`,
    [bookingCode]
  );

  if (rows.length === 0) {
    return (
      <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-[#0F4A35] p-6 text-white">
        <div className="text-center">
          <p className={`${head.className} text-4xl font-extrabold`}>Booking tidak ditemukan</p>
          <p className="mt-2 text-white/70">Cek lagi kodenya, atau buat booking baru.</p>
          <Link href="/booking" className="mt-5 inline-block rounded-md bg-[#FF4B2B] px-5 py-2.5 font-bold">
            Booking baru
          </Link>
        </div>
      </div>
    );
  }

  const booking = rows[0];
  const [items] = await db.query<RowDataPacket[]>(
    `SELECT bi.id, bi.item_price, c.name AS court_name, cs.schedule_date, cs.start_time, cs.end_time
     FROM booking_items bi
     JOIN court_schedules cs ON cs.id = bi.court_schedule_id
     JOIN courts c ON c.id = bi.court_id
     WHERE bi.booking_id = ?
     ORDER BY cs.schedule_date, cs.start_time`,
    [booking.id]
  );

  return (
    <div className={`${body.className} min-h-[calc(100vh-4rem)] bg-[#0F4A35] px-4 py-10 text-[#12261D]`}>
      <div className="mx-auto max-w-md">
        <p className={`${head.className} text-center text-4xl leading-tight font-extrabold text-white`}>
          Lapangan sudah kamu amankan.
        </p>
        <p className="mt-1 text-center text-white/70">Simpan kode di bawah, tunjukkan saat datang.</p>

        <div className="mt-6 rounded-md bg-white shadow-lg">
          <div className="border-b-2 border-dashed border-[#12261D]/20 p-5 text-center">
            <p className="text-sm text-[#12261D]/60">Kode booking</p>
            <p className={`${head.className} text-4xl font-extrabold break-all`}>{booking.booking_code}</p>
            <p className="mt-1 inline-block rounded-full bg-[#FFE3DC] px-3 py-0.5 text-sm font-semibold text-[#C93414]">
              {statusLabel[booking.booking_status] ?? booking.booking_status}
            </p>
          </div>

          <div className="space-y-3 p-5">
            {items.map((it) => (
              <div key={it.id} className="flex items-center justify-between">
                <div>
                  <p className={`${head.className} text-2xl leading-none font-bold`}>
                    {String(it.start_time).slice(0, 5)}–{String(it.end_time).slice(0, 5)}
                  </p>
                  <p className="text-sm text-[#12261D]/60">
                    {it.court_name} • {tanggal(it.schedule_date)}
                  </p>
                </div>
                <p className="font-semibold">{rupiah(it.item_price)}</p>
              </div>
            ))}
            {booking.notes && <p className="border-t border-[#12261D]/10 pt-3 text-sm text-[#12261D]/70">{booking.notes}</p>}
          </div>

          <div className="flex items-end justify-between rounded-b-md bg-[#EEF1EE] p-5">
            <span className="font-semibold">Total</span>
            <span className={`${head.className} text-4xl leading-none font-extrabold`}>{rupiah(booking.total_amount)}</span>
          </div>
        </div>

        <Link href="/booking" className="mt-5 block rounded-md bg-[#FF4B2B] px-4 py-3 text-center font-bold text-white hover:bg-[#E63B1C]">
          Booking lagi
        </Link>
      </div>
    </div>
  );
}

export default function BookingDetailPage({ params }: { params: Promise<{ code: string }> }) {
  return (
    <Suspense
      fallback={<div className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-[#0F4A35] text-white/80">Memuat booking...</div>}
    >
      <BookingDetail params={params} />
    </Suspense>
  );
}