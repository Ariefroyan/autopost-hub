"use client";

import { useRef, useState } from "react";
import {
  Bookmark,
  Heart,
  Home,
  MessageCircle,
  MoreHorizontal,
  Music2,
  Pause,
  Play,
  Plus,
  Search,
  Send,
  Share2,
  ThumbsDown,
  ThumbsUp,
  Upload,
  Volume2,
  VolumeX,
} from "lucide-react";
import { PLATFORMS, type PlatformKey } from "@/lib/platforms";
import { YoutubeIcon } from "@/components/BrandIcons";
import { PlatformIcon } from "@/components/ui";

function ActionItem({
  icon: Icon,
  label,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
}) {
  return (
    <div className="flex flex-col items-center gap-0.5 text-white drop-shadow">
      <Icon className="h-5 w-5" />
      <span className="text-[9px] font-semibold">{label}</span>
    </div>
  );
}

function Avatar({ name, className = "h-6 w-6" }: { name: string; className?: string }) {
  const initial = name.replace(/^@/, "").charAt(0).toUpperCase() || "A";
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-fuchsia-500 via-rose-500 to-amber-400 text-[10px] font-bold text-white ring-1 ring-white/40 ${className}`}
    >
      {initial}
    </span>
  );
}

function Overlay({
  platform,
  title,
  caption,
  handle,
}: {
  platform: PlatformKey;
  title: string;
  caption: string;
  handle: string;
}) {
  const body = caption || "Caption / hashtag akan tampil di sini…";

  if (platform === "INSTAGRAM") {
    return (
      <>
        <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between bg-gradient-to-b from-black/60 to-transparent px-3 pb-6 pt-3">
          <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur">Reels</span>
          <span className="h-1.5 w-1.5 rounded-full bg-white/80" />
        </div>
        <div className="absolute bottom-3 right-2 z-10 flex flex-col items-center gap-3">
          <ActionItem icon={Heart} label="12,4rb" />
          <ActionItem icon={MessageCircle} label="231" />
          <ActionItem icon={Send} label="Kirim" />
          <ActionItem icon={Bookmark} label="Simpan" />
          <MoreHorizontal className="h-5 w-5 text-white" />
        </div>
        <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-3 pb-4 pt-12 pr-14">
          <div className="flex items-center gap-2">
            <Avatar name={handle} className="h-6 w-6" />
            <span className="text-[11px] font-semibold text-white">{handle}</span>
            <span className="rounded-md border border-white/50 px-1.5 py-0.5 text-[9px] font-semibold text-white">Ikuti</span>
          </div>
          <p className="mt-1.5 line-clamp-2 text-[10px] leading-snug text-white/95">{body}</p>
          <p className="mt-1.5 flex items-center gap-1 text-[9px] text-white/85">
            <Music2 className="h-3 w-3" /> Original audio · {handle.replace("@", "")} · {title || "Reels"}
          </p>
        </div>
      </>
    );
  }

  if (platform === "FACEBOOK") {
    return (
      <>
        <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-center bg-gradient-to-b from-black/60 to-transparent px-3 pb-6 pt-3">
          <span className="text-[11px] font-bold text-white">Reels</span>
        </div>
        <div className="absolute bottom-3 right-2 z-10 flex flex-col items-center gap-3">
          <ActionItem icon={Heart} label="8,1rb" />
          <ActionItem icon={MessageCircle} label="120" />
          <ActionItem icon={Share2} label="Bagikan" />
          <MoreHorizontal className="h-5 w-5 text-white" />
        </div>
        <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-3 pb-4 pt-12 pr-14">
          <div className="flex items-center gap-2">
            <Avatar name={handle} className="h-6 w-6" />
            <span className="text-[11px] font-semibold text-white">{handle.replace("@", "")}</span>
            <span className="rounded-md bg-white/20 px-1.5 py-0.5 text-[9px] font-semibold text-white backdrop-blur">Ikuti</span>
          </div>
          <p className="mt-1.5 line-clamp-2 text-[10px] leading-snug text-white/95">{body}</p>
          <p className="mt-1.5 flex items-center gap-1 text-[9px] text-white/85">
            <Music2 className="h-3 w-3" /> Audio asli · konten orisinal
          </p>
        </div>
      </>
    );
  }

  if (platform === "TIKTOK") {
    return (
      <>
        <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-center gap-4 bg-gradient-to-b from-black/50 to-transparent px-3 pb-6 pt-3">
          <span className="text-[10px] font-semibold text-white/70">Following</span>
          <span className="border-b-2 border-white pb-0.5 text-[11px] font-bold text-white">For You</span>
          <Search className="absolute right-3 h-3.5 w-3.5 text-white" />
        </div>
        <div className="absolute bottom-3 right-2 z-10 flex flex-col items-center gap-3">
          <div className="relative mb-1">
            <Avatar name={handle} className="h-7 w-7 ring-2 ring-white" />
            <span className="absolute -bottom-1 left-1/2 flex h-3.5 w-3.5 -translate-x-1/2 items-center justify-center rounded-full bg-[#FE2C55] text-white">
              <Plus className="h-2.5 w-2.5" />
            </span>
          </div>
          <ActionItem icon={Heart} label="24,7rb" />
          <ActionItem icon={MessageCircle} label="1.203" />
          <ActionItem icon={Bookmark} label="5.120" />
          <ActionItem icon={Share2} label="Bagikan" />
          <span className="mt-1 flex h-7 w-7 items-center justify-center rounded-full bg-zinc-800">
            <Music2 className="h-4 w-4 animate-pulse text-white" />
          </span>
        </div>
        <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-3 pb-4 pt-12 pr-14">
          <p className="text-[11px] font-bold text-white">{handle}</p>
          <p className="mt-1 line-clamp-2 text-[10px] leading-snug text-white/95">{body}</p>
          <p className="mt-1.5 flex items-center gap-1 text-[9px] text-white/85">
            <Music2 className="h-3 w-3" /> suara asli · {handle.replace("@", "")}
          </p>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between bg-gradient-to-b from-black/60 to-transparent px-3 pb-6 pt-3">
        <span className="flex items-center gap-1 text-[11px] font-bold text-white">
          <YoutubeIcon className="h-4 w-4 text-red-500" /> Shorts
        </span>
        <span className="flex items-center gap-2 text-white">
          <Search className="h-3.5 w-3.5" />
          <MoreHorizontal className="h-4 w-4" />
        </span>
      </div>
      <div className="absolute bottom-3 right-2 z-10 flex flex-col items-center gap-3">
        <ActionItem icon={ThumbsUp} label="18rb" />
        <ActionItem icon={ThumbsDown} label="Dislike" />
        <ActionItem icon={MessageCircle} label="892" />
        <ActionItem icon={Share2} label="Bagikan" />
        <MoreHorizontal className="h-5 w-5 text-white" />
      </div>
      <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/90 via-black/45 to-transparent px-3 pb-3 pt-12 pr-14">
        <div className="flex items-center gap-2">
          <Avatar name={handle} className="h-6 w-6" />
          <span className="text-[10px] font-semibold text-white">{handle.replace("@", "")}</span>
          <span className="rounded-full bg-red-600 px-2 py-0.5 text-[9px] font-bold text-white">Subscribe</span>
        </div>
        <p className="mt-1.5 line-clamp-1 text-[10px] font-semibold text-white">{title || "Judul video Shorts"}</p>
        <p className="mt-0.5 line-clamp-1 text-[9px] text-white/80">{body}</p>
        <div className="mt-2 flex items-center justify-around border-t border-white/15 pt-2 text-white/70">
          <Home className="h-3.5 w-3.5" />
          <span className="flex h-4 w-6 items-center justify-center rounded bg-white text-red-600">
            <YoutubeIcon className="h-3 w-3" />
          </span>
          <Plus className="h-3.5 w-3.5" />
        </div>
      </div>
    </>
  );
}

export function MobilePreview916({
  mediaUrl,
  mediaType,
  title,
  caption,
  handle,
}: {
  mediaUrl: string | null;
  mediaType: "VIDEO" | "IMAGE";
  title: string;
  caption: string;
  handle: string;
}) {
  const [platform, setPlatform] = useState<PlatformKey>("INSTAGRAM");
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);

  function togglePlay() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      void video.play();
    } else {
      video.pause();
    }
  }

  function toggleMute() {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setMuted(video.muted);
  }

  return (
    <div>
      <div className="mb-3 grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-zinc-800/60">
        {(Object.keys(PLATFORMS) as PlatformKey[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setPlatform(key)}
            className={`flex items-center justify-center gap-1 rounded-lg px-1 py-1.5 text-[10px] font-semibold transition sm:text-[11px] ${
              platform === key
                ? "bg-white text-slate-900 shadow-sm dark:bg-zinc-900 dark:text-white"
                : "text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-200"
            }`}
          >
            <PlatformIcon platform={key} className="h-3 w-3" />
            {PLATFORMS[key].short}
          </button>
        ))}
      </div>

      <div className="mx-auto w-full max-w-[292px]">
        <div className="rounded-[2.4rem] border-[7px] border-zinc-900 bg-zinc-900 p-0.5 shadow-2xl dark:border-zinc-700">
          <div className="relative aspect-[9/16] overflow-hidden rounded-[2rem] bg-zinc-800">
            <div className="absolute left-1/2 top-1 z-20 h-1.5 w-16 -translate-x-1/2 rounded-full bg-black/60" />

            {mediaUrl ? (
              mediaType === "VIDEO" ? (
                <video
                  ref={videoRef}
                  src={mediaUrl}
                  autoPlay
                  muted
                  loop
                  playsInline
                  onClick={togglePlay}
                  onPlay={() => setPlaying(true)}
                  onPause={() => setPlaying(false)}
                  className="h-full w-full cursor-pointer object-cover"
                />
              ) : (
                <img src={mediaUrl} alt="Preview media" className="h-full w-full object-cover" />
              )
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-zinc-800 via-zinc-900 to-black px-6 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-white/80">
                  <Upload className="h-5 w-5" />
                </span>
                <p className="text-[11px] font-medium text-white/80">Upload media untuk melihat preview</p>
                <p className="text-[9px] text-white/50">Video 9:16 atau foto</p>
              </div>
            )}

            <div className="pointer-events-none absolute inset-0">
              <Overlay platform={platform} title={title} caption={caption} handle={handle} />
            </div>

            {mediaType === "VIDEO" && mediaUrl ? (
              <div className="absolute right-2 top-8 z-30 flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={muted ? "Unmute preview" : "Mute preview"}
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur transition hover:bg-black/65"
                >
                  {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                </button>
              </div>
            ) : null}

            {mediaType === "VIDEO" && mediaUrl && !playing ? (
              <button
                type="button"
                onClick={togglePlay}
                aria-label="Putar preview"
                className="absolute inset-0 z-20 flex items-center justify-center bg-black/20"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/90 text-zinc-900">
                  <Play className="ml-0.5 h-5 w-5" />
                </span>
              </button>
            ) : null}

            {mediaType === "VIDEO" && mediaUrl && playing ? (
              <button
                type="button"
                onClick={togglePlay}
                aria-label="Pause preview"
                className="absolute left-2 top-8 z-30 flex h-7 w-7 items-center justify-center rounded-full bg-black/35 text-white/0 backdrop-blur transition hover:text-white"
              >
                <Pause className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
        </div>
        <p className="mt-3 text-center text-[11px] text-slate-400 dark:text-zinc-500">
          Live preview · UI {PLATFORMS[platform].label}
        </p>
      </div>
    </div>
  );
}
