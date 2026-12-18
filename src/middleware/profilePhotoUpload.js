// Imports
import { crc32 } from "node:zlib";
import multer from "multer";

const maxFileSize = 5 * 1024 * 1024;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxFileSize + 1, files: 2, fields: 0 },
}).fields([
  { name: "avatar", maxCount: 1 },
  { name: "cover", maxCount: 1 },
]);

const jpegFrames = [
  0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7,
  0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
];
const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const pngDepths = {
  0: [1, 2, 4, 8, 16],
  2: [8, 16],
  3: [1, 2, 4, 8],
  4: [8, 16],
  6: [8, 16],
};

// JPEG
function isJpeg(buffer) {
  if (buffer.length < 4 || buffer.readUInt16BE(0) !== 0xffd8) {
    return false;
  }

  let offset = 2;
  let hasFrame = false;
  let hasScan = false;
  let inScan = false;
  let scanBytes = 0;

  while (offset < buffer.length) {
    if (inScan) {
      const markerOffset = buffer.indexOf(0xff, offset);

      if (markerOffset === -1) return false;
      scanBytes += markerOffset - offset;
      offset = markerOffset;
    } else if (buffer[offset] !== 0xff) {
      return false;
    }

    while (buffer[offset] === 0xff) offset++;
    const marker = buffer[offset++];

    if (inScan && marker === 0) {
      scanBytes++;
      continue;
    }
    if (inScan && marker >= 0xd0 && marker <= 0xd7) continue;

    if (inScan) {
      if (scanBytes === 0) return false;
      hasScan = true;
      inScan = false;
    }

    if (marker === 0xd9) return hasScan && offset === buffer.length;
    if (marker === 0x01) continue;
    if (marker < 0xc0 || (marker >= 0xd0 && marker <= 0xd8) || offset + 2 > buffer.length) {
      return false;
    }

    const size = buffer.readUInt16BE(offset);
    if (size < 2 || offset + size > buffer.length) return false;

    if (jpegFrames.includes(marker)) {
      if (size < 11 || size !== 8 + 3 * buffer[offset + 7]) return false;
      if (buffer.readUInt16BE(offset + 3) === 0 || buffer.readUInt16BE(offset + 5) === 0) {
        return false;
      }
      hasFrame = true;
    }

    if (marker === 0xda) {
      if (!hasFrame || size < 8 || size !== 6 + 2 * buffer[offset + 2]) return false;
      inScan = true;
      scanBytes = 0;
    }

    offset += size;
  }

  return false;
}

// PNG
function isPng(buffer) {
  if (!buffer.subarray(0, pngSignature.length).equals(pngSignature)) return false;

  let offset = pngSignature.length;
  let imageBytes = 0;

  while (offset + 12 <= buffer.length) {
    const size = buffer.readUInt32BE(offset);
    const type = buffer.toString("latin1", offset + 4, offset + 8);
    const start = offset + 8;
    const end = start + size;

    if (end + 4 > buffer.length || !/^[A-Za-z]{4}$/.test(type)) return false;
    if (crc32(buffer.subarray(offset + 4, end)) !== buffer.readUInt32BE(end)) return false;

    if (offset === pngSignature.length) {
      if (type !== "IHDR" || size !== 13) return false;

      const width = buffer.readUInt32BE(start);
      const height = buffer.readUInt32BE(start + 4);
      const depth = buffer[start + 8];
      const color = buffer[start + 9];

      if (width === 0 || height === 0 || width > 0x7fffffff || height > 0x7fffffff) {
        return false;
      }
      if (!pngDepths[color]?.includes(depth) || buffer[start + 10] !== 0 ||
          buffer[start + 11] !== 0 || buffer[start + 12] > 1) {
        return false;
      }
    } else if (type === "IHDR") {
      return false;
    }

    if (type === "IDAT") imageBytes += size;
    if (type === "IEND") return imageBytes > 0 && size === 0 && end + 4 === buffer.length;
    offset = end + 4;
  }

  return false;
}

