"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Lock } from "lucide-react";
import { BTN_PRIMARY, INPUT, useToast, Toast } from "@/components/ui";

export default function LoginClient() {
  const router = useRouter();
  const { toast, showToast, dismissToast } = useToast();
  const [password, setPassword] = useState("");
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
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300">
            <Lock className="h-4 w-4" />
          </span>
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-zinc-100">AutoPost Hub</p>
            <p className="text-xs text-slate-500 dark:text-zinc-400">Masuk untuk mengelola jadwal</p>
          </div>
        </div>

        <label htmlFor="login-password" className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
          Password admin
        </label>
        <input
          id="login-password"
          type="password"
          autoFocus
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className={INPUT}
          placeholder="••••••••"
        />

        <button type="submit" disabled={submitting} className={`${BTN_PRIMARY} mt-4 w-full`}>
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
          {submitting ? "Memeriksa…" : "Masuk"}
        </button>

        <Toast toast={toast} onClose={dismissToast} />
      </form>
    </main>
  );
}
