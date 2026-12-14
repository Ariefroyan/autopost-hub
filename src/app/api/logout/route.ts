import { NextResponse } from "next/server";
import { LEGACY_SESSION_COOKIE, SESSION_COOKIE } from "@/lib/sessionCookie";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Hapus cookie sesi. Cookie HttpOnly tidak bisa dihapus dari klien, jadi harus lewat route ini. */
export async function POST() {
  const response = NextResponse.json({ success: true });
  const options = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  };
  response.cookies.set(SESSION_COOKIE, "", options);
  if (SESSION_COOKIE !== LEGACY_SESSION_COOKIE) {
    response.cookies.set(LEGACY_SESSION_COOKIE, "", options);
  }
  return response;
}
