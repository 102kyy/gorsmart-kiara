import { NextRequest, NextResponse } from "next/server";
import { ResultSetHeader, RowDataPacket } from "mysql2";
import { db } from "@/lib/db";
import { adminGuard } from "@/lib/admin";
import { parseTournamentInput } from "@/lib/tournament";

type Ctx = { params: Promise<{ id: string }> };
const fail = (message: string, status: number) => NextResponse.json({ success: false, message }, { status });

export async function GET(_req: NextRequest, { params }: Ctx) {
  const denied = await adminGuard();
  if (denied) return denied;
  const id = Number((await params).id);
  try {
    const [t] = await db.query<RowDataPacket[]>(
      `SELECT id, tournament_code, title, category, registration_fee, prize_pool, max_teams,
              DATE_FORMAT(start_date, '%Y-%m-%d') AS start_date,
              DATE_FORMAT(end_date, '%Y-%m-%d') AS end_date,
              DATE_FORMAT(registration_deadline, '%Y-%m-%dT%H:%i') AS registration_deadline, status
       FROM tournaments WHERE id = ?`,
      [id]
    );
    if (t.length === 0) return fail("Turnamen tidak ditemukan", 404);
    const [teams] = await db.query<RowDataPacket[]>(
      `SELECT id, team_name, player_1_name, player_2_name, contact_phone, payment_status, registration_status
       FROM tournament_teams WHERE tournament_id = ? ORDER BY id ASC`,
      [id]
    );
    return NextResponse.json({ success: true, data: { tournament: t[0], teams } });
  } catch (e) {
    console.error("GET /api/admin/tournaments/[id] error:", e);
    return fail("Gagal mengambil data turnamen", 500);
  }
}

export async function PUT(req: NextRequest, { params }: Ctx) {
  const denied = await adminGuard();
  if (denied) return denied;
  const id = Number((await params).id);
  try {
    const { data, error } = parseTournamentInput(await req.json());
    if (!data) return fail(error!, 400);
    const [res] = await db.query<ResultSetHeader>(
      `UPDATE tournaments SET title = ?, category = ?, registration_fee = ?, prize_pool = ?, max_teams = ?,
              start_date = ?, end_date = ?, registration_deadline = ?, status = ?
       WHERE id = ?`,
      [data.title, data.category, data.registration_fee, data.prize_pool, data.max_teams,
       data.start_date, data.end_date, data.registration_deadline, data.status, id]
    );
    if (res.affectedRows === 0) return fail("Turnamen tidak ditemukan", 404);
    return NextResponse.json({ success: true });
  } catch (e) {
    console.error("PUT /api/admin/tournaments/[id] error:", e);
    return fail("Gagal menyimpan perubahan", 500);
  }
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const denied = await adminGuard();
  if (denied) return denied;
  const id = Number((await params).id);
  try {
    const [t] = await db.query<RowDataPacket[]>(`SELECT status FROM tournaments WHERE id = ?`, [id]);
    if (t.length === 0) return fail("Turnamen tidak ditemukan", 404);
    if (!["draft", "cancelled"].includes(t[0].status)) {
      return fail("Hanya turnamen berstatus Draft atau Dibatalkan yang bisa dihapus. Ubah statusnya dulu.", 409);
    }
    await db.query(`DELETE FROM tournaments WHERE id = ?`, [id]); // peserta & match ikut terhapus
    return NextResponse.json({ success: true });
  } catch (e) {
    console.error("DELETE /api/admin/tournaments/[id] error:", e);
    return fail("Gagal menghapus turnamen", 500);
  }
}