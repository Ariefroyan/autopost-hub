import { NextResponse } from "next/server";
import { authenticateBearer } from "@/lib/integrationAuth";
import { ApiError, apiErrorResponse } from "@/lib/apiError";
import { createPostFromForm } from "@/lib/postService";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const auth = await authenticateBearer(request);
    if ("response" in auth) return auth.response;
    const { workspace } = auth;

    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      throw new ApiError(400, "Body harus multipart/form-data");
    }

    // workspaceId milik body sengaja diabaikan: data selalu masuk ke workspace pemilik token.
    const { post, publicMediaUrl, targetAccountIds } = await createPostFromForm({
      request,
      workspace,
      form,
      createdBy: "AI_AGENT",
    });

    return NextResponse.json(
      {
        success: true,
        jobId: post.id,
        workspaceName: workspace.name,
        status: post.status,
        scheduledAt: post.scheduledAt.toISOString(),
        publicMediaUrl,
        targetAccountIds,
      },
      { status: 201 },
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}
