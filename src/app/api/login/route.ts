import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createSessionToken } from "@/middleware";
import { clearFailures, blockedFor, clientKey, registerFailure } from "@/lib/rateLimit";
import { LEGACY_SESSION_COOKIE, SESSION_COOKIE } from "@/lib/sessionCookie";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Perbandingan waktu-tetap: panjang berbeda dianggap tidak cocok tanpa membocorkan isi. */
function sameSecret(input: string, expected: string) {
  const a = Buffer.from(input, "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  const key = clientKey(request);
  const wait = blockedFor(key);
  if (wait > 0) {
    return NextResponse.json(
      { error: `Terlalu banyak percobaan. Coba lagi dalam ${Math.ceil(wait / 60)} menit.` },
      { status: 429, headers: { "Retry-After": String(wait) } },
    );
  }

  const password = process.env.ADMIN_PASSWORD;
  if (!password) {
    return NextResponse.json({ error: "ADMIN_PASSWORD belum diset di .env" }, { status: 500 });
  }

  let body: { password?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid" }, { status: 400 });
  }

  if (typeof body.password !== "string" || !sameSecret(body.password, password)) {
    registerFailure(key);
    return NextResponse.json({ error: "Password salah" }, { status: 401 });
  }

  clearFailures(key);
  const response = NextResponse.json({ success: true });
  response.cookies.set(SESSION_COOKIE, createSessionToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 7 * 24 * 60 * 60,
  });
  // Bersihkan cookie nama lama supaya tidak ada dua sesi hidup berdampingan.
  if (SESSION_COOKIE !== LEGACY_SESSION_COOKIE) {
    response.cookies.set(LEGACY_SESSION_COOKIE, "", { path: "/", maxAge: 0 });
  }
  return response;
}
