// Imports
import { open } from "node:fs/promises";

const mp4Brands = new Set([
  "isom", "iso2", "iso3", "iso4", "iso5", "iso6", "iso7", "iso8", "iso9",
  "mp41", "mp42", "avc1", "av01", "mp4v", "M4V ", "dash", "MSNV", "cmfc", "cmfs",
]);

const invalidVideo = new Error("Invalid video container");

// Read
async function readBytes(file, offset, length) {
  const buffer = Buffer.alloc(length);
  let total = 0;
  while (total < length) {
    const { bytesRead } = await file.read(buffer, total, length - total, offset + total);
    if (bytesRead === 0) throw invalidVideo;
    total += bytesRead;
  }
  return buffer;
}

function nextElement(state) {
  state.signal?.throwIfAborted();
  state.remaining -= 1;
  if (state.remaining < 0) throw invalidVideo;
}

// MP4
async function readBox(file, at, end, state) {
  nextElement(state);
  if (end - at < 8) throw invalidVideo;
  const header = await readBytes(file, at, 8);
  const type = header.toString("latin1", 4, 8);
  let size = header.readUInt32BE();
  let headerSize = 8;

  if (size === 1) {
    headerSize = 16;
    if (end - at < headerSize) throw invalidVideo;
    const extended = (await readBytes(file, at + 8, 8)).readBigUInt64BE();
    if (extended > BigInt(end - at)) throw invalidVideo;
    size = Number(extended);
  } else if (size === 0) {
    size = end - at;
  }

  if (size < headerSize || size > end - at) throw invalidVideo;
  return { type, start: at + headerSize, end: at + size };
}

async function hasMp4VideoTrack(file, container, state) {
  let foundVideo = false;
  for (let at = container.start; at < container.end;) {
    const track = await readBox(file, at, container.end, state);
    at = track.end;
    if (track.type !== "trak") continue;

    for (let position = track.start; position < track.end;) {
      const media = await readBox(file, position, track.end, state);
      position = media.end;
      if (media.type !== "mdia") continue;

      for (let child = media.start; child < media.end;) {
        const box = await readBox(file, child, media.end, state);
        child = box.end;
        if (box.type === "hdlr" && box.end - box.start >= 24) {
          const handler = await readBytes(file, box.start, 12);
          if (handler[0] === 0 && handler.toString("latin1", 8, 12) === "vide") foundVideo = true;
        }
      }
    }
  }
  return foundVideo;
}

async function isMp4(file, length, state) {
  let hasBrand = false;
  let hasVideo = false;
  let hasData = false;

  for (let at = 0; at < length;) {
    const box = await readBox(file, at, length, state);
    at = box.end;
    if (box.type === "ftyp") {
      const size = box.end - box.start;
      if (size < 8 || size > 1024 || size % 4 !== 0) return false;
      const brands = await readBytes(file, box.start, size);
      for (let position = 0; position < size; position += 4) {
        if (position !== 4 && mp4Brands.has(brands.toString("latin1", position, position + 4))) hasBrand = true;
      }
    } else if (box.type === "moov") {
      if (await hasMp4VideoTrack(file, box, state)) hasVideo = true;
    } else if (box.type === "mdat" && box.end > box.start) {
      hasData = true;
    }
  }

  return hasBrand && hasVideo && hasData;
}

// WebM
async function readVint(file, at, end, isId) {
  if (at >= end) throw invalidVideo;
  const first = (await readBytes(file, at, 1))[0];
  let width = 1;
  let marker = 128;
  while (marker && !(first & marker)) {
    marker >>= 1;
    width += 1;
  }

  if (!marker || width > (isId ? 4 : 8) || width > end - at) throw invalidVideo;
  const rest = width === 1 ? [] : await readBytes(file, at + 1, width - 1);
  let value = BigInt(isId ? first : first & (marker - 1));
  for (const byte of rest) value = value * 256n + BigInt(byte);
  const unknown = !isId && value === (1n << BigInt(width * 7)) - 1n;
  return { value, width, unknown };
}

async function readWebmElement(file, at, end, state) {
  nextElement(state);
  const id = await readVint(file, at, end, true);
  const size = await readVint(file, at + id.width, end, false);
  const start = at + id.width + size.width;
  const type = Number(id.value);
  if (size.unknown) {
    if (type !== 0x18538067 && type !== 0x1f43b675) throw invalidVideo;
    return { type, start, end };
  }
  if (size.value > BigInt(end - start)) throw invalidVideo;
  return { type, start, end: start + Number(size.value) };
}

async function hasWebmDocType(file, header, state) {
  for (let at = header.start; at < header.end;) {
    const part = await readWebmElement(file, at, header.end, state);
    at = part.end;
    if (part.type === 0x4282) {
      if (part.end - part.start !== 4) return false;
      return (await readBytes(file, part.start, 4)).toString("latin1") === "webm";
    }
  }
  return false;
}

async function hasWebmVideoTrack(file, tracks, state) {
  let foundVideo = false;
  const videoCodecs = ["V_VP8", "V_VP9", "V_AV1"];

  for (let at = tracks.start; at < tracks.end;) {
    const entry = await readWebmElement(file, at, tracks.end, state);
    at = entry.end;
    if (entry.type !== 0xae) continue;
    let videoType = false;
    let videoCodec = false;

    for (let position = entry.start; position < entry.end;) {
      const field = await readWebmElement(file, position, entry.end, state);
      position = field.end;
      const size = field.end - field.start;
      if (field.type === 0x83 && size > 0 && size <= 8) {
        const value = await readBytes(file, field.start, size);
        videoType = value[size - 1] === 1 && value.subarray(0, -1).every((byte) => byte === 0);
      } else if (field.type === 0x86 && size === 5) {
        const codec = (await readBytes(file, field.start, size)).toString("latin1");
        videoCodec = videoCodecs.includes(codec);
      }
    }

    if (videoType && videoCodec) foundVideo = true;
  }
  return foundVideo;
}

async function hasWebmVideo(file, segment, state) {
  let hasVideo = false;
  let hasData = false;
  for (let at = segment.start; at < segment.end;) {
    const part = await readWebmElement(file, at, segment.end, state);
    at = part.end;
    if (part.type === 0x1654ae6b && await hasWebmVideoTrack(file, part, state)) hasVideo = true;
    if (part.type === 0x1f43b675 && part.end > part.start) hasData = true;
  }
  return hasVideo && hasData;
}

async function isWebm(file, length, state) {
  const header = await readWebmElement(file, 0, length, state);
  if (header.type !== 0x1a45dfa3 || !await hasWebmDocType(file, header, state)) return false;

  for (let at = header.end; at < length;) {
    const element = await readWebmElement(file, at, length, state);
    at = element.end;
    if (element.type === 0x18538067) return hasWebmVideo(file, element, state);
  }
  return false;
}

// Validation
export async function isValidVideo(path, mimeType, maxSize, signal) {
  const file = await open(path, "r");
  try {
    const { size } = await file.stat();
    if (size < 8 || size > maxSize) return false;
    const state = { remaining: 4096, signal };
    if (mimeType === "video/mp4") return await isMp4(file, size, state);
    if (mimeType === "video/webm") return await isWebm(file, size, state);
    return false;
  } catch (error) {
    if (error === invalidVideo) return false;
    throw error;
  } finally {
    await file.close();
  }
}
