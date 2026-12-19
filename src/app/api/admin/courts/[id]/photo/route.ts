import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { RowDataPacket } from "mysql2";
import { db } from "@/lib/db";
import {
  MAX_PHOTO_BYTES,
  UPLOAD_DIR,
  UPLOAD_URL,
  adminGuard,
  detectImageExt,
  removePhotoFile,
} from "@/lib/admin";

type Ctx = { params: Promise<{ id: string }> };

const fail = (message: string, status: number) => NextResponse.json({ success: false, message }, { status });

export async function POST(req: NextRequest, { params }: Ctx) {
  const denied = await adminGuard();
  if (denied) return denied;
  const id = Number((await params).id);

  try {
    const form = await req.formData();
    const file = form.get("photo");
    if (!(file instanceof File)) return fail("Pilih file foto dulu", 400);
    if (file.size > MAX_PHOTO_BYTES) return fail("Ukuran foto maksimal 2 MB", 400);

    const buf = Buffer.from(await file.arrayBuffer());
    const ext = detectImageExt(buf);
    if (!ext) return fail("Format foto harus JPG, PNG, atau WEBP", 400);

    const [rows] = await db.query<RowDataPacket[]>(`SELECT photo_url FROM courts WHERE id = ?`, [id]);
    if (rows.length === 0) return fail("Lapangan tidak ditemukan", 404);

    await fs.mkdir(UPLOAD_DIR, { recursive: true });
    const filename = `court-${id}-${Date.now()}.${ext}`; // nama dibuat server, bukan dari user
    await fs.writeFile(path.join(UPLOAD_DIR, filename), buf);

    const url = `${UPLOAD_URL}/${filename}`;
    await db.query(`UPDATE courts SET photo_url = ? WHERE id = ?`, [url, id]);
    await removePhotoFile(rows[0].photo_url);

    return NextResponse.json({ success: true, data: { photo_url: url } });
  } catch (e) {
    console.error("POST /api/admin/courts/[id]/photo error:", e);
    return fail("Gagal mengunggah foto", 500);
  }
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const denied = await adminGuard();
  if (denied) return denied;
  const id = Number((await params).id);

  try {
    const [rows] = await db.query<RowDataPacket[]>(`SELECT photo_url FROM courts WHERE id = ?`, [id]);
    if (rows.length === 0) return fail("Lapangan tidak ditemukan", 404);
    await db.query(`UPDATE courts SET photo_url = NULL WHERE id = ?`, [id]);
    await removePhotoFile(rows[0].photo_url);
    return NextResponse.json({ success: true });
  } catch (e) {
    console.error("DELETE /api/admin/courts/[id]/photo error:", e);
    return fail("Gagal menghapus foto", 500);
  }
}