import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { mimeForFile } from "@/lib/uploads";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads");

/**
 * Bungkus ReadStream jadi Web stream dengan penanganan abort manual.
 * `Readable.toWeb` melempar "Invalid state: Controller is already closed"
 * kalau klien memutus koneksi di tengah transfer (bisa jadi uncaughtException).
 */
function fileStream(filePath: string, options?: { start: number; end: number }) {
  const nodeStream = createReadStream(filePath, options);
  let closed = false;

  return new ReadableStream<Uint8Array>({
    start(controller) {
      nodeStream.on("data", (chunk) => {
        if (closed) return;
        try {
          controller.enqueue(chunk as Uint8Array);
        } catch {
          closed = true;
          nodeStream.destroy();
        }
      });
      nodeStream.on("end", () => {
        closed = true;
        try {
          controller.close();
        } catch {
          /* klien sudah pergi */
        }
      });
      nodeStream.on("error", (error) => {
        closed = true;
        try {
          controller.error(error);
        } catch {
          /* klien sudah pergi */
        }
      });
    },
    cancel() {
      closed = true;
      nodeStream.destroy();
    },
  });
}

// File yang diunggah saat runtime tidak dilayani oleh static handler Next production,
// jadi media dibaca langsung dari public/uploads lewat route dinamis ini.
export async function GET(
  request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path: segments } = await params;
  const fileName = path.basename(segments.join("/"));
  const filePath = path.join(UPLOAD_DIR, fileName);
  if (!filePath.startsWith(UPLOAD_DIR)) {
    return NextResponse.json({ error: "Path tidak valid" }, { status: 400 });
  }

  let size: number;
  try {
    size = (await stat(filePath)).size;
  } catch {
    return NextResponse.json({ error: "Media tidak ditemukan" }, { status: 404 });
  }

  const type = mimeForFile(fileName);
  const range = request.headers.get("range");

  if (range) {
    const match = /bytes=(\d*)-(\d*)/.exec(range);
    const start = match?.[1] ? Number(match[1]) : 0;
    // Clamp end: kalau tidak, Content-Length bisa lebih besar dari isi file
    // dan player menunggu byte yang tidak pernah datang.
    const end = Math.min(match?.[2] ? Number(match[2]) : size - 1, size - 1);
    if (start >= size || start > end) {
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    }
    return new Response(fileStream(filePath, { start, end }), {
      status: 206,
      headers: {
        "Content-Type": type,
        "Content-Length": String(end - start + 1),
        "Content-Range": `bytes ${start}-${end}/${size}`,
        "Accept-Ranges": "bytes",
        "Cache-Control": "public, max-age=3600",
      },
    });
  }

  return new Response(fileStream(filePath), {
    headers: {
      "Content-Type": type,
      "Content-Length": String(size),
      "Accept-Ranges": "bytes",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
