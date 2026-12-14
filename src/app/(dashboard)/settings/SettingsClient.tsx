"use client";

import { useMemo, useState } from "react";
import { Bot, Loader2, Plus, Save, Trash2, Wand2 } from "lucide-react";
import type { AiProviderDTO, WorkspaceDTO } from "@/lib/types";
import {
  BTN_GHOST,
  BTN_PRIMARY,
  BTN_SECONDARY,
  CARD,
  INPUT,
  Toast,
  Toggle,
  useToast,
} from "@/components/ui";

const PRESETS: Record<string, { label: string; baseUrl: string; model: string }> = {
  OPENAI_COMPAT: {
    label: "OpenAI-compatible / router",
    baseUrl: "https://openrouter.ai/api/v1",
    model: "meta-llama/llama-3.3-70b-instruct",
  },
  GEMINI: {
    label: "Google Gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    model: "gemini-2.0-flash",
  },
};

export function SettingsClient({
  initialProviders,
  workspaces,
}: {
  initialProviders: AiProviderDTO[];
  workspaces: WorkspaceDTO[];
}) {
  const { toast, showToast, dismissToast } = useToast();
  const [providers, setProviders] = useState(initialProviders);
  const [busy, setBusy] = useState<string | null>(null);

  const [kind, setKind] = useState<"OPENAI_COMPAT" | "GEMINI">("OPENAI_COMPAT");
  const [label, setLabel] = useState("");
  const [baseUrl, setBaseUrl] = useState(PRESETS.OPENAI_COMPAT.baseUrl);
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState(PRESETS.OPENAI_COMPAT.model);
  const [temperature, setTemperature] = useState("0.2");

  const [workspaceId, setWorkspaceId] = useState(workspaces[0]?.id ?? "");
  const selected = useMemo(
    () => workspaces.find((workspace) => workspace.id === workspaceId),
    [workspaces, workspaceId],
  );

  const [replyMode, setReplyMode] = useState(selected?.replyMode ?? "TEMPLATE");
  const [template, setTemplate] = useState(
    selected?.replyTemplate ??
      "Halo {nama}, terima kasih sudah menghubungi {workspace}. Pesanmu sudah kami terima.",
  );
  const [instructions, setInstructions] = useState(selected?.replyInstructions ?? "");
  const [staff, setStaff] = useState(selected?.replyStaff ?? "");
  const [autoReply, setAutoReply] = useState(Boolean(selected?.autoReply));
  const [providerId, setProviderId] = useState(selected?.aiProviderId ?? "");

  function selectWorkspace(id: string) {
    setWorkspaceId(id);
    const workspace = workspaces.find((row) => row.id === id);
    setReplyMode(workspace?.replyMode ?? "TEMPLATE");
    setTemplate(workspace?.replyTemplate ?? "");
    setInstructions(workspace?.replyInstructions ?? "");
    setStaff(workspace?.replyStaff ?? "");
    setAutoReply(Boolean(workspace?.autoReply));
    setProviderId(workspace?.aiProviderId ?? "");
  }

  async function addProvider(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy("create");
    try {
      const response = await fetch("/api/ai-providers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: label.trim() || PRESETS[kind].label,
          kind,
          baseUrl,
          apiKey,
          model,
          temperature: Number(temperature) || 0.2,
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? "Gagal menyimpan provider");

      const created = payload.provider as AiProviderDTO;
      setProviders((current) => [
        ...current,
        {
          id: created.id,
          label: created.label,
          kind: created.kind,
          baseUrl: created.baseUrl,
          model: created.model,
          temperature: created.temperature,
          isActive: created.isActive,
          apiKeyMasked: created.apiKeyMasked,
          updatedAt: created.updatedAt ?? new Date().toISOString(),
        },
      ]);
      setApiKey("");
      setLabel("");
      showToast("success", "Provider AI tersimpan.");
    } catch (error) {
      showToast("error", error instanceof Error ? error.message : "Gagal menyimpan provider.");
    } finally {
      setBusy(null);
    }
  }

  async function testProvider(provider: AiProviderDTO) {
    setBusy(provider.id);
    try {
      const response = await fetch(`/api/ai-providers/${provider.id}`, { method: "POST" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? "Tes gagal");
      showToast("success", `${provider.label}: "${payload.answer}"`);
    } catch (error) {
      showToast("error", error instanceof Error ? error.message : "Tes gagal.");
    } finally {
      setBusy(null);
    }
  }

  async function deleteProvider(provider: AiProviderDTO) {
    if (!window.confirm(`Hapus provider "${provider.label}"? Workspace yang memakainya kembali ke template.`)) {
      return;
    }
    setBusy(provider.id);
    try {
      const response = await fetch(`/api/ai-providers/${provider.id}`, { method: "DELETE" });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload.error ?? "Gagal menghapus");
      }
      setProviders((current) => current.filter((row) => row.id !== provider.id));
      showToast("success", "Provider dihapus.");
    } catch (error) {
      showToast("error", error instanceof Error ? error.message : "Gagal menghapus.");
    } finally {
      setBusy(null);
    }
  }

  async function saveWorkspaceSettings() {
    if (!workspaceId) return;
    setBusy("save");
    try {
      const response = await fetch(`/api/workspaces/${workspaceId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "settings",
          replyMode,
          replyTemplate: template,
          replyInstructions: instructions,
          replyStaff: staff,
          autoReply,
          aiProviderId: providerId || null,
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? "Gagal menyimpan pengaturan");
      showToast("success", "Pengaturan balasan tersimpan.");
    } catch (error) {
      showToast("error", error instanceof Error ? error.message : "Gagal menyimpan pengaturan.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
          Pengaturan AI & Balasan
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
          Provider AI bisa berupa router OpenAI-compatible (base URL + API key + model) atau Gemini.
          API key disimpan terenkripsi AES-256-GCM dan tidak pernah ditampilkan penuh.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className={`${CARD} p-5`}>
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-zinc-100">
            <Plus className="h-4 w-4" /> Tambah provider AI
          </h3>
          <form onSubmit={addProvider} className="mt-3 space-y-3">
            <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300">
              Jenis API
              <select
                value={kind}
                onChange={(event) => {
                  const next = event.target.value as "OPENAI_COMPAT" | "GEMINI";
                  setKind(next);
                  setBaseUrl(PRESETS[next].baseUrl);
                  setModel(PRESETS[next].model);
                }}
                className={`${INPUT} mt-1 w-full`}
              >
                <option value="OPENAI_COMPAT">OpenAI-compatible (OpenRouter/OpenAI/router)</option>
                <option value="GEMINI">Google Gemini</option>
              </select>
            </label>

            <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300">
              Nama provider
              <input
                value={label}
                onChange={(event) => setLabel(event.target.value)}
                placeholder={PRESETS[kind].label}
                className={`${INPUT} mt-1 w-full`}
              />
            </label>

            <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300">
              Base URL
              <input
                value={baseUrl}
                onChange={(event) => setBaseUrl(event.target.value)}
                required
                className={`${INPUT} mt-1 w-full font-mono`}
              />
            </label>

            <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300">
              API key
              <input
                value={apiKey}
                onChange={(event) => setApiKey(event.target.value)}
                required
                type="password"
                placeholder="paste API key di sini"
                className={`${INPUT} mt-1 w-full font-mono`}
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300">
                Model
                <input
                  value={model}
                  onChange={(event) => setModel(event.target.value)}
                  required
                  className={`${INPUT} mt-1 w-full font-mono`}
                />
              </label>
              <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300">
                Temperature
                <input
                  value={temperature}
                  onChange={(event) => setTemperature(event.target.value)}
                  type="number"
                  step="0.1"
                  min="0"
                  max="2"
                  className={`${INPUT} mt-1 w-full`}
                />
              </label>
            </div>

            <button type="submit" disabled={busy === "create"} className={`${BTN_PRIMARY} w-full justify-center`}>
              {busy === "create" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bot className="h-4 w-4" />}
              Simpan Provider
            </button>
          </form>
        </div>

        <div className={`${CARD} p-5`}>
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-zinc-100">
            <Wand2 className="h-4 w-4" /> Provider terdaftar
          </h3>
          {providers.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500 dark:text-zinc-400">
              Belum ada provider. Mode AI tidak bisa dipakai sampai satu provider ditambahkan.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {providers.map((provider) => (
                <li
                  key={provider.id}
                  className="rounded-xl border border-slate-200 p-3 dark:border-zinc-800"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-800 dark:text-zinc-100">
                        {provider.label}
                      </p>
                      <p className="truncate text-[11px] text-slate-400 dark:text-zinc-500">
                        {provider.kind} · {provider.model} · key {provider.apiKeyMasked}
                      </p>
                      <p className="truncate font-mono text-[10px] text-slate-400 dark:text-zinc-500">
                        {provider.baseUrl}
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <button
                        type="button"
                        onClick={() => testProvider(provider)}
                        disabled={busy === provider.id}
                        className={`${BTN_SECONDARY} px-2 py-1 text-[10px]`}
                      >
                        {busy === provider.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          "Tes"
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteProvider(provider)}
                        disabled={busy === provider.id}
                        aria-label={`Hapus ${provider.label}`}
                        className={`${BTN_GHOST} px-2 py-1 text-rose-500`}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className={`${CARD} p-5`}>
        <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
          Aturan balas per workspace
        </h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300">
            Workspace
            <select
              value={workspaceId}
              onChange={(event) => selectWorkspace(event.target.value)}
              className={`${INPUT} mt-1 w-full`}
            >
              {workspaces.map((workspace) => (
                <option key={workspace.id} value={workspace.id}>
                  {workspace.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300">
            Mode balas
            <select
              value={replyMode}
              onChange={(event) => setReplyMode(event.target.value)}
              className={`${INPUT} mt-1 w-full`}
            >
              <option value="OFF">OFF — hanya simpan, tidak membalas</option>
              <option value="TEMPLATE">TEMPLATE — isi placeholder</option>
              <option value="AI">AI — pakai provider terpilih</option>
            </select>
          </label>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300">
            Provider AI untuk workspace ini
            <select
              value={providerId}
              onChange={(event) => setProviderId(event.target.value)}
              className={`${INPUT} mt-1 w-full`}
            >
              <option value="">— tidak ada —</option>
              {providers.map((provider) => (
                <option key={provider.id} value={provider.id}>
                  {provider.label} ({provider.model})
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300">
            Staf penerima eskalasi
            <input
              value={staff}
              onChange={(event) => setStaff(event.target.value)}
              placeholder="nama atau email staf"
              className={`${INPUT} mt-1 w-full`}
            />
          </label>
        </div>

        <label className="mt-3 block text-xs font-medium text-slate-600 dark:text-zinc-300">
          Template balasan (placeholder: {"{nama}"}, {"{platform}"}, {"{workspace}"}, {"{pesan}"})
          <textarea
            value={template}
            onChange={(event) => setTemplate(event.target.value)}
            rows={3}
            className={`${INPUT} mt-1 w-full`}
          />
        </label>

        <label className="mt-3 block text-xs font-medium text-slate-600 dark:text-zinc-300">
          Instruksi khusus (gaya bahasa, larangan, info yang boleh disebut)
          <textarea
            value={instructions}
            onChange={(event) => setInstructions(event.target.value)}
            rows={3}
            placeholder="Contoh: jangan pernah menyebut harga; sebut jam operasional 09.00–17.00 WIB."
            className={`${INPUT} mt-1 w-full`}
          />
        </label>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-zinc-300">
            <Toggle checked={autoReply} onChange={setAutoReply} label="Kirim otomatis" />
            Kirim otomatis saat komentar/DM masuk (AI yang ragu tetap dieskalasi)
          </label>
          <button
            type="button"
            onClick={saveWorkspaceSettings}
            disabled={busy === "save" || !workspaceId}
            className={BTN_PRIMARY}
          >
            {busy === "save" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Simpan Pengaturan
          </button>
        </div>
      </div>

      <Toast toast={toast} onClose={dismissToast} />
    </div>
  );
}
