// Imports
import { lstat, mkdir, mkdtemp, readFile, realpath, rename, rm } from "node:fs/promises";
import { basename, dirname, extname, join } from "node:path";
import { uploadsDirectory } from "../config.js";
import { getImageExtension } from "./imageValidation.js";
import { isValidVideo } from "./videoValidation.js";

const MiB = 1024 * 1024;
export const imageLimit = 5 * MiB;
export const videoLimit = 50 * MiB;
export const uploadLimit = videoLimit + 256 * 1024;

const formats = {
  "image/jpeg": { type: "image", extension: "jpg", accepted: [".jpg", ".jpeg"] },
  "image/png": { type: "image", extension: "png", accepted: [".png"] },
  "image/webp": { type: "image", extension: "webp", accepted: [".webp"] },
  "video/mp4": { type: "video", extension: "mp4", accepted: [".mp4"] },
  "video/webm": { type: "video", extension: "webm", accepted: [".webm"] },
};
const uuid = "[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}";
const managedPath = new RegExp("^/uploads/posts/(" + uuid + "\\.(jpg|png|webp|mp4|webm))$");
export const stagingDirectoryName = /^\.post-stage-[A-Za-z0-9]{6}$/;
const postsDirectory = join(uploadsDirectory, "posts");

export function postMediaError(status, message) {
  const error = new Error(message);
  error.postMediaStatus = status;
  return error;
}

// Storage
async function checkDirectory(path) {
  const item = await lstat(path);
  if (!item.isDirectory() || await realpath(path) !== path) {
    throw new Error("Invalid upload directory");
  }
}

export async function createPostMediaStage() {
  await mkdir(uploadsDirectory, { recursive: true, mode: 0o700 });
  await checkDirectory(uploadsDirectory);
  return mkdtemp(join(uploadsDirectory, ".post-stage-"));
}

export async function cleanPostMediaStage(path) {
  if (!path || dirname(path) !== uploadsDirectory || !stagingDirectoryName.test(basename(path))) return;

  try {
    await rm(path, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 });
  } catch (error) {
    console.error("Post upload staging cleanup failed:", error.code || error.name);
  }
}

// Validation
export function getPostMediaFormat(file) {
  const format = Object.hasOwn(formats, file.mimetype) ? formats[file.mimetype] : undefined;
  const extension = extname(file.originalname).toLowerCase();
  if (!format || !format.accepted.includes(extension)) return undefined;
  return format;
}

export async function validatePostMedia(files, type, signal) {
  let size = 0;
  const media = [];

  for (const file of files) {
    signal.throwIfAborted();
    const format = getPostMediaFormat(file);
    if (!format || format.type !== type) throw postMediaError(415, "Choose supported files of the same media type");
    const maxSize = type === "image" ? imageLimit : videoLimit;
    size += file.size;
    if (file.size > maxSize || size > videoLimit) throw postMediaError(413, "Post media is too large");

    const stats = await lstat(file.path);
    if (!stats.isFile() || stats.size !== file.size) throw new Error("Post media changed during upload");
    const valid = type === "image"
      ? getImageExtension(file.mimetype, await readFile(file.path, { signal })) === format.extension
      : await isValidVideo(file.path, file.mimetype, videoLimit, signal);
    if (!valid) throw postMediaError(415, "The file does not match its image or video format");

    media.push({
      id: file.filename,
      type,
      mimeType: file.mimetype,
      size: file.size,
      path: file.path,
      extension: format.extension,
    });
  }

  return media;
}

// Publish
export async function publishPostMedia(staged) {
  if (!staged?.length) return [];
  const media = [];
  await checkDirectory(uploadsDirectory);
  await mkdir(postsDirectory, { recursive: true, mode: 0o700 });
  await checkDirectory(postsDirectory);

  try {
    for (const file of staged) {
      const name = file.id + "." + file.extension;
      await rename(file.path, join(postsDirectory, name));
      media.push({
        id: file.id,
        type: file.type,
        url: "/uploads/posts/" + name,
        mimeType: file.mimeType,
        size: file.size,
      });
    }
  } catch (error) {
    await removePostMedia(media);
    throw error;
  }

  return media;
}

// Cleanup
export async function removePostMedia(media = []) {
  const names = new Set();
  for (const file of media) {
    const match = typeof file?.url === "string" && managedPath.exec(file.url);
    if (match) names.add(match[1]);
  }
  if (names.size === 0) return;

  try {
    await checkDirectory(uploadsDirectory);
    await checkDirectory(postsDirectory);
  } catch (error) {
    if (error.code !== "ENOENT") console.error("Post media cleanup failed:", error.code || error.name);
    return;
  }

  for (const name of names) {
    try {
      await rm(join(postsDirectory, name), { force: true });
    } catch (error) {
      console.error("Post media cleanup failed:", error.code || error.name);
    }
  }
}
