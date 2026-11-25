export type UploadContext = {
  accessToken: string;
  account: { platformId: string | null; accountName: string | null };
  title: string;
  caption: string;
  mediaType: string; // "VIDEO" | "IMAGE"
  mediaUrl: string; // URL publik (/api/uploads/...)
  filePath: string; // path absolut di disk
  mimeType: string;
  fileSize: number;
};

export type UploadResult = {
  status: "SUCCESS" | "FAILED";
  message: string;
  externalId?: string;
};

export type Uploader = (context: UploadContext) => Promise<UploadResult>;
