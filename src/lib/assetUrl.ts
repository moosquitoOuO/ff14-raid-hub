/** Resolve a public asset against Vite's base (`/` locally, `/ff14-raid-hub/` on GitHub Pages). */
export function assetUrl(path: string): string {
  const base = import.meta.env.BASE_URL || "./";
  const cleaned = path.replace(/^\.\//, "").replace(/^\//, "");
  return `${base}${cleaned}`;
}
