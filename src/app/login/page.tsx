"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2, Lock } from "lucide-react";
import { BTN_PRIMARY, INPUT, useToast, Toast } from "@/components/ui";

export default function LoginClient() {
  const router = useRouter();
  const { toast, showToast, dismissToast } = useToast();
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? "Gagal login");
      router.replace("/");
      router.refresh();
    } catch (error) {
      showToast("error", error instanceof Error ? error.message : "Gagal login.");
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-rose-50 p-4 dark:from-zinc-950 dark:via-zinc-950 dark:to-zinc-900">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-950"
      >
        <div className="mb-5 flex items-center gap-2">
          <Image
            src="/logo.png"
            alt="AutoPost Hub"
            width={36}
            height={36}
            priority
            unoptimized
            className="h-9 w-9 shrink-0 rounded-xl object-contain"
          />
          <div>
            <Image
              src="/brand/wordmark.png"
              alt="AutoPost Hub"
              width={145}
              height={16}
              unoptimized
              className="h-4 w-auto"
            />
            <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">Masuk untuk mengelola jadwal</p>
          </div>
        </div>

        <label htmlFor="login-password" className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
          Password admin
        </label>
        <div className="relative">
          <input
            id="login-password"
            type={showPassword ? "text" : "password"}
            autoFocus
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className={`${INPUT} pr-11`}
            placeholder="••••••••"
          />
          <button
            type="button"
            onClick={() => setShowPassword((value) => !value)}
            aria-label={showPassword ? "Sembunyikan password" : "Lihat password"}
            aria-pressed={showPassword}
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-xl text-slate-400 transition hover:text-slate-600 dark:text-zinc-500 dark:hover:text-zinc-300"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>

        <button type="submit" disabled={submitting} className={`${BTN_PRIMARY} mt-4 w-full`}>
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
          {submitting ? "Memeriksa…" : "Masuk"}
        </button>

        <Toast toast={toast} onClose={dismissToast} />

        <p className="mt-4 flex justify-center gap-3 text-[11px] text-slate-400 dark:text-zinc-500">
          <Link href="/privacy" className="hover:text-indigo-600 dark:hover:text-indigo-400">
            Kebijakan Privasi
          </Link>
          <span aria-hidden>·</span>
          <Link href="/terms" className="hover:text-indigo-600 dark:hover:text-indigo-400">
            Syarat Layanan
          </Link>
          <span aria-hidden>·</span>
          <Link href="/data-deletion" className="hover:text-indigo-600 dark:hover:text-indigo-400">
            Penghapusan Data
          </Link>
        </p>
      </form>
    </main>
  );
}
