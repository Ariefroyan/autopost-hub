"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  ExternalLink,
  Loader2,
  PlugZap,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type { SocialAccountDTO, WorkspaceDTO } from "@/lib/types";
import {
  BTN_PRIMARY,
  BTN_SECONDARY,
  CARD,
  PlatformIcon,
  Toast,
  useToast,
} from "@/components/ui";
import { PLATFORM_KEYS, PLATFORMS, type PlatformKey } from "@/lib/platforms";
import { expiryState, formatExpiry } from "@/lib/format";
import { useEffect, useState } from "react";

type CardStatus = "CONNECTED" | "EXPIRING" | "DISCONNECTED";

const STATUS_COPY: Record<CardStatus, { label: string; className: string }> = {
  CONNECTED: {
    label: "Connected",
    className:
      "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30",
  },
  EXPIRING: {
    label: "Expiring Soon",
    className:
      "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30",
  },
  DISCONNECTED: {
    label: "Disconnected",
    className:
      "bg-slate-100 text-slate-500 ring-slate-200 dark:bg-zinc-800 dark:text-zinc-400 dark:ring-zinc-700",
  },
};

const SCOPES: Record<PlatformKey, string> = {
  INSTAGRAM: "instagram_business_basic · instagram_business_content_publish",
  FACEBOOK: "pages_show_list · pages_manage_posts · pages_manage_videos",
  TIKTOK: "user.info.basic · video.publish · video.upload",
  YOUTUBE: "youtube.upload · youtube.readonly",
};

const TILE: Record<PlatformKey, string> = {
  INSTAGRAM: "bg-gradient-to-br from-fuchsia-500 via-rose-500 to-amber-400",
  FACEBOOK: "bg-[#1877F2]",
  TIKTOK: "bg-zinc-950 dark:bg-zinc-800 ring-1 ring-zinc-700",
  YOUTUBE: "bg-[#FF0000]",
};

function getStatus(account?: SocialAccountDTO): CardStatus {
  if (!account) return "DISCONNECTED";
  const state = expiryState(account.expiresAt);
  if (state === "EXPIRED") return "DISCONNECTED";
  if (state === "SOON") return "EXPIRING";
  return "CONNECTED";
}

