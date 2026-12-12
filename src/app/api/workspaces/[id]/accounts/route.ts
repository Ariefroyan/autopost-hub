import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiErrorResponse } from "@/lib/apiError";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Akun terhubung di satu workspace — dipakai pemilih akun di halaman Compose. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const rows = await prisma.socialAccount.findMany({
      where: { workspaceId: id },
      orderBy: [{ platform: "asc" }, { accountName: "asc" }],
      select: {
        id: true,
        platform: true,
        accountName: true,
        platformId: true,
        expiresAt: true,
      },
    });

    return NextResponse.json({
      accounts: rows.map((account) => ({
        ...account,
        expiresAt: account.expiresAt?.toISOString() ?? null,
      })),
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
