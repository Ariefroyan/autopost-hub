import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ApiError, apiErrorResponse } from "@/lib/apiError";
import { createPostFromForm, serializePost } from "@/lib/postService";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      throw new ApiError(400, "Body harus multipart/form-data");
    }

    const workspaceIdRaw = form.get("workspaceId");
    const workspaceId = typeof workspaceIdRaw === "string" ? workspaceIdRaw.trim() : "";
    if (!workspaceId) throw new ApiError(400, "Workspace target wajib dipilih");

    const workspace = await prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: { id: true, name: true, isActive: true },
    });
    if (!workspace) throw new ApiError(404, "Workspace tidak ditemukan");
    if (!workspace.isActive) throw new ApiError(403, "Workspace sedang nonaktif");

    const { post } = await createPostFromForm({
      request,
      workspace,
      form,
      createdBy: "MANUAL",
    });

    return NextResponse.json(
      { success: true, post: serializePost(post, workspace) },
      { status: 201 },
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}
