"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Barlow, Barlow_Condensed } from "next/font/google";

const body = Barlow({ subsets: ["latin"], weight: ["400", "500", "600"] });
const head = Barlow_Condensed({ subsets: ["latin"], weight: ["700", "800"], style: "italic" });

type Mode = "login" | "register";

export default function LoginPage(): React.JSX.Element {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [form, setForm] = useState({ full_name: "", email: "", phone: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("mode") === "register") setMode("register");
  }, []);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((p) => ({ ...p, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || "Belum berhasil, coba lagi.");
        return;
      }
      const next = new URLSearchParams(window.location.search).get("next");
      const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : null;
      // TODO: operator/kasir -> "/kasir" kalau halamannya sudah ada
      const home = json.data?.role === "admin" ? "/admin" : "/booking";
      router.push(safeNext ?? home);
      router.refresh();
    } catch {
      setError("Koneksi bermasalah, coba lagi.");
    } finally {
      setLoading(false);
    }
  };

  const input =
    "w-full rounded-md bg-[#EEF1EE] px-3 py-2.5 focus:ring-2 focus:ring-[#0F4A35] focus:outline-none";

  return (
    <div className={`${body.className} flex min-h-screen items-center justify-center bg-[#0F4A35] px-4 py-10 text-[#12261D]`}>
      <div className="w-full max-w-sm">
        <p className={`${head.className} text-center text-5xl leading-none font-extrabold text-white`}>GORSMART</p>
        <p className="mt-1 mb-6 text-center text-white/70">Masuk dulu, baru amankan lapanganmu.</p>

        <form onSubmit={submit} className="rounded-md bg-white p-5 shadow-lg">
          <div className="mb-4 grid grid-cols-2 gap-1 rounded-md bg-[#EEF1EE] p-1 text-sm font-semibold">
            {(["login", "register"] as Mode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => { setMode(m); setError(""); }}
                className={`rounded-md py-2 transition ${mode === m ? "bg-[#0F4A35] text-white" : "text-[#12261D]/70"}`}
              >
                {m === "login" ? "Masuk" : "Daftar"}
              </button>
            ))}
          </div>

          <div className="space-y-3 text-sm">
            {mode === "register" && (
              <>
                <input required placeholder="Nama lengkap" value={form.full_name} onChange={set("full_name")} className={input} />
                <input required placeholder="No. HP" value={form.phone} onChange={set("phone")} className={input} />
              </>
            )}
            <input required type="email" placeholder="Email" value={form.email} onChange={set("email")} className={input} />
            <input required type="password" placeholder="Password (min. 6 karakter)" value={form.password} onChange={set("password")} className={input} />
          </div>

          {error && <p className="mt-3 border-l-4 border-[#FF4B2B] pl-3 text-sm">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="mt-4 w-full rounded-md bg-[#FF4B2B] px-4 py-3 font-bold text-white transition hover:bg-[#E63B1C] disabled:opacity-60"
          >
            {loading ? "Memproses..." : mode === "login" ? "Masuk" : "Buat akun"}
          </button>
        </form>
      </div>
    </div>
  );
}