// WebP
function isWebpImage(buffer, type, start, size) {
  if (type === "VP8L") {
    return size > 5 && buffer[start] === 0x2f && buffer.readUInt32LE(start + 1) >>> 29 === 0;
  }

  if (size <= 10 || (buffer[start] & 1) !== 0 ||
      buffer.readUIntBE(start + 3, 3) !== 0x9d012a) {
    return false;
  }

  const partitionSize = buffer.readUIntLE(start, 3) >>> 5;
  const width = buffer.readUInt16LE(start + 6) & 0x3fff;
  const height = buffer.readUInt16LE(start + 8) & 0x3fff;
  return partitionSize > 0 && partitionSize <= size - 10 && width > 0 && height > 0;
}

function readWebpChunks(buffer, offset, end, check) {
  while (offset + 8 <= end) {
    const type = buffer.toString("latin1", offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    const start = offset + 8;
    offset = start + size + (size % 2);

    if (offset > end || !check(type, start, size)) return false;
  }

  return offset === end;
}

function isWebp(buffer) {
  if (buffer.length < 20 || buffer.toString("latin1", 0, 4) !== "RIFF" ||
      buffer.toString("latin1", 8, 12) !== "WEBP" || buffer.readUInt32LE(4) + 8 !== buffer.length) {
    return false;
  }

  let animated = false;
  let hasAnimation = false;
  let hasImage = false;

  const valid = readWebpChunks(buffer, 12, buffer.length, (type, start, size) => {
    if (type === "VP8X") {
      if (start !== 20 || size !== 10) return false;
      animated = (buffer[start] & 0x02) !== 0;
    } else if (type === "ANIM") {
      if (!animated || hasAnimation || size !== 6) return false;
      hasAnimation = true;
    } else if (type === "ANMF") {
      if (!hasAnimation || size <= 16) return false;

      let hasFrame = false;
      const validFrame = readWebpChunks(buffer, start + 16, start + size, (chunk, frameStart, frameSize) => {
        if (chunk !== "VP8 " && chunk !== "VP8L") return true;
        if (hasFrame || !isWebpImage(buffer, chunk, frameStart, frameSize)) return false;
        hasFrame = true;
        return true;
      });

      if (!validFrame || !hasFrame) return false;
      hasImage = true;
    } else if (type === "VP8 " || type === "VP8L") {
      if (animated || hasImage || !isWebpImage(buffer, type, start, size)) return false;
      hasImage = true;
    }

    return true;
  });

  return valid && hasImage;
}

// Type
function getExtension(file) {
  if (file.mimetype === "image/jpeg" && isJpeg(file.buffer)) return "jpg";
  if (file.mimetype === "image/png" && isPng(file.buffer)) return "png";
  if (file.mimetype === "image/webp" && isWebp(file.buffer)) return "webp";
  return "";
}

// Upload
export default function parseProfilePhotos(req, res, next) {
  if (!req.is("multipart/form-data")) return next();

  upload(req, res, (error) => {
    if (error) {
      if (error instanceof multer.MulterError) {
        if (error.code === "LIMIT_FILE_SIZE") {
          return res.status(413).json({ message: "Each photo must be 5 MB or smaller" });
        }
        return res.status(400).json({ message: "Upload one avatar or cover photo per field, without other fields" });
      }

      if (["Multipart: Boundary not found", "Unexpected end of form",
        "Unexpected end of file", "Malformed part header"].includes(error.message)) {
        return res.status(400).json({ message: "Invalid photo upload" });
      }

      return next(error);
    }

    const files = Object.values(req.files ?? {}).flat();
    if (files.length === 0) return res.status(400).json({ message: "Choose a photo to upload" });

    const photos = [];

    for (const file of files) {
      if (file.size > maxFileSize) {
        return res.status(413).json({ message: "Each photo must be 5 MB or smaller" });
      }

      const extension = getExtension(file);
      if (!extension) {
        return res.status(415).json({ message: "Choose a valid JPG, PNG, or WEBP image" });
      }

      photos.push({ fieldName: file.fieldname, buffer: file.buffer, extension });
    }

    req.profilePhotos = photos;
    return next();
  });
}
