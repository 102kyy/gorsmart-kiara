"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Barlow_Condensed } from "next/font/google";

const head = Barlow_Condensed({ subsets: ["latin"], weight: ["800"], style: "italic" });

type Role = "admin" | "operator" | "member" | "customer";
interface User {
  id: number;
  name: string;
  role: Role;
}

const ROLE_LABEL: Record<Role, string> = {
  admin: "Admin",
  operator: "Kasir",
  member: "Member",
  customer: "Customer",
};

const LINKS: { href: string; label: string; roles?: Role[] }[] = [
  { href: "/booking", label: "Booking" },
  // Aktifkan baris di bawah kalau halamannya sudah dibuat:
  // { href: "/riwayat", label: "Riwayat" },
  // { href: "/kasir", label: "Kasir", roles: ["operator", "admin"] },
  { href: "/admin", label: "Admin", roles: ["admin"] },
];

export default function Navbar(): React.JSX.Element | null {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!alive) return;
        setUser(j?.data ?? null);
        setReady(true);
      })
      .catch(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, [pathname]);

  if (pathname === "/login") return null;

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    router.push("/login");
    router.refresh();
  };

  const links = LINKS.filter((l) => !l.roles || (user && l.roles.includes(user.role)));

  return (
    <nav className="sticky top-0 z-40 h-16 bg-[#0F4A35] text-white shadow-md">
      <div className="mx-auto flex h-full max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/booking" className={`${head.className} text-3xl leading-none`}>
            GORSMART
          </Link>
          <div className="flex items-center gap-4 text-sm font-semibold">
            {links.map((l) => {
              const active = pathname === l.href || pathname.startsWith(l.href + "/");
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  className={`border-b-2 py-1 transition ${
                    active ? "border-[#FF4B2B] text-white" : "border-transparent text-white/70 hover:text-white"
                  }`}
                >
                  {l.label}
                </Link>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-3 text-sm">
          {!ready ? (
            <span className="h-8 w-24 animate-pulse rounded-md bg-white/10" />
          ) : user ? (
            <>
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FF4B2B] font-bold">
                  {user.name.charAt(0).toUpperCase()}
                </span>
                <div className="hidden leading-tight sm:block">
                  <p className="max-w-32 truncate font-semibold">{user.name}</p>
                  <p className="text-xs text-white/60">{ROLE_LABEL[user.role]}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={logout}
                className="rounded-md border border-white/40 px-3 py-1.5 font-semibold transition hover:bg-white/10"
              >
                Keluar
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className="px-2 font-semibold text-white/80 hover:text-white">
                Masuk
              </Link>
              <Link
                href="/login?mode=register"
                className="rounded-md bg-[#FF4B2B] px-3 py-1.5 font-bold transition hover:bg-[#E63B1C]"
              >
                Daftar
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}