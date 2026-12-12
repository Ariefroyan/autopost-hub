/**
 * Origin publik aplikasi. Di belakang reverse proxy (Cloudflare Tunnel), `request.url`
 * berisi alamat internal (localhost:3000), sehingga redirect dan redirect_uri OAuth
 * harus memakai PUBLIC_BASE_URL bila diset.
 */
export function publicOrigin(request: Request): string {
  const configured = process.env.PUBLIC_BASE_URL?.trim().replace(/\/+$/, "");
  return configured || new URL(request.url).origin;
}
