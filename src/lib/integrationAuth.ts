import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export type AuthedWorkspace = {
  id: string;
  name: string;
  apiToken: string;
  isActive: boolean;
};

/**
 * Resolves the Bearer token to exactly one workspace.
 * Every /api/integration/* route must scope its queries to the returned workspace id.
 */
export async function authenticateBearer(
  request: Request,
): Promise<{ workspace: AuthedWorkspace } | { response: NextResponse }> {
  const header = request.headers.get("authorization") ?? "";
  const [scheme, token] = header.trim().split(/\s+/);

  if (scheme?.toLowerCase() !== "bearer" || !token) {
    return {
      response: NextResponse.json(
        { error: "Header Authorization: Bearer <apiToken> wajib diisi" },
        { status: 401 },
      ),
    };
  }

  const workspace = await prisma.workspace.findUnique({
    where: { apiToken: token },
    select: { id: true, name: true, apiToken: true, isActive: true },
  });

  if (!workspace) {
    return {
      response: NextResponse.json({ error: "API token tidak valid" }, { status: 401 }),
    };
  }

  if (!workspace.isActive) {
    return {
      response: NextResponse.json(
        { error: "Workspace tidak aktif. Hubungi admin AutoPost Hub." },
        { status: 403 },
      ),
    };
  }

  return { workspace };
}
