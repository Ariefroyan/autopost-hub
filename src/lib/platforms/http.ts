import { ApiError } from "@/lib/apiError";

const TIMEOUT_MS = 120_000;

/** Pesan error paling informatif yang bisa diambil dari respons provider. */
export function providerMessage(body: unknown): string {
  if (!body || typeof body !== "object") return "respons tidak dikenal";
  const raw = body as Record<string, unknown>;
  const error = raw.error;

  if (typeof error === "string") return error;
  if (error && typeof error === "object") {
    const nested = error as Record<string, unknown>;
    const parts = [nested.message, nested.error_description, nested.code, nested.error_user_msg]
      .filter((value) => typeof value === "string" && value.length > 0);
    if (parts.length > 0) return parts.join(" · ");
  }

  const fallback = raw.error_description ?? raw.message ?? raw.raw;
  return typeof fallback === "string" ? fallback : "respons tidak dikenal";
}

export async function requestJson<T>(
  label: string,
  url: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  const text = await response.text();

  let body: unknown;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = { raw: text.slice(0, 300) };
  }

  if (!response.ok) {
    throw new ApiError(502, `${label}: ${providerMessage(body)}`);
  }
  return body as T;
}

export function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
