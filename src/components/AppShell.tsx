"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Building2,
  CalendarPlus,
  Inbox,
  LayoutDashboard,
  Link2,
  LogOut,
  Menu,
  ScrollText,
  Settings,
  X,
  type LucideIcon,
} from "lucide-react";
import { InboxBadge } from "@/components/InboxBadge";
import { WorkspaceSwitcher } from "@/components/WorkspaceSwitcher";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { ThemeToggleButton } from "@/components/ThemeToggle";

type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  match: (pathname: string) => boolean;
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { selectedWorkspace, connectionsHref, workspaces } = useWorkspace();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const router = useRouter();

  async function logout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch("/api/logout", { method: "POST" });
      router.replace("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  const nav: NavItem[] = [
    {
      label: "Dashboard & Antrean",
      href: "/",
      icon: LayoutDashboard,
      match: (p) => p === "/",
    },
    {
      label: "Compose & Jadwalkan",
      href: "/compose",
      icon: CalendarPlus,
      match: (p) => p === "/compose",
    },
    {
      label: "Workspaces & API Token",
      href: "/workspaces",
      icon: Building2,
      match: (p) => p === "/workspaces",
    },
    {
      label: "Koneksi Sosmed OAuth",
      href: connectionsHref,
      icon: Link2,
      match: (p) => /^\/workspaces\/[^/]+\/connections$/.test(p),
    },
    {
      label: "Inbox & Balasan",
      href: "/inbox",
      icon: Inbox,
      match: (p) => p === "/inbox",
    },
    {
      label: "Pengaturan AI",
      href: "/settings",
      icon: Settings,
      match: (p) => p === "/settings",
    },
    {
      label: "Log Aktivitas",
      href: "/logs",
      icon: ScrollText,
      match: (p) => p === "/logs",
    },
  ];

  const activeItem = nav.find((item) => item.match(pathname));
  const title =
    activeItem?.label ??
    (pathname.startsWith("/workspaces/") ? "Koneksi Sosmed OAuth" : "AutoPost Hub");

  const sidebar = (
    <div className="flex h-full flex-col gap-6 bg-white px-4 py-5 dark:bg-zinc-900">
      <Link href="/" className="flex items-center gap-3 px-1" onClick={() => setMobileOpen(false)}>
        <Image
          src="/logo.png"
          alt="AutoPost Hub"
          width={40}
          height={40}
          priority
          unoptimized
          className="h-10 w-10 shrink-0 rounded-xl object-contain"
        />
        <span className="min-w-0">
          <Image
            src="/brand/wordmark.png"
            alt="AutoPost Hub"
            width={152}
            height={17}
            unoptimized
            className="h-[17px] w-auto"
          />
          <span className="mt-0.5 block text-[11px] font-medium text-slate-400 dark:text-zinc-500">
            Multi-workspace uploader
          </span>
        </span>
      </Link>

      <WorkspaceSwitcher />

      <nav className="flex flex-1 flex-col gap-1">
        <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 dark:text-zinc-500">
          Menu Utama
        </p>
        {nav.map((item) => {
          const active = item.match(pathname);
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              aria-current={active ? "page" : undefined}
              className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                active
                  ? "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-100 dark:bg-indigo-500/10 dark:text-indigo-300 dark:ring-indigo-500/20"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800/70 dark:hover:text-zinc-100"
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  active ? "text-indigo-600 dark:text-indigo-300" : "text-slate-400 group-hover:text-slate-600 dark:text-zinc-500 dark:group-hover:text-zinc-300"
                }`}
              />
              <span className="truncate">{item.label}</span>
              {item.href === "/inbox" ? <InboxBadge /> : null}
            </Link>
          );
        })}
      </nav>

      <div className="space-y-3">
        <div className="rounded-xl border border-dashed border-slate-200 px-3 py-2.5 dark:border-zinc-800">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-zinc-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            {workspaces.length} kantor terdaftar
          </p>
          <p className="mt-0.5 text-[10px] text-slate-400 dark:text-zinc-500">
            Scheduler lokal · SQLite
          </p>
        </div>

        <button
          type="button"
          onClick={logout}
          disabled={loggingOut}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-60 dark:border-zinc-800 dark:text-zinc-300 dark:hover:border-rose-500/30 dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
        >
          <LogOut className="h-3.5 w-3.5" />
          {loggingOut ? "Keluar…" : "Logout"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[272px] border-r border-slate-200 lg:block dark:border-zinc-800">
        {sidebar}
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
            aria-hidden
          />
          <div className="absolute inset-y-0 left-0 w-[288px] border-r border-slate-200 shadow-2xl dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Tutup menu"
              className="absolute right-2 top-4 z-10 rounded-lg p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-zinc-800"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebar}
          </div>
        </div>
      ) : null}

      <div className="lg:pl-[272px]">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/85 px-4 backdrop-blur-md sm:px-6 lg:px-8 dark:border-zinc-800 dark:bg-zinc-950/85">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Buka menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 lg:hidden dark:border-zinc-700 dark:text-zinc-300"
          >
            <Menu className="h-4 w-4" />
          </button>

          <div className="min-w-0 flex-1">
            <p className="hidden text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400 sm:block dark:text-zinc-500">
              AutoPost Hub / {title}
            </p>
            <h1 className="truncate text-sm font-bold text-slate-900 sm:text-base dark:text-zinc-100">
              {title}
            </h1>
          </div>

          <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 md:flex dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            {selectedWorkspace ? selectedWorkspace.name : "Semua Kantor (Hub)"}
          </div>

          <ThemeToggleButton />
        </header>

        <main className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
