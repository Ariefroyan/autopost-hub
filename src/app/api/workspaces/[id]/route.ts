import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateApiToken } from "@/lib/crypto";

export const dynamic = "force-dynamic";

type Body = {
  action?: string;
  isActive?: boolean;
  name?: string;
  description?: string | null;
  replyMode?: string;
  replyTemplate?: string | null;
  replyInstructions?: string | null;
  replyStaff?: string | null;
  autoReply?: boolean;
  aiProviderId?: string | null;
};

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

  if (body.action === "settings" || body.action === undefined) {
    const data: Record<string, unknown> = {};

    if (typeof body.name === "string") {
      const name = body.name.trim();
      if (name.length < 2 || name.length > 80) {
        return NextResponse.json({ error: "Nama kantor wajib 2–80 karakter" }, { status: 400 });
      }
      data.name = name;
    }
    if (body.description === null) data.description = null;
    else if (typeof body.description === "string") data.description = body.description.trim() || null;

    if (typeof body.replyMode === "string") {
      if (!["OFF", "TEMPLATE", "AI"].includes(body.replyMode)) {
        return NextResponse.json({ error: "replyMode harus OFF, TEMPLATE, atau AI" }, { status: 400 });
      }
      data.replyMode = body.replyMode;
    }
    if (body.replyTemplate === null) data.replyTemplate = null;
    else if (typeof body.replyTemplate === "string") data.replyTemplate = body.replyTemplate.trim() || null;

    if (body.replyInstructions === null) data.replyInstructions = null;
    else if (typeof body.replyInstructions === "string") {
      data.replyInstructions = body.replyInstructions.trim() || null;
    }

    if (body.replyStaff === null) data.replyStaff = null;
    else if (typeof body.replyStaff === "string") data.replyStaff = body.replyStaff.trim() || null;

    if (typeof body.autoReply === "boolean") data.autoReply = body.autoReply;

    if (body.aiProviderId === null) data.aiProviderId = null;
    else if (typeof body.aiProviderId === "string" && body.aiProviderId.trim()) {
      const provider = await prisma.aiProvider.findUnique({ where: { id: body.aiProviderId.trim() } });
      if (!provider) return NextResponse.json({ error: "Provider AI tidak ditemukan" }, { status: 404 });
      data.aiProviderId = provider.id;
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json({ error: "Tidak ada pengaturan yang dikirim" }, { status: 400 });
    }

    const updated = await prisma.workspace.update({ where: { id }, data });
    return NextResponse.json({ workspace: updated });
  }

  return NextResponse.json({ error: "Aksi tidak dikenali" }, { status: 400 });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  // Relasi akun, jadwal, dan inbox memakai onDelete: Cascade, jadi satu baris ini
  // ikut menghapus seluruh data turunannya di SQLite.
  const deleted = await prisma.workspace.deleteMany({ where: { id } });
  if (deleted.count === 0) {
    return NextResponse.json({ error: "Workspace tidak ditemukan" }, { status: 404 });
  }
  return NextResponse.json({ success: true });
}
