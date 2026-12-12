"use client";

import { useRef, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  FileJson,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Trash2,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { PostDTO } from "@/lib/types";
import { NEEDS_RETRY, STATUS_META, formatDateTime } from "@/lib/format";
import { parseLogs, parsePlatforms, PLATFORMS, type PlatformKey, type PlatformLog } from "@/lib/platforms";
import {
  BTN_PRIMARY,
  BTN_SECONDARY,
  CopyButton,
  Modal,
  PlatformBadge,
  PlatformIcon,
  StatusBadge,
} from "@/components/ui";

function formatClock(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function VideoPlayer({ src }: { src: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [failed, setFailed] = useState(false);

  async function togglePlay() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      try {
        await video.play();
      } catch {
        setFailed(true);
      }
    } else {
      video.pause();
    }
  }

  function seek(value: number) {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = value;
    setCurrent(value);
  }

  function toggleMute() {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setMuted(video.muted);
  }

  if (failed) {
    return (
      <div className="flex aspect-[9/16] w-full max-w-[300px] flex-col items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 p-6 text-center text-zinc-400">
        <AlertTriangle className="h-6 w-6 text-amber-400" />
        <p className="text-sm font-medium text-zinc-200">Media tidak dapat dimuat</p>
        <p className="text-xs">File {src} mungkin sudah dihapus dari /public/uploads.</p>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-xl border border-zinc-800 bg-black">
      <video
        ref={videoRef}
        src={src}
        muted={muted}
        playsInline
        preload="metadata"
        onClick={togglePlay}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onLoadedMetadata={(event) => {
          setDuration(event.currentTarget.duration || 0);
          setMuted(event.currentTarget.muted);
        }}
        onTimeUpdate={(event) => setCurrent(event.currentTarget.currentTime)}
        onEnded={() => setPlaying(false)}
        onError={() => setFailed(true)}
        className="max-h-[58vh] w-full cursor-pointer bg-black object-contain"
      />

      {!playing ? (
        <button
          type="button"
          onClick={togglePlay}
          aria-label="Putar video"
          className="absolute inset-0 flex items-center justify-center bg-black/25 transition hover:bg-black/15"
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/90 text-zinc-900 shadow-lg">
            <Play className="ml-0.5 h-6 w-6" />
          </span>
        </button>
      ) : null}

      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-3 pb-2.5 pt-8">
        <input
          type="range"
          min={0}
          max={duration || 0}
          step={0.1}
          value={current}
          onChange={(event) => seek(Number(event.target.value))}
          aria-label="Timeline video"
          className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/25 accent-white"
        />
        <div className="mt-1.5 flex items-center gap-2 text-white">
          <button type="button" onClick={togglePlay} aria-label={playing ? "Pause" : "Play"} className="rounded p-1 hover:bg-white/15">
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
          <button type="button" onClick={toggleMute} aria-label={muted ? "Unmute" : "Mute"} className="rounded p-1 hover:bg-white/15">
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <span className="ml-auto font-mono text-[11px] tabular-nums text-white/85">
            {formatClock(current)} / {formatClock(duration)}
          </span>
        </div>
      </div>
    </div>
  );
}

function ImageViewer({ src }: { src: string }) {
  const [zoom, setZoom] = useState(1);

  return (
    <div className="w-full">
      <div className="relative flex max-h-[58vh] items-center justify-center overflow-auto rounded-xl border border-zinc-800 bg-zinc-950 p-3">
        {/* ponytail: transform-based zoom keeps this to one img; swap for a pan/gesture canvas if editors need pixel-accurate cropping. */}
        <img
          src={src}
          alt="Media yang dijadwalkan"
          onClick={() => setZoom((value) => (value >= 2 ? 1 : value + 0.5))}
          style={{ transform: `scale(${zoom})` }}
          className="max-h-[52vh] w-auto max-w-full cursor-zoom-in rounded-lg object-contain transition-transform duration-200"
        />
      </div>
      <div className="mt-2 flex items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => setZoom((value) => Math.max(1, Number((value - 0.5).toFixed(1))))}
          className={BTN_SECONDARY}
          aria-label="Perkecil"
        >
          <ZoomOut className="h-4 w-4" />
        </button>
        <span className="w-14 text-center text-xs font-semibold text-slate-500 dark:text-zinc-400">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => setZoom((value) => Math.min(3, Number((value + 0.5).toFixed(1))))}
          className={BTN_SECONDARY}
          aria-label="Perbesar"
        >
          <ZoomIn className="h-4 w-4" />
        </button>
        <button type="button" onClick={() => setZoom(1)} className={BTN_SECONDARY}>
          <Maximize2 className="h-4 w-4" /> Reset
        </button>
      </div>
    </div>
  );
}

function LogRow({ platform, log, pending }: { platform: PlatformKey; log?: PlatformLog; pending: boolean }) {
  const success = log?.status === "SUCCESS";
  const who = log?.accountName ?? null;
  return (
    <div className="rounded-xl border border-slate-200 p-3 dark:border-zinc-800">
      <div className="flex items-center gap-2">
        <PlatformIcon platform={platform} className="h-4 w-4 text-slate-500 dark:text-zinc-400" />
        <span className="min-w-0 truncate text-sm font-semibold text-slate-800 dark:text-zinc-100">
          {who ?? PLATFORMS[platform].label}
        </span>
        {who ? (
          <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-slate-500 dark:bg-zinc-800 dark:text-zinc-400">
            {PLATFORMS[platform].short}
          </span>
        ) : null}
        <span className="ml-auto">
          {pending ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-300">
              <Loader2 className="h-3 w-3" /> Menunggu
            </span>
          ) : success ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-300">
              <CheckCircle2 className="h-3 w-3" /> Sukses
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 dark:text-red-300">
              <AlertTriangle className="h-3 w-3" /> Gagal
            </span>
          )}
        </span>
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-zinc-400">
        {pending ? "Menunggu eksekusi scheduler." : log?.message ?? "Tidak ada pesan."}
      </p>
      <div className="mt-1 flex flex-wrap gap-x-3 text-[10px] text-slate-400 dark:text-zinc-500">
        {log?.externalId ? <span>ID: {log.externalId}</span> : null}
        {log?.at ? <span>{formatDateTime(log.at)}</span> : null}
      </div>
    </div>
  );
}

