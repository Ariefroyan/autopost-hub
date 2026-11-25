/** Aturan murni worker — dipisah agar bisa diuji tanpa Prisma/network. */

export type OutcomeLike = { status: string };

export function computeStatus(results: OutcomeLike[]): string {
  if (results.length === 0) return "FAILED";
  const success = results.filter((result) => result.status === "SUCCESS").length;
  if (success === results.length) return "COMPLETED";
  if (success === 0) return "FAILED";
  return "PARTIAL_FAILED";
}

/** Sesuai PRD: file hanya dihapus kalau semua platform target sukses. */
export function shouldDeleteMedia(results: OutcomeLike[]): boolean {
  return results.length > 0 && results.every((result) => result.status === "SUCCESS");
}
