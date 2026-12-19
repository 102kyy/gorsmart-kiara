import { NextRequest, NextResponse } from "next/server";
import { ResultSetHeader, RowDataPacket } from "mysql2";
import { db } from "@/lib/db";
import { adminGuard } from "@/lib/admin";

type Ctx = { params: Promise<{ id: string }> };
const fail = (message: string, status: number) => NextResponse.json({ success: false, message }, { status });

export async function POST(req: NextRequest, { params }: Ctx) {
  const denied = await adminGuard();
  if (denied) return denied;
  const id = Number((await params).id);
  try {
    const b = await req.json();
    const team = String(b.team_name ?? "").trim();
    const phone = String(b.contact_phone ?? "").trim();

    // Satu kolom nama: 1 nama = tunggal, dipisah koma = ganda / regu
    const players = [...new Set(String(b.players ?? "").split(/[,;\n]+/).map((n) => n.trim()).filter(Boolean))];
    if (!team || players.length === 0 || !phone) return fail("Nama tim, nama pemain, dan no. HP wajib diisi", 400);
    if (players.length > 12) return fail("Maksimal 12 pemain per tim", 400);
    if (players.some((n) => n.length > 60)) return fail("Satu nama maksimal 60 karakter", 400);
    const joined = players.join(", ");
    if (joined.length > 500) return fail("Daftar nama terlalu panjang", 400);
    if (phone.replace(/\D/g, "").length < 8) return fail("Nomor HP tidak valid", 400);

    const [t] = await db.query<RowDataPacket[]>(`SELECT id FROM tournaments WHERE id = ?`, [id]);
    if (t.length === 0) return fail("Turnamen tidak ditemukan", 404);

    const [res] = await db.query<ResultSetHeader>(
      `INSERT INTO tournament_teams (tournament_id, team_name, player_1_name, player_2_name, contact_phone)
       VALUES (?, ?, ?, ?, ?)`,
      [id, team, joined, null, phone]
    );
    return NextResponse.json({ success: true, data: { id: res.insertId } }, { status: 201 });
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "ER_DUP_ENTRY") return fail("Nama tim sudah terdaftar di turnamen ini", 409);
    if (code === "ER_DATA_TOO_LONG") return fail("Daftar nama terlalu panjang untuk database. Jalankan ALTER TABLE tournament_teams MODIFY player_1_name VARCHAR(500) NOT NULL;", 400);
    console.error("POST /api/admin/tournaments/[id]/teams error:", e);
    return fail("Gagal menambah peserta", 500);
  }
}