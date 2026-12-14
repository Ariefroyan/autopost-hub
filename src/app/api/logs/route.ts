import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiErrorResponse } from "@/lib/apiError";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Log aktivitas terbaru untuk halaman /logs. */
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const level = url.searchParams.get("level") ?? undefined;
    const category = url.searchParams.get("category") ?? undefined;
    const limit = Math.min(Number(url.searchParams.get("limit") ?? 200) || 200, 500);

    const rows = await prisma.eventLog.findMany({
      where: {
        ...(level && level !== "ALL" ? { level } : {}),
        ...(category && category !== "ALL" ? { category } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: limit,
    });

    return NextResponse.json({
      logs: rows.map((row) => ({
        id: row.id,
        level: row.level,
        category: row.category,
        message: row.message,
        meta: row.meta,
        createdAt: row.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

/** Bersihkan seluruh log (tombol "Hapus log"). */
export async function DELETE() {
  try {
    const result = await prisma.eventLog.deleteMany();
    return NextResponse.json({ success: true, deleted: result.count });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
