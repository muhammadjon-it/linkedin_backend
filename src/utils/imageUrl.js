// Validation
export function normalizeImageUrl(value) {
  if (typeof value !== "string") {
    return null;
  }

  const url = value.trim();
  if (url === "") {
    return "";
  }

  if (!/^https?:\/\/[^/?#]/i.test(url) || /[\s\\]/u.test(url)) {
    return null;
  }

  try {
    const parsed = new URL(url);
    if ((parsed.protocol !== "http:" && parsed.protocol !== "https:") || !parsed.hostname || parsed.username || parsed.password) {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}
