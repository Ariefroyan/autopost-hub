import { prisma } from "@/lib/prisma";
import type { PostDTO } from "@/lib/types";
import { DashboardClient } from "./DashboardClient";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const rows = await prisma.scheduledPost.findMany({
    include: { workspace: { select: { id: true, name: true } } },
    orderBy: { scheduledAt: "desc" },
  });

  const posts: PostDTO[] = rows.map((post) => ({
    id: post.id,
    title: post.title,
    caption: post.caption,
    mediaType: post.mediaType,
    mediaFileName: post.mediaFileName,
    platforms: post.platforms,
    scheduledAt: post.scheduledAt.toISOString(),
    status: post.status,
    platformLogs: post.platformLogs,
    createdBy: post.createdBy,
    createdAt: post.createdAt.toISOString(),
    workspace: post.workspace,
  }));

  return <DashboardClient initialPosts={posts} />;
}
