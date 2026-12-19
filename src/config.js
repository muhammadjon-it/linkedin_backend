import { realpathSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

// Storage
const root = fileURLToPath(new URL("../", import.meta.url));

function storagePath(name, fallback) {
  const value = process.env[name]?.trim() || fallback;
  return isAbsolute(value) ? value : resolve(root, value);
}

export function canonicalPath(value) {
  let directory = resolve(value);
  const missing = [];

  while (true) {
    try {
      return join(realpathSync(directory), ...missing);
    } catch (error) {
      const parent = dirname(directory);
      if (error.code !== "ENOENT" || parent === directory) throw error;
      missing.unshift(basename(directory));
      directory = parent;
    }
  }
}

export function isInside(directory, candidate) {
  const location = relative(directory, candidate);
  return location === "" || (!isAbsolute(location) && location !== ".." && !location.startsWith(".." + sep));
}

export function pathsOverlap(left, right) {
  return isInside(left, right) || isInside(right, left);
}

export const dataDirectory = canonicalPath(storagePath("DATA_DIR", "data"));
export const uploadsDirectory = canonicalPath(storagePath("UPLOADS_DIR", "uploads"));

if (pathsOverlap(dataDirectory, uploadsDirectory)) {
  throw new Error("DATA_DIR and UPLOADS_DIR must be separate directories");
}

// Origins
export function getAllowedOrigins() {
  const value = process.env.CORS_ALLOWED_ORIGINS;
  const isProduction = process.env.NODE_ENV === "production";
  const list = value === undefined && !isProduction
    ? "http://localhost:3000,http://127.0.0.1:3000"
    : value || "";
  const origins = new Set();

  for (const item of list.split(",")) {
    const origin = item.trim();
    if (!origin) continue;

    try {
      const url = new URL(origin);
      if (!["http:", "https:"].includes(url.protocol) || origin !== url.origin) {
        throw new Error("Invalid origin");
      }
      origins.add(origin);
    } catch {
      throw new Error("CORS_ALLOWED_ORIGINS must contain HTTP(S) origins without paths");
    }
  }

  if (isProduction && origins.size === 0) {
    throw new Error("CORS_ALLOWED_ORIGINS is required in production");
  }

  return origins;
}

// Server
export function getServerPort() {
  const port = Number(process.env.PORT ?? 4000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer from 1 to 65535");
  }

  const secret = process.env.JWT_SECRET;
  if (!secret?.trim()) {
    throw new Error("JWT_SECRET is required");
  }

  if (process.env.NODE_ENV === "production" &&
      (Buffer.byteLength(secret.trim()) < 32 || /^your[_-]/i.test(secret.trim()))) {
    throw new Error("Use a randomly generated JWT_SECRET of at least 32 bytes in production");
  }

  return port;
}

