import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticateBearer } from "@/lib/integrationAuth";
import { ApiError, apiErrorResponse } from "@/lib/apiError";
import { parseLogs, parsePlatforms } from "@/lib/platforms";
import { publicMediaUrl, mediaFileExists } from "@/lib/uploads";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await authenticateBearer(request);
    if ("response" in auth) return auth.response;
    const { workspace } = auth;

    const { id } = await params;
    const post = await prisma.scheduledPost.findFirst({
      where: { id, workspaceId: workspace.id },
    });

    // 404 yang sama untuk "tidak ada" dan "milik workspace lain" agar tidak bocor.
    if (!post) throw new ApiError(404, "Job tidak ditemukan untuk workspace ini");

    return NextResponse.json({
      jobId: post.id,
      workspaceId: workspace.id,
      workspaceName: workspace.name,
      title: post.title,
      caption: post.caption,
      mediaType: post.mediaType,
      mediaFileName: post.mediaFileName,
      publicMediaUrl: mediaFileExists(post.mediaFileName)
        ? publicMediaUrl(request, post.mediaFileName)
        : null,
      platforms: parsePlatforms(post.platforms),
      targetAccountIds: JSON.parse(post.targetAccountIds) as string[],
      status: post.status,
      platformLogs: parseLogs(post.platformLogs),
      scheduledAt: post.scheduledAt.toISOString(),
      createdBy: post.createdBy,
      createdAt: post.createdAt.toISOString(),
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
