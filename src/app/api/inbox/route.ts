import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiErrorResponse } from "@/lib/apiError";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);

    // Dipakai badge sidebar: cukup jumlah yang masih butuh perhatian.
    if (url.searchParams.get("count")) {
      const pending = await prisma.inboxItem.count({
        where: { status: { in: ["NEW", "DRAFTED", "ESCALATED"] } },
      });
      return NextResponse.json({ pending });
    }

    const workspaceId = url.searchParams.get("workspaceId") ?? undefined;
    const status = url.searchParams.get("status") ?? undefined;

    const items = await prisma.inboxItem.findMany({
      where: {
        ...(workspaceId ? { workspaceId } : {}),
        ...(status ? { status } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        workspace: { select: { id: true, name: true } },
        account: { select: { id: true, platform: true, accountName: true } },
      },
    });

    return NextResponse.json({
      items: items.map((item) => ({
        ...item,
        createdAt: item.createdAt.toISOString(),
        updatedAt: item.updatedAt.toISOString(),
      })),
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
