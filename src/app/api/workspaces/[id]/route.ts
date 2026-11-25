import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateApiToken } from "@/lib/crypto";

export const dynamic = "force-dynamic";

type Body = { action?: string; isActive?: boolean };

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  let body: Body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid" }, { status: 400 });
  }

  const workspace = await prisma.workspace.findUnique({ where: { id } });
  if (!workspace) {
    return NextResponse.json({ error: "Workspace tidak ditemukan" }, { status: 404 });
  }

  if (body.action === "regenerate") {
    const updated = await prisma.workspace.update({
      where: { id },
      data: { apiToken: generateApiToken(workspace.name) },
    });
    return NextResponse.json({ workspace: updated });
  }

  if (body.action === "toggle" && typeof body.isActive === "boolean") {
    const updated = await prisma.workspace.update({
      where: { id },
      data: { isActive: body.isActive },
    });
    return NextResponse.json({ workspace: updated });
  }

  return NextResponse.json({ error: "Aksi tidak dikenali" }, { status: 400 });
}
