"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Building2,
  CalendarPlus,
  CheckCircle2,
  Eye,
  Inbox,
  LayoutGrid,
  Play,
  Settings2,
} from "lucide-react";
import type { PostDTO } from "@/lib/types";
import {
  NEEDS_RETRY,
  formatDateTime,
  formatRelative,
} from "@/lib/format";
import {
  PLATFORM_KEYS,
  PLATFORMS,
  parseLogs,
  parsePlatforms,
  type PlatformKey,
} from "@/lib/platforms";
import { ALL_WORKSPACES, useWorkspace } from "@/components/WorkspaceProvider";
import { MediaPlayerModal } from "@/components/MediaPlayerModal";
import {
  BTN_PRIMARY,
  BTN_SECONDARY,
  CARD,
  PlatformBadge,
  PlatformIcon,
  StatusBadge,
  Toast,
  useToast,
} from "@/components/ui";

type Filter = "ALL" | PlatformKey;

const PLATFORM_FILTERS: { key: Filter; label: string }[] = [
  { key: "ALL", label: "Semua" },
  ...PLATFORM_KEYS.map((key) => ({
    key: key as Filter,
    label: key === "INSTAGRAM" ? "Instagram" : key === "FACEBOOK" ? "Facebook" : key === "TIKTOK" ? "TikTok" : "YouTube",
  })),
];

function Thumb({ post }: { post: PostDTO }) {
  return (
    <div className="relative h-16 w-12 shrink-0 overflow-hidden rounded-lg bg-slate-100 ring-1 ring-slate-200 dark:bg-zinc-800 dark:ring-zinc-700">
      {post.mediaType === "VIDEO" ? (
        <>
          <video
            src={`/api/uploads/${post.mediaFileName}`}
            muted
            playsInline
            preload="metadata"
            className="h-full w-full object-cover"
          />
          <span className="absolute inset-0 flex items-center justify-center bg-black/30">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/90 text-zinc-900">
              <Play className="ml-0.5 h-2.5 w-2.5" />
            </span>
          </span>
        </>
      ) : (
        <img src={`/api/uploads/${post.mediaFileName}`} alt={post.title} className="h-full w-full object-cover" />
      )}
    </div>
  );
}

function PlatformStatusDots({ post }: { post: PostDTO }) {
  const platforms = parsePlatforms(post.platforms);
  const logs = parseLogs(post.platformLogs);
  const pending = post.status === "PENDING" || post.status === "PROCESSING";

  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1">
      {logs.length > 0
        ? logs.map((log) => {
            const tone = pending
              ? "bg-amber-400"
              : log.status === "SUCCESS"
                ? "bg-emerald-500"
                : "bg-red-500";
            const platform = log.platform.toUpperCase();
            const who = log.accountName ?? (platform in PLATFORMS ? PLATFORMS[platform as PlatformKey].label : platform);
            return (
              <span
                key={log.accountId ?? platform}
                title={`${who}: ${pending ? "menunggu" : log.status}`}
                className={`h-1.5 w-1.5 rounded-full ${tone}`}
              />
            );
          })
        : platforms.map((platform) => (
            <span
              key={platform}
              title={`${PLATFORMS[platform].label}: menunggu akun`}
              className="h-1.5 w-1.5 rounded-full bg-amber-400"
            />
          ))}
    </div>
  );
}

