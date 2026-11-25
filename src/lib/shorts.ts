export const SHORTS_TAG = "#Shorts";

/** Menambahkan #Shorts hanya jika belum ada, tanpa melewati batas panjang. */
export function ensureShortsTag(text: string, limit: number): string {
  if (new RegExp(`${SHORTS_TAG}\\b`, "i").test(text)) return text.slice(0, limit);
  const base = text.slice(0, Math.max(0, limit - (SHORTS_TAG.length + 1))).trimEnd();
  return `${base} ${SHORTS_TAG}`;
}
