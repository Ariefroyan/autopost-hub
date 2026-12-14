import { prisma } from "@/lib/prisma";
import { LogsClient, type LogRow } from "./LogsClient";

export const dynamic = "force-dynamic";

export default async function LogsPage() {
  const rows = await prisma.eventLog.findMany({ orderBy: { createdAt: "desc" }, take: 300 });

  const initialLogs: LogRow[] = rows.map((row) => ({
    id: row.id,
    level: row.level,
    category: row.category,
    message: row.message,
    meta: row.meta,
    createdAt: row.createdAt.toISOString(),
  }));

  return <LogsClient initialLogs={initialLogs} />;
}
