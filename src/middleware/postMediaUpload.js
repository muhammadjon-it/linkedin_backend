// Imports
import { randomUUID } from "node:crypto";
import { Transform } from "node:stream";
import multer from "multer";
import {
  cleanPostMediaStage, createPostMediaStage, getPostMediaFormat, imageLimit,
  postMediaError, uploadLimit, validatePostMedia, videoLimit,
} from "../utils/postMedia.js";

const maxUploads = 2;
let activeUploads = 0;

const storage = multer.diskStorage({
  destination(req, file, callback) {
    callback(null, req.postMediaStage);
  },
  filename(req, file, callback) {
    callback(null, randomUUID());
  },
  flush: true,
});

function makeParser(type, fileSize, count) {
  return multer({
    storage,
    limits: {
      fileSize,
      files: count,
      fields: 1,
      fieldNameSize: 32,
      fieldSize: 12 * 1024,
      fieldNestingDepth: 0,
      parts: count + 1,
    },
    fileFilter(req, file, callback) {
      const format = getPostMediaFormat(file);
      if (!format || format.type !== type) {
        return callback(postMediaError(415, "Choose images or one MP4 or WebM video"));
      }
      callback(null, true);
    },
  }).array("media", count);
}

const imageUpload = makeParser("image", imageLimit, 10);
const videoUpload = makeParser("video", videoLimit, 1);

// Limits
async function readMultipart(req, res, upload, directory, signal) {
  let bytes = 0;
  const input = new Transform({
    transform(chunk, encoding, callback) {
      bytes += chunk.length;
      if (bytes > uploadLimit) return callback(postMediaError(413, "Post upload is too large"));
      callback(null, chunk);
    },
  });
  input.headers = req.headers;
  input.postMediaStage = directory;
  input.on("error", () => {}); // Guard late stream errors.

  const abort = () => input.destroy(signal.reason);
  const fail = (error) => input.destroy(error);
  signal.addEventListener("abort", abort, { once: true });
  req.once("error", fail);

  try {
    await new Promise((resolve, reject) => {
      upload(input, res, (error) => error ? reject(error) : resolve());
      if (signal.aborted) abort();
      else req.pipe(input);
    });

    req.body = input.body;
    return input.files ?? [];
  } finally {
    signal.removeEventListener("abort", abort);
    req.off("error", fail);
    req.unpipe(input);
    input.destroy();
    if (!req.destroyed && !req.readableEnded) req.resume();
  }
}

// Errors
function handleUploadError(error, res, next) {
  if (error.postMediaStatus) {
    if (error.postMediaStatus === 413) res.set("Connection", "close");
    return res.status(error.postMediaStatus).json({ message: error.message });
  }
  if (error instanceof multer.MulterError) {
    if (error.code === "LIMIT_FILE_SIZE" || error.code === "LIMIT_FIELD_VALUE") {
      return res.status(413).json({ message: "Use up to 5 MiB per image or 50 MiB for a video" });
    }
    return res.status(400).json({ message: "Use up to 10 images or one video in the media field" });
  }
  if (["Multipart: Boundary not found", "Unexpected end of form", "Unexpected end of file",
    "Malformed part header", "Malformed content type"].includes(error.message)) {
    return res.status(400).json({ message: "Invalid post upload" });
  }
  return next(error);
}

// Upload
export default async function parsePostMedia(req, res, next) {
  if (!req.is("multipart/form-data")) return next();

  const type = req.query.mediaType;
  if (type !== "image" && type !== "video") {
    return res.status(400).json({ message: "Choose image or video in mediaType" });
  }
  if (Number(req.headers["content-length"]) > uploadLimit) {
    return res.set("Connection", "close").status(413).json({ message: "Post upload is too large" });
  }
  if (activeUploads >= maxUploads) {
    return res.set({ "Retry-After": "1", Connection: "close" }).status(429).json({
      message: "Uploads are busy. Try again shortly.",
    });
  }

  const controller = new AbortController();
  const abort = () => controller.abort();
  res.once("close", abort);
  activeUploads += 1;
  let directory;
  let handedOff = false;
  let cleanup;

  function finishUpload() {
    if (!cleanup) {
      res.off("close", abort);
      cleanup = cleanPostMediaStage(directory).finally(() => { activeUploads -= 1; });
    }
    return cleanup;
  }

  try {
    directory = await createPostMediaStage();
    if (res.destroyed) return;
    const upload = type === "image" ? imageUpload : videoUpload;
    const files = await readMultipart(req, res, upload, directory, controller.signal);
    controller.signal.throwIfAborted();
    if (files.length === 0) throw postMediaError(400, "Choose a photo or video to upload");

    const body = req.body;
    if (Object.keys(body).some((key) => key !== "text") ||
      (body.text !== undefined && typeof body.text !== "string")) {
      throw postMediaError(400, "Use the text field for the post text");
    }

    req.postMedia = await validatePostMedia(files, type, controller.signal);
    controller.signal.throwIfAborted();
    req.finishPostMedia = finishUpload;
    handedOff = true;
    return next();
  } catch (error) {
    await finishUpload();
    if (!res.destroyed && !controller.signal.aborted) return handleUploadError(error, res, next);
  } finally {
    if (!handedOff) await finishUpload();
  }
}
