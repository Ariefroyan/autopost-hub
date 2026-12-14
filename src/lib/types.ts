export type WorkspaceDTO = {
  id: string;
  name: string;
  description: string | null;
  apiToken: string;
  isActive: boolean;
  createdAt: string;
  replyMode?: string;
  replyTemplate?: string | null;
  replyInstructions?: string | null;
  replyStaff?: string | null;
  autoReply?: boolean;
  aiProviderId?: string | null;
};

export type AiProviderDTO = {
  id: string;
  label: string;
  kind: string;
  baseUrl: string;
  model: string;
  temperature: number;
  isActive: boolean;
  apiKeyMasked: string;
  updatedAt: string;
};

export type InboxItemDTO = {
  id: string;
  workspaceId: string;
  platform: string;
  kind: string;
  externalId: string;
  parentId: string | null;
  authorName: string | null;
  authorRef: string | null;
  text: string;
  contextText: string | null;
  status: string;
  draftReply: string | null;
  sentReply: string | null;
  assignedTo: string | null;
  modelUsed: string | null;
  error: string | null;
  createdAt: string;
  workspace: { id: string; name: string };
  account: { id: string; platform: string; accountName: string | null } | null;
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
