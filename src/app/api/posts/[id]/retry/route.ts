import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ApiError, apiErrorResponse } from "@/lib/apiError";
import { serializePost } from "@/lib/postService";
import { parseLogs, parsePlatforms } from "@/lib/platforms";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RETRYABLE = new Set(["FAILED", "PARTIAL_FAILED"]);

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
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

    const failed = parseLogs(post.platformLogs)
      .filter((log) => log.status === "FAILED")
      .map((log) => log.platform.toUpperCase());
    const targets = failed.length > 0 ? failed : parsePlatforms(post.platforms);

    if (targets.length === 0) throw new ApiError(400, "Tidak ada platform yang bisa diretry");

    const now = new Date();
    const updated = await prisma.scheduledPost.update({
      where: { id: post.id },
      data: {
        status: "PENDING",
        scheduledAt: now,
        platforms: targets.join(","),
        platformLogs: JSON.stringify(
          targets.map((platform) => ({
            platform,
            status: "PENDING",
            message: "Menunggu eksekusi retry",
            at: now.toISOString(),
          })),
        ),
      },
    });

    return NextResponse.json({
      success: true,
      post: serializePost(updated, post.workspace),
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
