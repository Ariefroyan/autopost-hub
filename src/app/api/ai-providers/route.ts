import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ApiError, apiErrorResponse } from "@/lib/apiError";
import { decryptToken, encryptToken } from "@/lib/crypto";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** API key tidak pernah dikirim balik ke browser; hanya 4 karakter terakhir. */
function masked(apiKey: string) {
  return apiKey.length <= 4 ? "••••" : `••••${apiKey.slice(-4)}`;
}

export async function GET() {
  const providers = await prisma.aiProvider.findMany({ orderBy: { createdAt: "asc" } });
  return NextResponse.json({
    providers: providers.map((provider) => ({
      id: provider.id,
      label: provider.label,
      kind: provider.kind,
      baseUrl: provider.baseUrl,
      model: provider.model,
      temperature: provider.temperature,
      isActive: provider.isActive,
      apiKeyMasked: masked(decryptToken(provider.apiKey)),
      updatedAt: provider.updatedAt.toISOString(),
    })),
  });
}

export async function POST(request: Request) {
  try {
    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      throw new ApiError(400, "Body JSON tidak valid");
    }

    const label = typeof body.label === "string" ? body.label.trim() : "";
    const kind = body.kind === "GEMINI" ? "GEMINI" : "OPENAI_COMPAT";
    const baseUrl = typeof body.baseUrl === "string" ? body.baseUrl.trim().replace(/\/+$/, "") : "";
    const apiKey = typeof body.apiKey === "string" ? body.apiKey.trim() : "";
    const model = typeof body.model === "string" ? body.model.trim() : "";
    const temperature =
      typeof body.temperature === "number" && Number.isFinite(body.temperature)
        ? Math.min(2, Math.max(0, body.temperature))
        : 0.2;

    if (!label) throw new ApiError(400, "Nama provider wajib diisi");
    if (!baseUrl || !/^https?:\/\//i.test(baseUrl)) {
      throw new ApiError(400, "Base URL harus diawali http:// atau https://");
    }
    if (!apiKey) throw new ApiError(400, "API key wajib diisi");
    if (!model) throw new ApiError(400, "Model wajib diisi");

    const provider = await prisma.aiProvider.create({
      data: { label, kind, baseUrl, apiKey: encryptToken(apiKey), model, temperature },
    });
    return NextResponse.json(
      {
        provider: {
          ...provider,
          apiKey: undefined,
          apiKeyMasked: masked(decryptToken(provider.apiKey)),
        },
      },
      { status: 201 },
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}
