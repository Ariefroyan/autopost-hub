"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  Check,
  Clock3,
  FileVideo,
  Image as ImageIcon,
  Loader2,
  Rocket,
  Sparkles,
  UploadCloud,
  X,
} from "lucide-react";
import { ALL_WORKSPACES, useWorkspace } from "@/components/WorkspaceProvider";
import { MobilePreview916 } from "@/components/MobilePreview916";
import {
  BTN_PRIMARY,
  BTN_SECONDARY,
  CARD,
  INPUT,
  PlatformIcon,
  Toast,
  useToast,
} from "@/components/ui";
import { PLATFORM_KEYS, PLATFORMS, type PlatformKey } from "@/lib/platforms";
import type { SocialAccountDTO } from "@/lib/types";

type MediaSource = {
  url: string;
  type: "VIDEO" | "IMAGE";
  name: string;
  size?: number;
  isBlob?: boolean;
  file?: File;
};


const PRESETS: MediaSource[] = [
  { url: "/api/uploads/demo-reels.mp4", type: "VIDEO", name: "demo-reels.mp4" },
  { url: "/api/uploads/demo-photo.jpg", type: "IMAGE", name: "demo-photo.jpg" },
];

function toLocalInput(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function formatSize(bytes?: number) {
  if (!bytes) return null;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isClearlyInThePast(date: Date) {
  return date.getTime() < Date.now() - 60_000;
}

export default function ComposePage() {
  const { workspaces, selectedId, selectedWorkspace } = useWorkspace();
  const { toast, showToast, dismissToast } = useToast();
  const router = useRouter();

  const defaultWorkspaceId =
    selectedId !== ALL_WORKSPACES ? selectedId : workspaces[0]?.id ?? "";

  const [workspaceOverride, setWorkspaceOverride] = useState<string | null>(null);
  const workspaceId =
    workspaceOverride && workspaces.some((workspace) => workspace.id === workspaceOverride)
      ? workspaceOverride
      : defaultWorkspaceId;
  const [media, setMedia] = useState<MediaSource | null>(null);
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [accounts, setAccounts] = useState<SocialAccountDTO[]>([]);
  const [selectedAccountIds, setSelectedAccountIds] = useState<string[]>([]);
  const [mode, setMode] = useState<"now" | "schedule">("now");
  const [scheduledAt, setScheduledAt] = useState(() => toLocalInput(new Date(Date.now() + 60 * 60 * 1000)));
  const [dragging, setDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const blobRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (blobRef.current) URL.revokeObjectURL(blobRef.current);
    };
  }, []);

  // Akun terhubung milik workspace terpilih — sumber pemilih target.
  useEffect(() => {
    if (!workspaceId) {
      setAccounts([]);
      return;
    }
    let alive = true;
    fetch(`/api/workspaces/${workspaceId}/accounts`)
      .then((response) => (response.ok ? response.json() : { accounts: [] }))
      .then((payload: { accounts?: SocialAccountDTO[] }) => {
        if (alive) setAccounts(payload.accounts ?? []);
      })
      .catch(() => {
        if (alive) setAccounts([]);
      });
    return () => {
      alive = false;
    };
  }, [workspaceId]);

  // Default: semua akun terpilih, kecuali YouTube saat medianya gambar.
  useEffect(() => {
    const isImageMedia = media?.type === "IMAGE";
    setSelectedAccountIds(
      accounts
        .filter((account) => !(isImageMedia && account.platform.toUpperCase() === "YOUTUBE"))
        .map((account) => account.id),
    );
  }, [accounts, media?.type]);

  function selectMedia(next: MediaSource) {
    if (blobRef.current) {
      URL.revokeObjectURL(blobRef.current);
      blobRef.current = null;
    }
    if (next.isBlob && next.url.startsWith("blob:")) blobRef.current = next.url;
    setMedia(next);
  }

  function handleFile(file: File | undefined | null) {
    if (!file) return;
    const isVideo = file.type.startsWith("video/") || /\.(mp4|mov)$/i.test(file.name);
    const isImage = file.type.startsWith("image/") || /\.(jpg|jpeg|png)$/i.test(file.name);
    if (!isVideo && !isImage) {
      showToast("error", "Format tidak didukung. Gunakan .mp4, .mov, .jpg, atau .png.");
      return;
    }
    if (file.size > 100 * 1024 * 1024) {
      showToast("error", "Ukuran file maksimal 100 MB.");
      return;
    }
    selectMedia({
      url: URL.createObjectURL(file),
      type: isVideo ? "VIDEO" : "IMAGE",
      name: file.name,
      size: file.size,
      isBlob: true,
      file,
    });
  }

  const selectedAccounts = accounts.filter((account) => selectedAccountIds.includes(account.id));
  const selectedPlatforms = PLATFORM_KEYS.filter((platform) =>
    selectedAccounts.some((account) => account.platform.toUpperCase() === platform),
  );
  const isImage = media?.type === "IMAGE";
  const activeWorkspace = workspaces.find((workspace) => workspace.id === workspaceId) ?? selectedWorkspace;
  const handle = useMemo(() => {
    const base = activeWorkspace?.name ?? "autopost_hub";
    return `@${base
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 24) || "autopost_hub"}`;
  }, [activeWorkspace]);

  function reset() {
    if (blobRef.current) {
      URL.revokeObjectURL(blobRef.current);
      blobRef.current = null;
    }
    setMedia(null);
    setTitle("");
    setCaption("");
    setSelectedAccountIds(accounts.map((account) => account.id));
    setMode("now");
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submitting) return;
    if (!workspaceId) return showToast("error", "Pilih workspace target terlebih dahulu.");
    if (!media) return showToast("error", "Upload media atau pilih preset terlebih dahulu.");
    if (title.trim().length < 3) return showToast("error", "Judul minimal 3 karakter.");
    if (!caption.trim()) return showToast("error", "Caption / hashtag wajib diisi.");
    if (accounts.length === 0) {
      return showToast("error", "Belum ada akun terhubung. Hubungkan akun dulu di halaman Koneksi.");
    }
    if (selectedAccounts.length === 0) return showToast("error", "Pilih minimal satu akun target.");
    if (isImage && selectedPlatforms.includes("YOUTUBE")) {
      return showToast("error", "YouTube Shorts hanya menerima video, bukan gambar.");
    }
    if (mode === "schedule") {
      const scheduled = new Date(scheduledAt);
      if (Number.isNaN(scheduled.getTime())) return showToast("error", "Tanggal & jam tidak valid.");
      if (isClearlyInThePast(scheduled)) {
        return showToast("error", "Jadwal tidak boleh di masa lalu.");
      }
    }

    setSubmitting(true);
    try {
      let file = media.file;
      if (!file) {
        const presetResponse = await fetch(media.url);
        if (!presetResponse.ok) throw new Error("Gagal memuat file preset");
        const blob = await presetResponse.blob();
        file = new File([blob], media.name, { type: blob.type || (media.type === "VIDEO" ? "video/mp4" : "image/jpeg") });
      }

      const form = new FormData();
      form.append("workspaceId", workspaceId);
      form.append("title", title.trim());
      form.append("caption", caption.trim());
      form.append("targetAccountIds", JSON.stringify(selectedAccountIds));
      if (mode === "schedule") {
        form.append("scheduledAt", new Date(scheduledAt).toISOString());
      }
      form.append("file", file, file.name);

      const response = await fetch("/api/posts", { method: "POST", body: form });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? "Gagal menyimpan jadwal");

      reset();
      router.push("/");
      router.refresh();
    } catch (error) {
      showToast("error", error instanceof Error ? error.message : "Gagal menyimpan jadwal.");
    } finally {
      setSubmitting(false);
    }
  }

  const filename = media ? media.name : "";

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
            Compose & Jadwalkan
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
            Satu konten, empat platform. Cek preview 9:16 sebelum menjadwalkan.
          </p>
        </div>
        <Link href="/" className={BTN_SECONDARY}>
          <CalendarClock className="h-4 w-4" /> Lihat Antrean
        </Link>
      </div>

      <form onSubmit={handleSubmit} className="grid gap-4 xl:grid-cols-[290px_minmax(0,1fr)_360px]">
        <section className={`${CARD} flex flex-col p-4`}>
          <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">1. Sumber Media</h3>
          <p className="mt-0.5 text-[11px] text-slate-400 dark:text-zinc-500">MP4, MOV, JPG, PNG · maks 100 MB</p>

          <label
            htmlFor="compose-file"
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              handleFile(event.dataTransfer.files?.[0]);
            }}
            className={`mt-3 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition ${
              dragging
                ? "border-indigo-400 bg-indigo-50 dark:border-indigo-500 dark:bg-indigo-500/10"
                : "border-slate-200 bg-slate-50 hover:border-indigo-300 hover:bg-indigo-50/50 dark:border-zinc-700 dark:bg-zinc-950/40 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/5"
            }`}
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-indigo-500 shadow-sm dark:bg-zinc-800 dark:text-indigo-300">
              <UploadCloud className="h-5 w-5" />
            </span>
            <span className="text-xs font-semibold text-slate-700 dark:text-zinc-200">
              Drag & drop atau klik untuk upload
            </span>
            <span className="text-[10px] text-slate-400 dark:text-zinc-500">File disimpan lokal di /public/uploads</span>
          </label>
          <input
            id="compose-file"
            type="file"
            accept=".mp4,.mov,.jpg,.jpeg,.png,video/mp4,video/quicktime,image/jpeg,image/png"
            className="sr-only"
            onChange={(event) => {
              handleFile(event.target.files?.[0]);
              event.target.value = "";
            }}
          />

          {media ? (
            <div className="mt-3 rounded-xl border border-slate-200 p-2.5 dark:border-zinc-800">
              <div className="flex items-center gap-2.5">
                <div className="h-12 w-9 overflow-hidden rounded-md bg-slate-900">
                  {media.type === "VIDEO" ? (
                    <video src={media.url} muted playsInline preload="metadata" className="h-full w-full object-cover" />
                  ) : (
                    <img src={media.url} alt={filename} className="h-full w-full object-cover" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-semibold text-slate-700 dark:text-zinc-200">{filename}</p>
                  <p className="text-[10px] text-slate-400 dark:text-zinc-500">
                    {media.type === "VIDEO" ? "Video" : "Foto"}
                    {media.size ? ` · ${formatSize(media.size)}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (blobRef.current) {
                      URL.revokeObjectURL(blobRef.current);
                      blobRef.current = null;
                    }
                    setMedia(null);
                  }}
                  aria-label="Hapus media"
                  className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-red-500 dark:hover:bg-zinc-800"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : null}

          <div className="mt-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 dark:text-zinc-500">
              Preset bawaan
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {PRESETS.map((preset) => (
                <button
                  key={preset.url}
                  type="button"
                  onClick={() => selectMedia(preset)}
                  className="group overflow-hidden rounded-lg border border-slate-200 text-left transition hover:border-indigo-300 dark:border-zinc-800 dark:hover:border-indigo-500/50"
                >
                  <span className="block h-16 w-full overflow-hidden bg-slate-100 dark:bg-zinc-800">
                    {preset.type === "VIDEO" ? (
                      <video src={preset.url} muted playsInline preload="metadata" className="h-full w-full object-cover" />
                    ) : (
                      <img src={preset.url} alt={preset.name} className="h-full w-full object-cover" />
                    )}
                  </span>
                  <span className="flex items-center gap-1 px-2 py-1.5 text-[10px] font-medium text-slate-500 dark:text-zinc-400">
                    {preset.type === "VIDEO" ? <FileVideo className="h-3 w-3" /> : <ImageIcon className="h-3 w-3" />}
                    {preset.name.replace("demo-", "")}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-auto pt-4">
            <div className="rounded-xl bg-slate-50 p-3 text-[10px] leading-relaxed text-slate-500 dark:bg-zinc-950/50 dark:text-zinc-400">
              <Sparkles className="mb-1 h-3.5 w-3.5 text-amber-500" />
              Tip: gunakan video vertikal 9:16 (1080×1920) agar tampil penuh di semua platform.
            </div>
          </div>
        </section>

        <section className={`${CARD} p-4 sm:p-5`}>
          <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">2. Detail & Jadwal Publikasi</h3>

          <div className="mt-4 space-y-4">
            <div>
              <label htmlFor="compose-workspace" className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
                Workspace target
              </label>
              <select
                id="compose-workspace"
                value={workspaceId}
                onChange={(event) => setWorkspaceOverride(event.target.value)}
                className={INPUT}
              >
                {workspaces.map((workspace) => (
                  <option key={workspace.id} value={workspace.id}>
                    {workspace.name}
                    {workspace.isActive ? "" : " (nonaktif)"}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="compose-title" className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                  Judul konten
                </label>
                <span className={`text-[10px] tabular-nums ${title.length > 90 ? "font-semibold text-amber-500" : "text-slate-400 dark:text-zinc-500"}`}>
                  {title.length}/100
                </span>
              </div>
              <input
                id="compose-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={100}
                placeholder="Contoh: Promo Kopi Susu Gula Aren Minggu Ini"
                className={INPUT}
              />
              <p className="mt-1 text-[10px] text-slate-400 dark:text-zinc-500">
                YT Shorts otomatis ditambahkan tag #Shorts saat publishing.
              </p>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="compose-caption" className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                  Caption / hashtag
                </label>
                <span className="text-[10px] tabular-nums text-slate-400 dark:text-zinc-500">{caption.length}/2200</span>
              </div>
              <textarea
                id="compose-caption"
                value={caption}
                onChange={(event) => setCaption(event.target.value)}
                maxLength={2200}
                rows={5}
                placeholder="Tulis deskripsi, CTA, dan hashtag…"
                className={`${INPUT} resize-y`}
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-600 dark:text-zinc-300">Akun tujuan</p>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedAccountIds(
                      selectedAccountIds.length === accounts.length
                        ? []
                        : accounts
                            .filter((account) => !(isImage && account.platform.toUpperCase() === "YOUTUBE"))
                            .map((account) => account.id),
                    )
                  }
                  className="text-[10px] font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-300"
                >
                  {selectedAccountIds.length === accounts.length ? "Batal pilih semua" : "Pilih Semua"}
                </button>
              </div>

              {accounts.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 px-3 py-4 text-center text-[11px] text-slate-400 dark:border-zinc-800 dark:text-zinc-500">
                  Belum ada akun terhubung di workspace ini. Buka{" "}
                  <Link
                    href={`/workspaces/${workspaceId}/connections`}
                    className="font-semibold text-indigo-600 dark:text-indigo-300"
                  >
                    halaman Koneksi
                  </Link>
                  .
                </p>
              ) : (
                <div className="space-y-3">
                  {PLATFORM_KEYS.map((platform) => {
                    const platformAccounts = accounts.filter(
                      (account) => account.platform.toUpperCase() === platform,
                    );
                    if (platformAccounts.length === 0) return null;
                    const disabled = platform === "YOUTUBE" && isImage;
                    const allSelected = platformAccounts.every((account) =>
                      selectedAccountIds.includes(account.id),
                    );
                    return (
                      <div key={platform}>
                        <div className="mb-1 flex items-center gap-1.5">
                          <PlatformIcon
                            platform={platform}
                            className={`h-3 w-3 ${
                              platform === "INSTAGRAM"
                                ? "text-rose-500"
                                : platform === "FACEBOOK"
                                  ? "text-blue-500"
                                  : platform === "YOUTUBE"
                                    ? "text-red-500"
                                    : "text-zinc-700 dark:text-zinc-200"
                            }`}
                          />
                          <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-slate-500 dark:text-zinc-400">
                            {PLATFORMS[platform].label}
                          </span>
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() =>
                              setSelectedAccountIds((current) =>
                                allSelected
                                  ? current.filter((id) => !platformAccounts.some((a) => a.id === id))
                                  : [
                                      ...current,
                                      ...platformAccounts
                                        .map((a) => a.id)
                                        .filter((id) => !current.includes(id)),
                                    ],
                              )
                            }
                            className="ml-auto text-[9px] font-semibold text-indigo-600 hover:underline disabled:opacity-40 dark:text-indigo-300"
                          >
                            {allSelected ? "lepas semua" : "pilih semua"}
                          </button>
                        </div>
                        <div className="grid gap-1.5 sm:grid-cols-2">
                          {platformAccounts.map((account) => {
                            const active = selectedAccountIds.includes(account.id);
                            return (
                              <button
                                key={account.id}
                                type="button"
                                aria-pressed={active}
                                disabled={disabled}
                                onClick={() =>
                                  setSelectedAccountIds((current) =>
                                    current.includes(account.id)
                                      ? current.filter((id) => id !== account.id)
                                      : [...current, account.id],
                                  )
                                }
                                className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition ${
                                  disabled
                                    ? "cursor-not-allowed opacity-40"
                                    : active
                                      ? "border-indigo-300 bg-indigo-50 ring-1 ring-indigo-200 dark:border-indigo-500/40 dark:bg-indigo-500/10 dark:ring-indigo-500/20"
                                      : "border-slate-200 bg-white hover:border-slate-300 dark:border-zinc-700 dark:bg-zinc-950 dark:hover:border-zinc-600"
                                }`}
                              >
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-[11px] font-semibold text-slate-700 dark:text-zinc-200">
                                    {account.accountName ?? account.platformId ?? account.id}
                                  </span>
                                  <span className="block truncate font-mono text-[9px] text-slate-400 dark:text-zinc-500">
                                    {account.platformId ?? "—"}
                                  </span>
                                </span>
                                <span
                                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                                    active
                                      ? "border-indigo-500 bg-indigo-500 text-white"
                                      : "border-slate-300 dark:border-zinc-600"
                                  }`}
                                >
                                  {active ? <Check className="h-2.5 w-2.5" /> : null}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                  {isImage ? (
                    <p className="text-[10px] text-amber-600 dark:text-amber-300">
                      YouTube Shorts hanya menerima video — akun YouTube dimatikan untuk media gambar.
                    </p>
                  ) : null}
                </div>
              )}
            </div>

            <div>
              <p className="mb-1.5 text-xs font-semibold text-slate-600 dark:text-zinc-300">Waktu publikasi</p>
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-zinc-950">
                <button
                  type="button"
                  onClick={() => setMode("now")}
                  className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                    mode === "now"
                      ? "bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-white"
                      : "text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-200"
                  }`}
                >
                  <Rocket className="h-3.5 w-3.5" /> Publish Sekarang
                </button>
                <button
                  type="button"
                  onClick={() => setMode("schedule")}
                  className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                    mode === "schedule"
                      ? "bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-white"
                      : "text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-200"
                  }`}
                >
                  <Clock3 className="h-3.5 w-3.5" /> Jadwalkan
                </button>
              </div>

              {mode === "schedule" ? (
                <div className="mt-2">
                  <input
                    type="datetime-local"
                    value={scheduledAt}
                    onChange={(event) => setScheduledAt(event.target.value)}
                    aria-label="Tanggal dan jam publikasi"
                    className={INPUT}
                  />
                  <p className="mt-1 text-[10px] text-slate-400 dark:text-zinc-500">
                    Zona waktu mengikuti perangkat ini.
                  </p>
                </div>
              ) : (
                <p className="mt-2 text-[10px] text-slate-400 dark:text-zinc-500">
                  Konten masuk antrean dan dieksekusi scheduler berikutnya.
                </p>
              )}
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-2 border-t border-slate-100 pt-4 sm:flex-row dark:border-zinc-800">
            <button type="submit" disabled={submitting} className={`${BTN_PRIMARY} flex-1`}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarClock className="h-4 w-4" />}
              {submitting ? "Menyimpan…" : mode === "now" ? "Publikasikan Sekarang" : "Simpan & Jadwalkan"}
            </button>
            <button type="button" onClick={reset} disabled={submitting} className={BTN_SECONDARY}>
              Reset
            </button>
          </div>
        </section>

        <section className={`${CARD} p-4`}>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">3. Live Mobile Preview</h3>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300">
              9:16
            </span>
          </div>
          <MobilePreview916
            mediaUrl={media?.url ?? null}
            mediaType={media?.type ?? "VIDEO"}
            title={title}
            caption={caption}
            handle={handle}
          />
          <div className="mt-4 rounded-xl bg-slate-50 p-3 dark:bg-zinc-950/50">
            <p className="text-[10px] font-semibold text-slate-500 dark:text-zinc-400">Target terpilih</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {selectedAccounts.length > 0 ? (
                selectedAccounts.map((account) => {
                  const platform = account.platform.toUpperCase() as PlatformKey;
                  return (
                    <span
                      key={account.id}
                      className="inline-flex max-w-full items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700"
                    >
                      <PlatformIcon platform={platform} className="h-2.5 w-2.5 shrink-0" />
                      <span className="truncate">
                        {PLATFORMS[platform].short} · {account.accountName ?? account.platformId ?? account.id}
                      </span>
                    </span>
                  );
                })
              ) : (
                <span className="text-[10px] text-red-500">Belum ada akun dipilih</span>
              )}
            </div>
          </div>
        </section>
      </form>

      <Toast toast={toast} onClose={dismissToast} />
    </div>
  );
}
