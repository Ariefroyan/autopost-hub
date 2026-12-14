import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { publicOrigin } from "@/lib/publicUrl";
import { ApiError } from "@/lib/apiError";
import { logEvent } from "@/lib/eventLog";
import {
  STATE_COOKIE,
  buildAuthorizeUrl,
  createState,
  exchangeCode,
  isPlatformKey,
  isProviderConfigured,
  redirectUri,
  saveAccount,
  subscribeFacebookPageWebhook,
  verifyState,
} from "@/lib/oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STATE_MAX_AGE = 600;

function back(request: Request, path: string, init?: ResponseInit) {
  return NextResponse.redirect(new URL(path, publicOrigin(request)), init);
}

function connectionsPath(workspaceId: string, params: Record<string, string>) {
  const query = new URLSearchParams(params);
  return `/workspaces/${workspaceId}/connections?${query.toString()}`;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ platform: string }> },
) {
  const { platform: raw } = await params;
  const platform = raw.toUpperCase();

  if (!isPlatformKey(platform)) {
    return NextResponse.json({ error: "Platform tidak dikenal" }, { status: 404 });
  }

  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const stateParam = url.searchParams.get("state");
  const providerError =
    url.searchParams.get("error_description") ?? url.searchParams.get("error");

  /* ---------- start ---------- */
  if (!code && !providerError) {
    const workspaceId = url.searchParams.get("workspaceId");
    if (!workspaceId) {
      // Endpoint ini dibuka lewat navigasi browser, bukan fetch: kirim balik ke
      // halaman yang punya tombol connect (yang selalu menyertakan workspaceId).
      return back(
        request,
        "/workspaces?error=Hubungkan akun dari halaman Koneksi tiap workspace, bukan dari URL langsung.",
      );
    }

    const workspace = await prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: { id: true },
    });
    if (!workspace) {
      return NextResponse.json({ error: "Workspace tidak ditemukan" }, { status: 404 });
    }

    if (!isProviderConfigured(platform)) {
      return back(
        request,
        connectionsPath(workspaceId, {
          platform,
          error: `OAuth ${platform} belum dikonfigurasi. Isi kredensial aplikasi di .env lalu restart server.`,
        }),
      );
    }

    // Page Facebook opsional: user bisa memilih Page mana yang ditambahkan,
    // sehingga satu workspace menampung banyak Page.
    const pageId = url.searchParams.get("pageId")?.trim() || null;
    const state = createState(workspaceId, platform, pageId);
    await logEvent("info", "oauth", `Mulai connect ${platform}`, { workspaceId, pageId });
    const response = back(request, buildAuthorizeUrl(request, platform, state));
    response.cookies.set(STATE_COOKIE, state, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/api/auth",
      maxAge: STATE_MAX_AGE,
    });
    return response;
  }

  /* ---------- callback ---------- */
  const cookieState = request.headers
    .get("cookie")
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${STATE_COOKIE}=`))
    ?.slice(STATE_COOKIE.length + 1);

  const state = stateParam ? verifyState(stateParam) : null;

  if (!state || !cookieState || cookieState !== stateParam || state.platform !== platform) {
    console.warn(
      `[oauth:${platform}] state ditolak (stateParam=${Boolean(stateParam)} cookie=${Boolean(cookieState)} match=${cookieState === stateParam} platform=${state?.platform ?? "-"})`,
    );
    await logEvent("warn", "oauth", `Callback ${platform} ditolak: state tidak valid`, {
      adaState: Boolean(stateParam),
      adaCookie: Boolean(cookieState),
      cocok: cookieState === stateParam,
    });
    const response = back(request, "/workspaces?error=OAuth state tidak valid atau kedaluwarsa. Coba hubungkan ulang.");
    response.cookies.delete(STATE_COOKIE);
    return response;
  }

  const workspace = await prisma.workspace.findUnique({
    where: { id: state.workspaceId },
    select: { id: true },
  });
  if (!workspace) {
    console.warn(`[oauth:${platform}] workspace ${state.workspaceId} sudah tidak ada`);
    const response = back(request, "/workspaces?error=Workspace untuk OAuth ini sudah tidak ada.");
    response.cookies.delete(STATE_COOKIE);
    return response;
  }

  if (providerError) {
    console.warn(`[oauth:${platform}] provider menolak: ${providerError}`);
    await logEvent("warn", "oauth", `Provider menolak ${platform}: ${providerError}`, {
      workspaceId: workspace.id,
    });
    const response = back(
      request,
      connectionsPath(workspace.id, { platform, error: `Provider menolak: ${providerError}` }),
    );
    response.cookies.delete(STATE_COOKIE);
    return response;
  }

  try {
    const result = await exchangeCode(platform, code!, redirectUri(request, platform), state.pageId ?? null);
    const account = await saveAccount(workspace.id, platform, result);
    console.log(
      `[oauth:${platform}] tersimpan account=${account.id} platformId=${account.platformId} name=${account.accountName ?? "-"}`,
    );
    await logEvent("info", "account", `Akun ${platform} terhubung: ${account.accountName ?? account.platformId}`, {
      workspaceId: workspace.id,
      accountId: account.id,
      platformId: account.platformId,
    });

    // Facebook Page wajib subscribed_apps, kalau tidak event feed/messages tidak pernah sampai.
    if (platform === "FACEBOOK" && account.platformId) {
      const subscribed = await subscribeFacebookPageWebhook(account.platformId, result.accessToken);
      if (!subscribed.ok) {
        console.warn(`[oauth:FACEBOOK] subscribe page ${account.platformId} gagal: ${subscribed.error}`);
        await logEvent("warn", "account", `Langganan webhook Page gagal: ${subscribed.error}`, {
          accountId: account.id,
          platformId: account.platformId,
        });
      }
    }

    const response = back(
      request,
      connectionsPath(workspace.id, {
        platform,
        connected: platform,
        account: account.accountName ?? account.platformId ?? account.id,
      }),
    );
    response.cookies.delete(STATE_COOKIE);
    return response;
  } catch (error) {
    const message = error instanceof ApiError ? error.message : "Gagal menukar kode OAuth";
    console.error(`[oauth:${platform}]`, error);
    await logEvent("error", "oauth", `Gagal menukar kode ${platform}: ${message}`, {
      workspaceId: workspace.id,
    });

    const response = back(request, connectionsPath(workspace.id, { platform, error: message }));
    response.cookies.delete(STATE_COOKIE);
    return response;
  }
}
