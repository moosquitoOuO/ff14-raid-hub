export function assetUrl(path: string): string {
  const base = import.meta.env.BASE_URL || "./";
  const cleaned = path.replace(/^\.\//, "").replace(/^\//, "");
  return `${base}${cleaned}`;
}