export function DashboardClient({
  initialPosts,
  connectedWorkspaceCount,
}: {
  initialPosts: PostDTO[];
  connectedWorkspaceCount: number;
}) {
  const { workspaces, selectedId, setSelectedId } = useWorkspace();
  const { toast, showToast, dismissToast } = useToast();
  const [posts, setPosts] = useState(initialPosts);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const workspaceFilter = selectedId;
  const [platformFilter, setPlatformFilter] = useState<Filter>("ALL");
  const [activePost, setActivePost] = useState<PostDTO | null>(null);

  const filtered = useMemo(() => {
    return posts.filter((post) => {
      const matchesWorkspace =
        workspaceFilter === ALL_WORKSPACES || post.workspace.id === workspaceFilter;
      const matchesPlatform =
        platformFilter === "ALL" || parsePlatforms(post.platforms).includes(platformFilter);
      return matchesWorkspace && matchesPlatform;
    });
  }, [posts, workspaceFilter, platformFilter]);

  const stats = useMemo(() => {
    const pending = filtered.filter((post) => post.status === "PENDING").length;
    const completed = filtered.filter((post) => post.status === "COMPLETED").length;
    const failed = filtered.filter((post) => NEEDS_RETRY.has(post.status)).length;
    return {
      pending,
      completed,
      failed,
      connected: connectedWorkspaceCount,
      total: filtered.length,
    };
  }, [filtered, connectedWorkspaceCount]);

  async function handleRetry(post: PostDTO) {
    setRetryingId(post.id);
    try {
      const response = await fetch(`/api/posts/${post.id}/retry`, { method: "POST" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? "Gagal menjadwalkan retry");

      const updated = payload.post as PostDTO;
      setPosts((current) => current.map((item) => (item.id === post.id ? updated : item)));
      setActivePost(updated);
      showToast("success", `"${post.title}" masuk antrean retry untuk platform yang gagal.`);
    } catch (error) {
      showToast("error", error instanceof Error ? error.message : "Gagal menjadwalkan retry.");
    } finally {
      setRetryingId(null);
    }
  }

  const cards = [
    {
      label: "Total Antrean",
      value: stats.pending,
      hint: `${stats.total} jadwal dalam tampilan`,
      icon: Inbox,
      iconClass: "bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300",
    },
    {
      label: "Sukses Tayang",
      value: stats.completed,
      hint: "Terpublikasi ke semua target",
      icon: CheckCircle2,
      iconClass: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300",
    },
    {
      label: "Gagal / Perlu Retry",
      value: stats.failed,
      hint: "FAILED & PARTIAL_FAILED",
      icon: AlertTriangle,
      iconClass: "bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-300",
    },
    {
      label: "Kantor Terhubung",
      value: stats.connected,
      hint: `${workspaces.length} workspace terdaftar`,
      icon: Building2,
      iconClass: "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
            Dashboard & Antrean
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
            Pantau jadwal, status publikasi, dan log tiap platform dalam satu tempat.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/workspaces" className={BTN_SECONDARY}>
            <Settings2 className="h-4 w-4" /> Kelola Workspace
          </Link>
          <Link href="/compose" className={BTN_PRIMARY}>
            <CalendarPlus className="h-4 w-4" /> Buat Jadwal
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className={`${CARD} p-4`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                    {card.label}
                  </p>
                  <p className="mt-1.5 text-3xl font-bold tabular-nums tracking-tight text-slate-900 dark:text-white">
                    {card.value}
                  </p>
                </div>
                <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${card.iconClass}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-2 text-[11px] text-slate-400 dark:text-zinc-500">{card.hint}</p>
            </div>
          );
        })}
      </div>

      <div className={`${CARD} overflow-hidden`}>
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 lg:flex-row lg:items-center lg:justify-between dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-500 dark:bg-zinc-800 dark:text-zinc-400">
              <LayoutGrid className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Jadwal & Riwayat</p>
              <p className="text-[11px] text-slate-400 dark:text-zinc-500">
                {filtered.length} dari {posts.length} jadwal
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <select
              aria-label="Filter workspace"
              value={workspaceFilter}
              onChange={(event) => setSelectedId(event.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
            >
              <option value={ALL_WORKSPACES}>Semua Kantor (Hub)</option>
              {workspaces.map((workspace) => (
                <option key={workspace.id} value={workspace.id}>
                  {workspace.name}
                </option>
              ))}
            </select>

            <div className="no-scrollbar flex items-center gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1 dark:bg-zinc-950">
              {PLATFORM_FILTERS.map((filter) => (
                <button
                  key={filter.key}
                  type="button"
                  onClick={() => setPlatformFilter(filter.key)}
                  className={`whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                    platformFilter === filter.key
                      ? "bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-white"
                      : "text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-200"
                  }`}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400 dark:border-zinc-800 dark:bg-zinc-950/40 dark:text-zinc-500">
                <th className="px-4 py-3">Media</th>
                <th className="px-4 py-3">Judul & Caption</th>
                <th className="px-4 py-3">Workspace</th>
                <th className="px-4 py-3">Platform & Status</th>
                <th className="px-4 py-3">Jadwal Tayang</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
              {filtered.map((post) => (
                <tr key={post.id} className="group transition hover:bg-slate-50/70 dark:hover:bg-zinc-800/30">
                  <td className="px-4 py-3">
                    <Thumb post={post} />
                  </td>
                  <td className="max-w-[280px] px-4 py-3">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-zinc-100">{post.title}</p>
                    <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-400 dark:text-zinc-500">{post.caption}</p>
                    <span className="mt-1 inline-flex items-center rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold text-slate-500 dark:bg-zinc-800 dark:text-zinc-400">
                      {post.createdBy === "AI_AGENT" ? "AI AGENT" : "MANUAL"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-zinc-300">
                      <Building2 className="h-3.5 w-3.5 text-slate-400" />
                      {post.workspace.name}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex max-w-[220px] flex-wrap gap-1">
                      {parsePlatforms(post.platforms).map((platform) => (
                        <PlatformBadge key={platform} platform={platform} />
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={post.status} />
                      <PlatformStatusDots post={post} />
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-xs font-medium text-slate-700 dark:text-zinc-200">{formatDateTime(post.scheduledAt)}</p>
                    <p className="text-[10px] text-slate-400 dark:text-zinc-500">{formatRelative(post.scheduledAt)}</p>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setActivePost(post)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-indigo-500/40 dark:hover:bg-indigo-500/10 dark:hover:text-indigo-300"
                    >
                      <Eye className="h-3.5 w-3.5" /> Inspeksi
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-zinc-800 dark:text-zinc-500">
                <Inbox className="h-5 w-5" />
              </span>
              <p className="text-sm font-semibold text-slate-700 dark:text-zinc-200">Belum ada jadwal di filter ini</p>
              <p className="max-w-sm text-xs text-slate-400 dark:text-zinc-500">
                Ubah filter workspace/platform, atau buat jadwal baru dari halaman Compose.
              </p>
              <Link href="/compose" className={`${BTN_PRIMARY} mt-2`}>
                <CalendarPlus className="h-4 w-4" /> Buat Jadwal Pertama
              </Link>
            </div>
          ) : null}
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <div className={`${CARD} p-4 lg:col-span-2`}>
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-400 dark:text-zinc-500">
            Cara kerja antrean
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {[
              { step: "01", title: "Compose", text: "Upload media & pilih platform target." },
              { step: "02", title: "Scheduler", text: "Cron memproses antrean tiap 1 menit." },
              { step: "03", title: "Verifikasi", text: "Inspeksi log per platform, retry jika gagal." },
            ].map((item) => (
              <div key={item.step} className="rounded-xl border border-slate-100 p-3 dark:border-zinc-800">
                <span className="font-mono text-[10px] font-bold text-indigo-500">{item.step}</span>
                <p className="mt-1 text-xs font-semibold text-slate-800 dark:text-zinc-200">{item.title}</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400 dark:text-zinc-500">{item.text}</p>
              </div>
            ))}
          </div>
        </div>

        <div className={`${CARD} p-4`}>
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-400 dark:text-zinc-500">
            Platform target
          </p>
          <div className="mt-3 space-y-2">
            {PLATFORM_KEYS.map((platform) => (
              <div key={platform} className="flex items-center gap-2 text-xs text-slate-600 dark:text-zinc-300">
                <PlatformIcon
                  platform={platform}
                  className={`h-3.5 w-3.5 ${platform === "INSTAGRAM" ? "text-rose-500" : platform === "FACEBOOK" ? "text-blue-500" : platform === "YOUTUBE" ? "text-red-500" : "text-zinc-800 dark:text-zinc-200"}`}
                />
                <span className="font-medium">
                  {platform === "INSTAGRAM"
                    ? "Instagram Reels"
                    : platform === "FACEBOOK"
                      ? "Facebook Reels & Feed"
                      : platform === "TIKTOK"
                        ? "TikTok Video"
                        : "YouTube Shorts"}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <MediaPlayerModal
        key={activePost?.id ?? "none"}
        post={activePost}
        retrying={retryingId === activePost?.id}
        onClose={() => setActivePost(null)}
        onRetry={handleRetry}
      />
      <Toast toast={toast} onClose={dismissToast} />
    </div>
  );
}
