import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ApiError, apiErrorResponse } from "@/lib/apiError";
import { decryptToken, encryptToken } from "@/lib/crypto";
import { chatComplete } from "@/lib/ai";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const existing = await prisma.aiProvider.findUnique({ where: { id } });
    if (!existing) throw new ApiError(404, "Provider AI tidak ditemukan");

    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      throw new ApiError(400, "Body JSON tidak valid");
    }

    const data: Record<string, unknown> = {};
    if (typeof body.label === "string" && body.label.trim()) data.label = body.label.trim();
    if (body.kind === "GEMINI" || body.kind === "OPENAI_COMPAT") data.kind = body.kind;
    if (typeof body.baseUrl === "string" && body.baseUrl.trim()) {
      data.baseUrl = body.baseUrl.trim().replace(/\/+$/, "");
    }
    if (typeof body.model === "string" && body.model.trim()) data.model = body.model.trim();
    if (typeof body.temperature === "number" && Number.isFinite(body.temperature)) {
      data.temperature = Math.min(2, Math.max(0, body.temperature));
    }
    if (typeof body.isActive === "boolean") data.isActive = body.isActive;
    // API key kosong = jangan ubah key lama.
    if (typeof body.apiKey === "string" && body.apiKey.trim()) {
      data.apiKey = encryptToken(body.apiKey.trim());
    }

    const provider = await prisma.aiProvider.update({ where: { id }, data });
    return NextResponse.json({ provider: { ...provider, apiKey: undefined } });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const deleted = await prisma.aiProvider.deleteMany({ where: { id } });
    if (deleted.count === 0) throw new ApiError(404, "Provider AI tidak ditemukan");
    return NextResponse.json({ success: true });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

/** Uji koneksi: satu panggilan kecil, hasilnya teks bebas dari model. */
export async function POST(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const provider = await prisma.aiProvider.findUnique({ where: { id } });
    if (!provider) throw new ApiError(404, "Provider AI tidak ditemukan");

    const answer = await chatComplete(
      {
        kind: provider.kind,
        baseUrl: provider.baseUrl,
        apiKey: decryptToken(provider.apiKey),
        model: provider.model,
        temperature: 0,
      },
      "Jawab sangat singkat.",
      [{ role: "user", content: "Balas dengan satu kata: OK" }],
    );
    return NextResponse.json({ ok: true, answer: answer.slice(0, 120), model: provider.model });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
