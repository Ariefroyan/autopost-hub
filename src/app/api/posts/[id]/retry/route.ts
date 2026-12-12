import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ApiError, apiErrorResponse } from "@/lib/apiError";
import { serializePost } from "@/lib/postService";
import { parseLogs, parsePlatforms, type PlatformKey } from "@/lib/platforms";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RETRYABLE = new Set(["FAILED", "PARTIAL_FAILED"]);

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;

    const post = await prisma.scheduledPost.findUnique({
      where: { id },
      include: { workspace: { select: { id: true, name: true } } },
    });
    if (!post) throw new ApiError(404, "Jadwal tidak ditemukan");
    if (!RETRYABLE.has(post.status)) {
      throw new ApiError(409, "Retry hanya tersedia untuk jadwal FAILED atau PARTIAL_FAILED");
    }

    const logs = parseLogs(post.platformLogs);
    const failedAccountIds = [...new Set(
      logs.filter((log) => log.status === "FAILED" && log.accountId).map((log) => log.accountId as string),
    )];
    const failedPlatforms = [...new Set(
      logs
        .filter((log) => log.status === "FAILED" && !log.accountId)
        .map((log) => log.platform.toUpperCase()),
    )] as PlatformKey[];

    const platformTargets =
      failedPlatforms.length > 0 ? failedPlatforms : parsePlatforms(post.platforms);

    // Log per akun: retry persis akun yang gagal. Log lama tanpa accountId:
    // semua akun workspace pada platform yang gagal (perilaku platform-wide).
    const accounts =
      failedAccountIds.length > 0
        ? await prisma.socialAccount.findMany({
            where: { workspaceId: post.workspaceId, id: { in: failedAccountIds } },
          })
        : await prisma.socialAccount.findMany({
            where: { workspaceId: post.workspaceId, platform: { in: platformTargets } },
          });

    // Akun target eksplisit yang sudah dihapus: jangan diam-diam melebar ke
    // semua akun platform — beri tahu user untuk memilih akun lain.
    if (failedAccountIds.length > 0 && accounts.length === 0) {
      throw new ApiError(
        400,
        "Akun yang gagal sudah dihapus dari workspace. Buat jadwal baru dengan akun lain.",
      );
    }

    const accountIds = accounts.map((account) => account.id);
    const platforms = accounts.length > 0
      ? [...new Set(accounts.map((account) => account.platform.toUpperCase()))]
      : platformTargets;

    if (accountIds.length === 0 && platforms.length === 0) {
      throw new ApiError(400, "Tidak ada akun yang bisa diretry");
    }

    const now = new Date();
    const updated = await prisma.scheduledPost.update({
      where: { id: post.id },
      data: {
        status: "PENDING",
        scheduledAt: now,
        platforms: platforms.join(","),
        targetAccountIds: JSON.stringify(accountIds),
        platformLogs: JSON.stringify(
          accounts.length > 0
            ? accounts.map((account) => ({
                accountId: account.id,
                accountName: account.accountName ?? account.platformId ?? account.platform,
                platform: account.platform.toUpperCase(),
                status: "PENDING",
                message: "Menunggu eksekusi retry",
                at: now.toISOString(),
              }))
            : platforms.map((platform) => ({
                platform,
                status: "PENDING",
                message: "Menunggu eksekusi retry",
                at: now.toISOString(),
              })),
        ),
      },
    });

    return NextResponse.json({ success: true, post: serializePost(updated, post.workspace) });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
