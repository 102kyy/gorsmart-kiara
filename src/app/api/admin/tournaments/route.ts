import { NextRequest, NextResponse } from "next/server";
import { ResultSetHeader, RowDataPacket } from "mysql2";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { adminGuard } from "@/lib/admin";
import { nextTournamentCode, parseTournamentInput } from "@/lib/tournament";

export async function GET() {
  const denied = await adminGuard();
  if (denied) return denied;
  try {
    const [rows] = await db.query<RowDataPacket[]>(
      `SELECT t.id, t.tournament_code, t.title, t.category, t.registration_fee, t.prize_pool, t.max_teams,
              DATE_FORMAT(t.start_date, '%Y-%m-%d') AS start_date,
              DATE_FORMAT(t.end_date, '%Y-%m-%d') AS end_date,
              DATE_FORMAT(t.registration_deadline, '%Y-%m-%dT%H:%i') AS registration_deadline,
              t.status,
              (SELECT COUNT(*) FROM tournament_teams x WHERE x.tournament_id = t.id AND x.registration_status = 'approved') AS team_approved,
              (SELECT COUNT(*) FROM tournament_teams x WHERE x.tournament_id = t.id AND x.registration_status = 'pending') AS team_pending
       FROM tournaments t ORDER BY t.start_date DESC, t.id DESC`
    );
    return NextResponse.json({ success: true, data: rows });
  } catch (e) {
    console.error("GET /api/admin/tournaments error:", e);
    return NextResponse.json({ success: false, message: "Gagal mengambil data turnamen" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const denied = await adminGuard();
  if (denied) return denied;
  try {
    const { data, error } = parseTournamentInput(await req.json());
    if (!data) return NextResponse.json({ success: false, message: error }, { status: 400 });
    const session = await getSession();
    const year = Number(data.start_date.slice(0, 4));

    for (let attempt = 0; attempt < 3; attempt++) {
      const [codes] = await db.query<RowDataPacket[]>(`SELECT tournament_code FROM tournaments WHERE tournament_code LIKE ?`, [`TRN-${year}-%`]);
      const code = nextTournamentCode(codes.map((r) => String(r.tournament_code)), year);
      try {
        const [res] = await db.query<ResultSetHeader>(
          `INSERT INTO tournaments (tournament_code, title, category, registration_fee, prize_pool, max_teams,
                                    start_date, end_date, registration_deadline, status, created_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [code, data.title, data.category, data.registration_fee, data.prize_pool, data.max_teams,
           data.start_date, data.end_date, data.registration_deadline, data.status, session?.id ?? null]
        );
        return NextResponse.json({ success: true, data: { id: res.insertId, tournament_code: code } }, { status: 201 });
      } catch (e) {
        if ((e as { code?: string }).code !== "ER_DUP_ENTRY") throw e;
      }
    }
    return NextResponse.json({ success: false, message: "Gagal membuat kode turnamen, coba lagi" }, { status: 409 });
  } catch (e) {
    console.error("POST /api/admin/tournaments error:", e);
    return NextResponse.json({ success: false, message: "Gagal membuat turnamen" }, { status: 500 });
  }
}