/** Normalize an authored path without looking up the file on disk. */
export function relativeContentAssetPath(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const path = value.trim().replace(/\\/g, "/").replace(/^\/+/, "");
  const relativePath = path.startsWith("assets/") ? path.slice("assets/".length) : path;
  if (!relativePath || relativePath.split("/").some((part) => part === ".." || part === "")) {
    return undefined;
  }
  return relativePath;
}

/** Gallery pages may be bare paths or entries with their own alt text. */
export function galleryMediaPath(entry: unknown): unknown {
  return entry !== null && typeof entry === "object" && "path" in entry ? entry.path : entry;
}