export function MediaPlayerModal({
  post,
  onClose,
  onRetry,
  retrying = false,
}: {
  post: PostDTO | null;
  onClose: () => void;
  onRetry: (post: PostDTO) => void;
  retrying?: boolean;
}) {
  const [tab, setTab] = useState<"detail" | "json">("detail");
  const [cancelling, setCancelling] = useState(false);

  if (!post) return null;

  // Tangkap nilai non-null: narrowing tidak menembus closure handleCancel.
  const currentPost = post;
  const platforms = parsePlatforms(currentPost.platforms);
  const logs = parseLogs(currentPost.platformLogs);
  const statusMeta = STATUS_META[currentPost.status];
  const mediaUrl = `/api/uploads/${encodeURIComponent(currentPost.mediaFileName)}`;

  async function handleCancel() {
    if (!window.confirm(`Batalkan jadwal "${currentPost.title}"? Media ikut dihapus.`)) return;
    setCancelling(true);
    try {
      const response = await fetch(`/api/posts/${currentPost.id}`, { method: "DELETE" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? "Gagal membatalkan jadwal");
      onClose();
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Gagal membatalkan jadwal.");
      setCancelling(false);
    }
  }
  const apiPayload = {
    jobId: post.id,
    workspace: post.workspace,
    payload: {
      title: post.title,
      caption: post.caption,
      platforms,
      mediaType: post.mediaType,
      publicMediaUrl: mediaUrl,
      scheduledAt: post.scheduledAt,
    },
    status: post.status,
    platformLogs: logs,
    createdAt: post.createdAt,
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Inspeksi Media & Log"
      subtitle={post.title}
      width="max-w-6xl"
    >
      <div className="grid gap-6 p-5 lg:grid-cols-[minmax(0,1fr)_380px] lg:p-6">
        <div className="min-w-0">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:bg-zinc-800 dark:text-zinc-300">
                {post.mediaType === "VIDEO" ? <Play className="h-3 w-3" /> : <ImageIcon className="h-3 w-3" />}
                {post.mediaType}
              </span>
              <StatusBadge status={post.status} />
            </div>
            <span className="font-mono text-[10px] text-slate-400 dark:text-zinc-500">{post.mediaFileName}</span>
          </div>

          <div className="flex justify-center rounded-xl bg-zinc-950 p-3">
            {post.mediaType === "VIDEO" ? (
              <VideoPlayer key={post.id} src={mediaUrl} />
            ) : (
              <ImageViewer key={post.id} src={mediaUrl} />
            )}
          </div>

          <div className="mt-4 rounded-xl border border-slate-200 p-3.5 dark:border-zinc-800">
            <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">{post.title}</p>
            <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-slate-500 dark:text-zinc-400">
              {post.caption}
            </p>
          </div>
        </div>

        <div className="flex min-h-0 flex-col">
          <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-zinc-950">
            <button
              type="button"
              onClick={() => setTab("detail")}
              className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                tab === "detail"
                  ? "bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-white"
                  : "text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-200"
              }`}
            >
              Verifikasi & Detail
            </button>
            <button
              type="button"
              onClick={() => setTab("json")}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                tab === "json"
                  ? "bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-white"
                  : "text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-200"
              }`}
            >
              <FileJson className="h-3.5 w-3.5" /> JSON Payload
            </button>
          </div>

          {tab === "detail" ? (
            <div className="space-y-4">
              <dl className="space-y-2.5 rounded-xl border border-slate-200 p-4 text-xs dark:border-zinc-800">
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500 dark:text-zinc-400">Workspace</dt>
                  <dd className="text-right font-semibold text-slate-800 dark:text-zinc-100">{post.workspace.name}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500 dark:text-zinc-400">Jadwal tayang</dt>
                  <dd className="text-right font-semibold text-slate-800 dark:text-zinc-100">
                    {formatDateTime(post.scheduledAt)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500 dark:text-zinc-400">Sumber</dt>
                  <dd className="text-right font-semibold text-slate-800 dark:text-zinc-100">
                    {post.createdBy === "AI_AGENT" ? "AI Agent (API)" : "Manual"}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500 dark:text-zinc-400">Status</dt>
                  <dd className="text-right font-semibold text-slate-800 dark:text-zinc-100">
                    {statusMeta?.label ?? post.status}
                  </dd>
                </div>
              </dl>

              <div>
                <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 dark:text-zinc-500">
                  Target Platform
                </p>
                <div className="mb-3 flex flex-wrap gap-1.5">
                  {platforms.map((platform) => (
                    <PlatformBadge key={platform} platform={platform} />
                  ))}
                </div>
                <div className="space-y-2">
                  {logs.length > 0
                    ? logs.map((log) => {
                        const platform = log.platform.toUpperCase();
                        const known = (PLATFORMS as Record<string, unknown>)[platform] !== undefined;
                        if (!known) {
                          // Log sistem (mis. SCHEDULER) atau akun yang sudah dihapus.
                          return (
                            <div
                              key={log.accountId ?? platform}
                              className="rounded-xl border border-dashed border-slate-200 p-3 dark:border-zinc-800"
                            >
                              <p className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                                {log.accountName ?? platform}
                              </p>
                              <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
                                {log.message ?? "Tidak ada pesan."}
                              </p>
                            </div>
                          );
                        }
                        return (
                          <LogRow
                            key={log.accountId ?? `${platform}:${log.accountName ?? "x"}`}
                            platform={platform as PlatformKey}
                            log={log}
                            pending={post.status === "PENDING" || post.status === "PROCESSING"}
                          />
                        );
                      })
                    : platforms.map((platform) => (
                        <LogRow
                          key={platform}
                          platform={platform}
                          pending={post.status === "PENDING" || post.status === "PROCESSING"}
                        />
                      ))}
                </div>
              </div>

              {NEEDS_RETRY.has(post.status) ? (
                <button
                  type="button"
                  onClick={() => onRetry(post)}
                  disabled={retrying}
                  className={`${BTN_PRIMARY} w-full`}
                >
                  {retrying ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
                  {retrying ? "Menjadwalkan retry…" : "Retry platform yang gagal"}
                </button>
              ) : null}

              {post.status === "PENDING" ? (
                <button
                  type="button"
                  onClick={handleCancel}
                  disabled={cancelling}
                  className={`${BTN_SECONDARY} w-full border-red-200 text-red-600 hover:bg-red-50 dark:border-red-500/30 dark:text-red-400 dark:hover:bg-red-500/10`}
                >
                  {cancelling ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                  {cancelling ? "Membatalkan…" : "Batalkan jadwal"}
                </button>
              ) : null}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-zinc-300">
                  <CalendarClock className="h-3.5 w-3.5" /> Payload integrasi
                </span>
                <CopyButton
                  value={JSON.stringify(apiPayload, null, 2)}
                  label="Salin JSON"
                  className={BTN_SECONDARY}
                />
              </div>
              <pre className="max-h-[46vh] overflow-auto rounded-xl bg-slate-950 p-4 font-mono text-[11px] leading-relaxed text-emerald-200 ring-1 ring-zinc-800">
                {JSON.stringify(apiPayload, null, 2)}
              </pre>
              <p className="text-[11px] leading-relaxed text-slate-400 dark:text-zinc-500">
                Endpoint agen: <span className="font-mono text-slate-600 dark:text-zinc-300">GET /api/integration/jobs/{post.id}</span>
              </p>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
