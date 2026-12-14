"use client";

import { useEffect, useState } from "react";

/**
 * Jumlah item inbox yang masih butuh perhatian (NEW/DRAFTED/ESCALATED).
 * Polling 30 detik: cukup untuk memberi tahu ada yang masuk tanpa websocket.
 */
export function InboxBadge() {
  const [pending, setPending] = useState(0);

  useEffect(() => {
    let alive = true;

    async function load() {
      if (document.hidden) return;
      try {
        const response = await fetch("/api/inbox?count=1", { cache: "no-store" });
        if (!response.ok) return;
        const payload = (await response.json()) as { pending?: number };
        if (alive && typeof payload.pending === "number") setPending(payload.pending);
      } catch {
        /* badge tidak boleh membuat UI error */
      }
    }

    void load();
    const timer = setInterval(load, 30_000);
    document.addEventListener("visibilitychange", load);

    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, []);

  if (pending === 0) return null;

  return (
    <span
      aria-label={`${pending} item menunggu`}
      className="ml-auto rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white"
    >
      {pending > 99 ? "99+" : pending}
    </span>
  );
}
