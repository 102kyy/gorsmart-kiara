import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  try {
    await db.query("SELECT 1");
    return NextResponse.json({
      status: "ok",
      message: "Koneksi MySQL GORSMART berhasil",
    });
  } catch (error) {
    console.error("DB health check error:", error);
    return NextResponse.json(
      {
        status: "error",
        message: "Gagal terhubung ke database MySQL",
      },
      { status: 500 }
    );
  }
}