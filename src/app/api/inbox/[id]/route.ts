import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ApiError, apiErrorResponse } from "@/lib/apiError";
import { draftReply, escalateInboxItem, sendInboxReply } from "@/lib/replyEngine";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

/**
 * Satu endpoint untuk semua aksi inbox supaya UI cukup memanggil satu path:
 * draft (buat balasan AI/template), send (kirim ke platform), escalate, ignore.
 */
export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id } = await params;

    let body: { action?: string; text?: string; assignedTo?: string };
    try {
      body = await request.json();
    } catch {
      throw new ApiError(400, "Body JSON tidak valid");
    }

    switch (body.action) {
      case "draft": {
        const result = await draftReply(id);
        return NextResponse.json({ item: result.item, escalated: result.escalated });
      }
      case "send": {
        const item = await sendInboxReply(id, body.text);
        return NextResponse.json({ item });
      }
      case "escalate": {
        const item = await escalateInboxItem(id, body.assignedTo);
        return NextResponse.json({ item });
      }
      case "ignore": {
        const item = await prisma.inboxItem.update({
          where: { id },
          data: { status: "IGNORED" },
        });
        return NextResponse.json({ item });
      }
      default:
        throw new ApiError(400, "Aksi tidak dikenali (draft|send|escalate|ignore)");
    }
  } catch (error) {
    return apiErrorResponse(error);
  }
}
