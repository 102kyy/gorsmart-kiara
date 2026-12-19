// simpan di: src/proxy.ts  (Next.js 16 memakai proxy.ts, pengganti middleware.ts)
import { NextRequest, NextResponse } from "next/server";
import { COOKIE, verifyToken } from "@/lib/auth";

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const session = await verifyToken(req.cookies.get(COOKIE)?.value);

  if (!session) {
    const url = new URL("/login", req.url);
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  const forbidden =
    (pathname.startsWith("/admin") && session.role !== "admin") ||
    (pathname.startsWith("/kasir") && !["admin", "operator"].includes(session.role));

  if (forbidden) return NextResponse.redirect(new URL("/booking", req.url));
  return NextResponse.next();
}

export const config = {
  matcher: ["/booking/:path*", "/kasir/:path*", "/admin/:path*"],
};