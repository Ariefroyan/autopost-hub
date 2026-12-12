export type WorkspaceDTO = {
  id: string;
  name: string;
  description: string | null;
  apiToken: string;
  isActive: boolean;
  createdAt: string;
};

export type PostDTO = {
  id: string;
  title: string;
  caption: string;
  mediaType: "VIDEO" | "IMAGE" | string;
  mediaFileName: string;
  platforms: string;
  targetAccountIds: string;
  scheduledAt: string;
  status: string;
  platformLogs: string | null;
  createdBy: string;
  createdAt: string;
  workspace: { id: string; name: string };
};

export type SocialAccountDTO = {
  id: string;
  platform: string;
  accountName: string | null;
  platformId: string | null;
  expiresAt: string | null;
};
