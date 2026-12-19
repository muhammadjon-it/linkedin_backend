// Imports
import { randomUUID } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { uploadsDirectory } from "../config.js";
import { saveData } from "./db.js";

export { uploadsDirectory };
const photoPath = /^\/uploads\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(jpg|png|webp)$/;

// Write
export async function saveProfilePhoto(photo) {
  await mkdir(uploadsDirectory, { recursive: true });
  const name = randomUUID() + "." + photo.extension;
  const path = join(uploadsDirectory, name);

  try {
    await writeFile(path, photo.buffer, { flag: "wx" });
  } catch (error) {
    if (error.code !== "EEXIST") {
      await rm(path, { force: true }).catch(() => {});
    }

    throw error;
  }

  return "/uploads/" + name;
}

// Cleanup
function usesPhoto(value, path) {
  if (value === path) {
    return true;
  }

  if (typeof value !== "string") {
    return false;
  }

  try {
    const url = new URL(value);
    return (url.protocol === "http:" || url.protocol === "https:") && decodeURIComponent(url.pathname) === path;
  } catch {
    return false;
  }
}

export async function removeUnusedProfilePhotos(paths) {
  const photos = [...new Set(paths.filter((path) => photoPath.test(path)))];

  if (photos.length === 0) {
    return;
  }

  try {
    await saveData("users", async (users) => {
      const unused = photos.filter(
        (path) => !users.some((user) => usesPhoto(user.avatarUrl, path) || usesPhoto(user.coverUrl, path)),
      );

      await Promise.all(unused.map((path) =>
        rm(join(uploadsDirectory, path.slice("/uploads/".length)), { force: true }),
      ));
      return false;
    });
  } catch (error) {
    console.error("Profile photo cleanup failed:", error.code || error.name);
  }
}
