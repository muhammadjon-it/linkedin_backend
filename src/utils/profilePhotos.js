// Imports
import { randomUUID } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { readData } from "./db.js";

export const uploadsDirectory = fileURLToPath(new URL("../../uploads/", import.meta.url));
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
export async function removeUnusedProfilePhotos(paths) {
  const photos = [...new Set(paths.filter((path) => photoPath.test(path)))];

  if (photos.length === 0) {
    return;
  }

  try {
    const users = await readData("users");
    const unused = photos.filter(
      (path) => !users.some((user) => user.avatarUrl === path || user.coverUrl === path),
    );

    await Promise.all(unused.map((path) =>
      rm(join(uploadsDirectory, path.slice("/uploads/".length)), { force: true }),
    ));
  } catch (error) {
    console.error("Profile photo cleanup failed:", error.code || error.name);
  }
}
