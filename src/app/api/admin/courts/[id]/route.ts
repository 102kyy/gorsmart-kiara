import { NextRequest, NextResponse } from "next/server";
import { ResultSetHeader, RowDataPacket } from "mysql2";
import { db } from "@/lib/db";
import { adminGuard, parseCourtInput, removePhotoFile } from "@/lib/admin";

type Ctx = { params: Promise<{ id: string }> };

export async function PUT(req: NextRequest, { params }: Ctx) {
  const denied = await adminGuard();
  if (denied) return denied;
  const id = Number((await params).id);
  try {
    const { data, error } = parseCourtInput(await req.json());
    if (!data) return NextResponse.json({ success: false, message: error }, { status: 400 });

    // Kode lapangan tidak ikut diubah supaya urutannya tetap konsisten
    const [res] = await db.query<ResultSetHeader>(
      `UPDATE courts SET name = ?, floor_type = ?, hourly_rate = ?,
              peak_hourly_rate = ?, status = ?, description = ?
       WHERE id = ?`,
      [data.name, data.floor_type, data.hourly_rate, data.peak_hourly_rate, data.status, data.description, id]
    );
    if (res.affectedRows === 0) {
      return NextResponse.json({ success: false, message: "Lapangan tidak ditemukan" }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (e) {
    console.error("PUT /api/admin/courts/[id] error:", e);
    return NextResponse.json({ success: false, message: "Gagal menyimpan perubahan" }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const denied = await adminGuard();
  if (denied) return denied;
  const id = Number((await params).id);
  try {
    const [used] = await db.query<RowDataPacket[]>(`SELECT COUNT(*) AS n FROM booking_items WHERE court_id = ?`, [id]);
    if (Number(used[0].n) > 0) {
      return NextResponse.json(
        { success: false, message: "Lapangan ini sudah punya riwayat booking. Ubah statusnya jadi Nonaktif saja." },
        { status: 409 }
      );
    }
    const [court] = await db.query<RowDataPacket[]>(`SELECT photo_url FROM courts WHERE id = ?`, [id]);
    const [res] = await db.query<ResultSetHeader>(`DELETE FROM courts WHERE id = ?`, [id]);
    if (res.affectedRows === 0) {
      return NextResponse.json({ success: false, message: "Lapangan tidak ditemukan" }, { status: 404 });
    }
    await removePhotoFile(court[0]?.photo_url);
    return NextResponse.json({ success: true });
  } catch (e) {
    console.error("DELETE /api/admin/courts/[id] error:", e);
    return NextResponse.json({ success: false, message: "Gagal menghapus lapangan" }, { status: 500 });
  }
}