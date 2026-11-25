import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ApiError, apiErrorResponse } from "@/lib/apiError";
import { deleteUpload } from "@/lib/uploads";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Hanya jadwal yang belum dieksekusi boleh dibatalkan. */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;

    const post = await prisma.scheduledPost.findUnique({
      where: { id },
      select: { id: true, status: true, mediaFileName: true },
    });
    if (!post) throw new ApiError(404, "Jadwal tidak ditemukan");

    if (post.status !== "PENDING") {
      throw new ApiError(
        409,
        "Hanya jadwal PENDING yang bisa dibatalkan. Jadwal yang sudah/sedang dieksekusi tidak bisa.",
      );
    }

    // deleteMany dengan syarat status mencegah balapan dengan worker: kalau worker
    // baru saja mengklaim (PROCESSING), penghapusan ini tidak mengenai apa pun.
    const deleted = await prisma.scheduledPost.deleteMany({
      where: { id: post.id, status: "PENDING" },
    });
    if (deleted.count === 0) {
      throw new ApiError(409, "Jadwal mulai dieksekusi scheduler; tidak bisa dibatalkan.");
    }

    await deleteUpload(post.mediaFileName);

    return NextResponse.json({ success: true });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
