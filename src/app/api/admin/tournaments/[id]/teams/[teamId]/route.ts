import { NextRequest, NextResponse } from "next/server";
import { RowDataPacket } from "mysql2";
import { db } from "@/lib/db";
import { adminGuard } from "@/lib/admin";

type Ctx = { params: Promise<{ id: string; teamId: string }> };
const REG = ["pending", "approved", "rejected", "withdrawn"];
const PAY = ["unpaid", "paid", "verified", "refunded"];
const fail = (message: string, status: number) => NextResponse.json({ success: false, message }, { status });

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const denied = await adminGuard();
  if (denied) return denied;
  const p = await params;
  const tournamentId = Number(p.id);
  const teamId = Number(p.teamId);
  try {
    const b = await req.json();
    const sets: string[] = [];
    const vals: (string | number)[] = [];

    if (b.registration_status !== undefined) {
      if (!REG.includes(b.registration_status)) return fail("Status pendaftaran tidak valid", 400);
      if (b.registration_status === "approved") {
        const [c] = await db.query<RowDataPacket[]>(
          `SELECT (SELECT COUNT(*) FROM tournament_teams WHERE tournament_id = ? AND registration_status = 'approved' AND id <> ?) AS n,
                  (SELECT max_teams FROM tournaments WHERE id = ?) AS max_teams`,
          [tournamentId, teamId, tournamentId]
        );
        if (Number(c[0].n) >= Number(c[0].max_teams)) return fail("Kuota tim sudah penuh", 409);
      }
      sets.push("registration_status = ?");
      vals.push(b.registration_status);
    }
    if (b.payment_status !== undefined) {
      if (!PAY.includes(b.payment_status)) return fail("Status pembayaran tidak valid", 400);
      sets.push("payment_status = ?");
      vals.push(b.payment_status);
    }
    if (sets.length === 0) return fail("Tidak ada yang diubah", 400);

    const [res] = await db.query<import("mysql2").ResultSetHeader>(
      `UPDATE tournament_teams SET ${sets.join(", ")} WHERE id = ? AND tournament_id = ?`,
      [...vals, teamId, tournamentId]
    );
    if (res.affectedRows === 0) return fail("Peserta tidak ditemukan", 404);
    return NextResponse.json({ success: true });
  } catch (e) {
    console.error("PATCH team error:", e);
    return fail("Gagal memperbarui peserta", 500);
  }
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const denied = await adminGuard();
  if (denied) return denied;
  const p = await params;
  try {
    await db.query(`DELETE FROM tournament_teams WHERE id = ? AND tournament_id = ?`, [Number(p.teamId), Number(p.id)]);
    return NextResponse.json({ success: true });
  } catch (e) {
    console.error("DELETE team error:", e);
    return fail("Gagal menghapus peserta", 500);
  }
}