// simpan di: src/app/api/auth/[action]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { ResultSetHeader, RowDataPacket } from "mysql2";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { COOKIE, Role, createToken, getSession } from "@/lib/auth";

interface UserRow extends RowDataPacket {
  id: number;
  full_name: string;
  password_hash: string;
  role: Role;
  is_active: number;
}

const fail = (message: string, status: number) =>
  NextResponse.json({ success: false, message }, { status });

async function startSession(id: number, name: string, role: Role) {
  const token = await createToken({ id, name, role });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  if (action !== "me") return fail("Tidak ditemukan", 404);
  const session = await getSession();
  if (!session) return fail("Belum login", 401);
  return NextResponse.json({ success: true, data: session });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;

  if (action === "logout") {
    (await cookies()).delete(COOKIE);
    return NextResponse.json({ success: true });
  }

  try {
    const body = await req.json();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (action === "login") {
      const [rows] = await db.query<UserRow[]>(
        `SELECT id, full_name, password_hash, role, is_active FROM users WHERE email = ?`,
        [email]
      );
      const user = rows[0];
      const ok = user && user.is_active === 1 && (await bcrypt.compare(password, user.password_hash));
      if (!ok) return fail("Email atau password salah", 401);

      await startSession(user.id, user.full_name, user.role);
      return NextResponse.json({ success: true, data: { role: user.role } });
    }

    if (action === "register") {
      const fullName = String(body.full_name || "").trim();
      const phone = String(body.phone || "").trim();
      if (!fullName || !email || !phone || password.length < 6) {
        return fail("Lengkapi data, password minimal 6 karakter", 400);
      }
      const hash = await bcrypt.hash(password, 10);
      try {
        const [res] = await db.query<ResultSetHeader>(
          `INSERT INTO users (full_name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, 'customer')`,
          [fullName, email, phone, hash]
        );
        await startSession(res.insertId, fullName, "customer");
        return NextResponse.json({ success: true, data: { role: "customer" } }, { status: 201 });
      } catch (e) {
        if ((e as { code?: string }).code === "ER_DUP_ENTRY") {
          return fail("Email atau nomor HP sudah terdaftar", 409);
        }
        throw e;
      }
    }

    return fail("Tidak ditemukan", 404);
  } catch (error) {
    console.error(`POST /api/auth/${action} error:`, error);
    return fail("Terjadi kesalahan pada server", 500);
  }
}