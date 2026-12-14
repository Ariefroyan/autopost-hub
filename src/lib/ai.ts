import { ApiError } from "@/lib/apiError";

/**
 * Klien AI minimal untuk dua bentuk API yang umum dipakai:
 * - OPENAI_COMPAT: base URL + API key + model (OpenRouter, OpenAI, Groq, Ollama, dsb.)
 * - GEMINI: Google Generative Language API
 *
 * Sengaja tanpa SDK: dua bentuk request di bawah cukup ~60 baris dan tidak menambah dependency.
 */

export type AiKind = "OPENAI_COMPAT" | "GEMINI";

export type AiConfig = {
  kind: AiKind | string;
  baseUrl: string;
  apiKey: string;
  model: string;
  temperature: number;
};

export type ChatMessage = { role: "user" | "assistant"; content: string };

const TIMEOUT_MS = 30_000;

function trimBase(baseUrl: string) {
  return baseUrl.trim().replace(/\/+$/, "");
}

async function postJson(url: string, init: RequestInit, label: string) {
  let response: Response;
  try {
    response = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (error) {
    const reason = error instanceof Error ? error.message : "koneksi gagal";
    throw new ApiError(502, `${label} tidak dapat dihubungi: ${reason}`);
  }

  const raw = await response.text();
  if (!response.ok) {
    // Pesan provider sering memuat petunjuk (model salah, key habis kuota), jadi diteruskan apa adanya.
    throw new ApiError(502, `${label} ${response.status}: ${raw.slice(0, 300)}`);
  }
  return raw;
}

async function openAiCompatible(config: AiConfig, system: string, messages: ChatMessage[]) {
  const raw = await postJson(
    `${trimBase(config.baseUrl)}/chat/completions`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        temperature: config.temperature,
        messages: [{ role: "system", content: system }, ...messages],
      }),
    },
    "AI provider",
  );

  let payload: { choices?: { message?: { content?: unknown } }[] };
  try {
    payload = JSON.parse(raw);
  } catch {
    throw new ApiError(502, `AI provider mengembalikan JSON tidak valid: ${raw.slice(0, 200)}`);
  }

  const content = payload.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new ApiError(502, `AI provider tidak mengembalikan teks: ${raw.slice(0, 200)}`);
  }
  return content.trim();
}

async function gemini(config: AiConfig, system: string, messages: ChatMessage[]) {
  const url = `${trimBase(config.baseUrl)}/models/${encodeURIComponent(config.model)}:generateContent`;
  const raw = await postJson(
    url,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": config.apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: messages.map((message) => ({
          role: message.role === "assistant" ? "model" : "user",
          parts: [{ text: message.content }],
        })),
        generationConfig: { temperature: config.temperature },
      }),
    },
    "Gemini",
  );

  let payload: { candidates?: { content?: { parts?: { text?: unknown }[] } }[] };
  try {
    payload = JSON.parse(raw);
  } catch {
    throw new ApiError(502, `Gemini mengembalikan JSON tidak valid: ${raw.slice(0, 200)}`);
  }

  const parts = payload.candidates?.[0]?.content?.parts ?? [];
  const text = parts
    .map((part) => (typeof part.text === "string" ? part.text : ""))
    .join("")
    .trim();
  if (!text) throw new ApiError(502, `Gemini tidak mengembalikan teks: ${raw.slice(0, 200)}`);
  return text;
}

export async function chatComplete(config: AiConfig, system: string, messages: ChatMessage[]) {
  if (!config.baseUrl.trim()) throw new ApiError(400, "Base URL provider AI belum diisi");
  if (!config.apiKey.trim()) throw new ApiError(400, "API key provider AI belum diisi");
  if (!config.model.trim()) throw new ApiError(400, "Model provider AI belum dipilih");

  return config.kind === "GEMINI"
    ? gemini(config, system, messages)
    : openAiCompatible(config, system, messages);
}
