import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateApiToken } from "@/lib/crypto";

export const dynamic = "force-dynamic";

export async function GET() {
  const workspaces = await prisma.workspace.findMany({ orderBy: { createdAt: "asc" } });
  return NextResponse.json({ workspaces });
}

export async function POST(request: Request) {
  let body: { name?: unknown; description?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid" }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const description =
    typeof body.description === "string" && body.description.trim() ? body.description.trim() : null;

  if (name.length < 2 || name.length > 80) {
    return NextResponse.json({ error: "Nama kantor wajib 2–80 karakter" }, { status: 400 });
  }

  const workspace = await prisma.workspace.create({
    data: { name, description, apiToken: generateApiToken(name) },
  });

  return NextResponse.json({ workspace }, { status: 201 });
}
