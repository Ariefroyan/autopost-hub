import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Hapus cookie sesi. Cookie HttpOnly tidak bisa dihapus dari klien, jadi harus lewat route ini. */
export async function POST() {
  const response = NextResponse.json({ success: true });
  response.cookies.set("autopost_session", "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}