export function ConnectionsClient({
  workspace,
  workspaces,
  accounts,
  result,
}: {
  workspace: WorkspaceDTO;
  workspaces: WorkspaceDTO[];
  accounts: SocialAccountDTO[];
  result?: { connected?: string; platform?: string; error?: string };
}) {
  const router = useRouter();
  const { toast, showToast, dismissToast } = useToast();
  const [testing, setTesting] = useState<PlatformKey | null>(null);

  useEffect(() => {
    if (result?.connected) {
      const label = result.connected.toUpperCase() as PlatformKey;
      showToast("success", `${PLATFORMS[label]?.label ?? result.connected} berhasil terhubung. Token disimpan terenkripsi.`);
    } else if (result?.error) {
      showToast("error", result.error);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- cukup dijalankan saat hasil callback berubah
  }, [result?.connected, result?.error]);

  const connectedCount = PLATFORM_KEYS.filter((platform) =>
    accounts.some((account) => account.platform === platform),
  ).length;

  function checkConnection(platform: PlatformKey) {
    const account = accounts.find((item) => item.platform === platform);
    if (!account) {
      showToast("error", `${PLATFORMS[platform].label} belum terhubung.`);
      return;
    }
    const state = expiryState(account.expiresAt);
    if (state === "EXPIRED") {
      showToast("error", `Token ${PLATFORMS[platform].label} kedaluwarsa. Reconnect OAuth diperlukan.`);
      return;
    }
    setTesting(platform);
    setTimeout(() => setTesting(null), 600);
    showToast(
      "info",
      `Token ${PLATFORMS[platform].label} tersimpan (${formatExpiry(account.expiresAt)}). Validasi penuh terjadi saat worker mengunggah.`,
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <Link
            href="/workspaces"
            className="mb-2 inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 transition hover:text-indigo-600 dark:text-zinc-500 dark:hover:text-indigo-300"
          >
            <ArrowLeft className="h-3 w-3" /> Workspaces & API Token
          </Link>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
            Koneksi Sosmed OAuth
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
            Hubungkan akun Instagram, Facebook, TikTok, dan YouTube untuk workspace ini.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 self-start rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 sm:self-auto dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
          <Building2 className="h-3.5 w-3.5 text-indigo-500" />
          {workspace.name}
        </span>
      </div>

      <div className={`${CARD} p-4 sm:p-5`}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-col gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white shadow-sm shadow-indigo-500/25">
                <Building2 className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-zinc-100">{workspace.name}</p>
                <p className="text-[11px] text-slate-400 dark:text-zinc-500">
                  {workspace.description ?? "Tanpa deskripsi"}
                </p>
              </div>
            </div>
            <div className="h-px w-full bg-slate-100 sm:h-8 sm:w-px dark:bg-zinc-800" />
            <div className="flex-1">
              <label htmlFor="workspace-selector" className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400 dark:text-zinc-500">
                Pilih kantor
              </label>
              <select
                id="workspace-selector"
                value={workspace.id}
                onChange={(event) => router.push(`/workspaces/${event.target.value}/connections`)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              >
                {workspaces.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {connectedCount}
                <span className="text-sm font-semibold text-slate-400 dark:text-zinc-500">/4</span>
              </p>
              <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                terhubung
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold ring-1 ${
                workspace.isActive
                  ? "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30"
                  : "bg-slate-100 text-slate-500 ring-slate-200 dark:bg-zinc-800 dark:text-zinc-400 dark:ring-zinc-700"
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${workspace.isActive ? "bg-emerald-500" : "bg-slate-400"}`} />
              {workspace.isActive ? "Workspace aktif" : "Workspace nonaktif"}
            </span>
          </div>
        </div>
      </div>

      {accounts.length === 0 ? (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="text-sm font-semibold">Belum ada akun yang terhubung</p>
            <p className="mt-0.5 text-xs leading-relaxed op-90">
              Isi kredensial aplikasi di <code className="font-mono">.env</code> lalu tekan Connect OAuth.
              Access token dan refresh token disimpan terenkripsi AES-256-GCM.
            </p>
          </div>
        </div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        {PLATFORM_KEYS.map((platform) => {
          const account = accounts.find((item) => item.platform === platform);
          const status = getStatus(account);
          const meta = STATUS_COPY[status];
          const busy = testing === platform;

          return (
            <div key={platform} className={`${CARD} flex flex-col p-5`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className={`flex h-11 w-11 items-center justify-center rounded-xl text-white shadow-sm ${TILE[platform]}`}>
                    <PlatformIcon platform={platform} className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                      {platform === "YOUTUBE" ? "YouTube Shorts" : PLATFORMS[platform].label}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-slate-400 dark:text-zinc-500">
                      {platform === "INSTAGRAM"
                        ? "Reels & feed foto"
                        : platform === "FACEBOOK"
                          ? "Page Reels & feed"
                          : platform === "TIKTOK"
                            ? "Video & photo post"
                            : "Upload Shorts via Data API v3"}
                    </p>
                  </div>
                </div>
                <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold ring-1 ${meta.className}`}>
                  {status === "CONNECTED" ? (
                    <CheckCircle2 className="h-3 w-3" />
                  ) : status === "EXPIRING" ? (
                    <ShieldAlert className="h-3 w-3" />
                  ) : (
                    <PlugZap className="h-3 w-3" />
                  )}
                  {meta.label}
                </span>
              </div>

              <dl className="mt-4 space-y-2 rounded-xl border border-slate-100 p-3 text-[11px] dark:border-zinc-800">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-400 dark:text-zinc-500">Akun</dt>
                  <dd className="truncate font-semibold text-slate-700 dark:text-zinc-200">
                    {account?.accountName ?? "Belum terhubung"}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-400 dark:text-zinc-500">Platform ID</dt>
                  <dd className="truncate font-mono text-[10px] text-slate-500 dark:text-zinc-400">
                    {account?.platformId ?? "—"}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-400 dark:text-zinc-500">Token berlaku</dt>
                  <dd
                    className={`font-semibold ${
                      status === "EXPIRING"
                        ? "text-amber-600 dark:text-amber-300"
                        : status === "DISCONNECTED"
                          ? "text-slate-400 dark:text-zinc-500"
                          : "text-slate-700 dark:text-zinc-200"
                    }`}
                  >
                    {account ? formatExpiry(account.expiresAt) : "—"}
                  </dd>
                </div>
              </dl>

              <p className="mt-3 truncate rounded-lg bg-slate-50 px-2.5 py-1.5 font-mono text-[10px] text-slate-400 dark:bg-zinc-950/50 dark:text-zinc-500">
                {SCOPES[platform]}
              </p>

              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <a
                  href={`/api/auth/${platform.toLowerCase()}?workspaceId=${workspace.id}`}
                  className={`${BTN_PRIMARY} flex-1`}
                >
                  {account ? <RefreshCw className="h-4 w-4" /> : <ExternalLink className="h-4 w-4" />}
                  {account ? "Reconnect OAuth" : "Connect OAuth"}
                </a>
                <button
                  type="button"
                  onClick={() => checkConnection(platform)}
                  disabled={busy || !account}
                  className={`${BTN_SECONDARY} flex-1`}
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                  Test Koneksi
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className={`${CARD} p-5`}>
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300">
            <ShieldCheck className="h-4 w-4" />
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Token selalu terenkripsi</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400">
              Access token dan refresh token disimpan dengan AES-256-GCM. Token hanya didekripsi saat worker
              mempublikasikan konten. Refresh otomatis dijalankan sebelum masa berlaku habis.
            </p>
          </div>
        </div>
      </div>

      <Toast toast={toast} onClose={dismissToast} />
    </div>
  );
}
