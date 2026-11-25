"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Building2, Check, ChevronDown, LayoutGrid } from "lucide-react";
import { ALL_WORKSPACES, useWorkspace } from "@/components/WorkspaceProvider";

export function WorkspaceSwitcher() {
  const { workspaces, selectedId, selectedWorkspace, setSelectedId } = useWorkspace();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left transition hover:border-slate-300 dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-zinc-700"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300">
          {selectedWorkspace ? <Building2 className="h-4 w-4" /> : <LayoutGrid className="h-4 w-4" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
            Workspace
          </span>
          <span className="block truncate text-sm font-semibold text-slate-900 dark:text-zinc-100">
            {selectedWorkspace ? selectedWorkspace.name : "Semua Kantor (Hub)"}
          </span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-400 transition ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open ? (
        <div
          role="listbox"
          className="absolute left-0 right-0 top-[calc(100%+6px)] z-40 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
        >
          <button
            type="button"
            role="option"
            aria-selected={selectedId === ALL_WORKSPACES}
            onClick={() => {
              setSelectedId(ALL_WORKSPACES);
              setOpen(false);
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition hover:bg-slate-50 dark:hover:bg-zinc-800"
          >
            <LayoutGrid className="h-4 w-4 text-slate-400" />
            <span className="flex-1 truncate font-medium text-slate-700 dark:text-zinc-200">
              Semua Kantor (Hub)
            </span>
            {selectedId === ALL_WORKSPACES ? <Check className="h-4 w-4 text-indigo-500" /> : null}
          </button>

          <div className="my-1 border-t border-slate-100 dark:border-zinc-800" />

          {workspaces.map((workspace) => (
            <button
              key={workspace.id}
              type="button"
              role="option"
              aria-selected={selectedId === workspace.id}
              onClick={() => {
                setSelectedId(workspace.id);
                setOpen(false);
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition hover:bg-slate-50 dark:hover:bg-zinc-800"
            >
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${workspace.isActive ? "bg-emerald-500" : "bg-slate-300 dark:bg-zinc-600"}`}
              />
              <span className="flex-1 truncate font-medium text-slate-700 dark:text-zinc-200">
                {workspace.name}
              </span>
              {selectedId === workspace.id ? <Check className="h-4 w-4 text-indigo-500" /> : null}
            </button>
          ))}

          <div className="my-1 border-t border-slate-100 dark:border-zinc-800" />
          <Link
            href="/workspaces"
            onClick={() => setOpen(false)}
            className="block rounded-lg px-2.5 py-2 text-xs font-semibold text-indigo-600 transition hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-500/10"
          >
            Kelola workspace & API token →
          </Link>
        </div>
      ) : null}
    </div>
  );
}
