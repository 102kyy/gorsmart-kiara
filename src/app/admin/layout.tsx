"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Barlow } from "next/font/google";

const body = Barlow({ subsets: ["latin"], weight: ["400", "500", "600"] });

// ready: true kalau halamannya sudah dibuat
const MENU = [
  { href: "/admin", label: "Dashboard", ready: true },
  { href: "/admin/lapangan", label: "Kelola lapangan", ready: true },
  { href: "/admin/slot", label: "Kelola slot", ready: true },
  { href: "/admin/turnamen", label: "Turnamen", ready: true },
  { href: "/admin/membership", label: "Membership", ready: false },
  { href: "/admin/biaya", label: "Catat biaya", ready: false },
  { href: "/admin/laporan", label: "Laporan keuangan", ready: false },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className={`${body.className} flex min-h-[calc(100vh-4rem)] flex-col bg-[#EEF1EE] text-[#12261D] md:flex-row`}>
      <aside className="shrink-0 border-b border-[#12261D]/10 bg-white md:w-56 md:border-r md:border-b-0">
        <p className="hidden px-5 pt-5 pb-2 text-xs font-semibold text-[#12261D]/50 md:block">Panel admin</p>
        <nav className="flex gap-1 overflow-x-auto p-2 md:flex-col md:p-3">
          {MENU.map((m) => {
            const active = pathname === m.href || (m.href !== "/admin" && pathname.startsWith(m.href + "/"));
            const base = "flex items-center justify-between gap-2 rounded-md px-3 py-2 text-sm font-semibold whitespace-nowrap";
            if (!m.ready) {
              return (
                <span key={m.href} className={`${base} cursor-not-allowed text-[#12261D]/35`}>
                  {m.label}
                  <span className="rounded-full bg-[#EEF1EE] px-2 py-0.5 text-[10px] font-semibold text-[#12261D]/50">Segera</span>
                </span>
              );
            }
            return (
              <Link
                key={m.href}
                href={m.href}
                className={`${base} ${active ? "bg-[#0F4A35] text-white" : "text-[#12261D] hover:bg-[#EEF1EE]"}`}
              >
                {m.label}
              </Link>
            );
          })}
        </nav>
      </aside>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}