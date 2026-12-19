import { randomUUID } from "node:crypto";
import { mkdir, open, readFile, readdir, rename, rmdir, unlink } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout } from "node:timers/promises";
import { dataDirectory } from "../config.js";

export const dataFiles = [
  "users", "posts", "comments", "connections",
  "jobs", "applications", "messages", "notifications", "searchHistory",
];

function getFile(name, suffix = "") {
  if (!dataFiles.includes(name)) {
    throw new Error("Unknown data file");
  }

  return join(dataDirectory, name + ".json" + suffix);
}

// Read
export async function readData(name) {
  let text;
  try {
    text = await readFile(getFile(name), "utf8");
  } catch (error) {
    if (name === "searchHistory" && error.code === "ENOENT") return [];
    throw error;
  }

  try {
    const data = JSON.parse(text);
    if (Array.isArray(data)) return data;
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
  }

  const error = new Error("Invalid data file");
  error.code = "DATA_INVALID";
  throw error;
}

// Lock
async function lockFile(lock, owner) {
  const deadline = Date.now() + 5000;

  while (Date.now() < deadline) {
    try {
      await mkdir(lock);
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      await setTimeout(25);
      continue;
    }

    try {
      const marker = await open(join(lock, owner), "wx");
      await marker.close();
      return;
    } catch (error) {
      await unlink(join(lock, owner)).catch(() => {});
      await rmdir(lock).catch(() => {});
      throw error;
    }
  }

  const error = new Error("Data file is busy");
  error.status = 503;
  throw error;
}

async function releaseLock(lock, owner) {
  await unlink(join(lock, owner));
  await rmdir(lock);
}

// Replace
async function replaceFile(temp, file) {
  for (const delay of [20, 40, 80, 160]) {
    try {
      await rename(temp, file);
      return;
    } catch (error) {
      if (process.platform !== "win32" || !["EPERM", "EBUSY", "EACCES"].includes(error.code)) {
        throw error;
      }
    }

    await setTimeout(delay);
  }

  await rename(temp, file);
}

// Write
export async function saveData(name, changeData) {
  const file = getFile(name);
  const lock = getFile(name, ".lock");
  const id = randomUUID();
  const owner = process.pid + "-" + id + ".owner";
  const temp = getFile(name, "." + id + ".tmp");

  await mkdir(dataDirectory, { recursive: true });
  await lockFile(lock, owner);

  try {
    const data = await readData(name);
    const result = await changeData(data);
    if (result === false) return false;

    const handle = await open(temp, "wx", 0o600);
    try {
      await handle.writeFile(JSON.stringify(data, null, 2) + "\n", "utf8");
      await handle.sync();
    } finally {
      await handle.close();
    }

    await replaceFile(temp, file);
    return result;
  } catch (error) {
    await unlink(temp).catch(() => {});
    throw error;
  } finally {
    await releaseLock(lock, owner).catch((error) => {
      console.error("Data lock release failed:", error.code || error.name);
    });
  }
}

function ownerHasExited(pid) {
  try {
    process.kill(pid, 0);
    return false;
  } catch (error) {
    return error.code === "ESRCH";
  }
}

// Recovery
export async function recoverStaleLocks() {
  const result = { recovered: [], skipped: [] };

  for (const name of dataFiles) {
    const lock = getFile(name, ".lock");
    let owners;

    try {
      owners = await readdir(lock, { withFileTypes: true });
    } catch (error) {
      if (error.code === "ENOENT") continue;
      throw error;
    }

    const owner = owners[0];
    const match = owner?.isFile() && /^(\d+)-[a-f0-9-]{36}\.owner$/.exec(owner.name);
    const pid = match ? Number(match[1]) : 0;
    if (owners.length !== 1 || !Number.isInteger(pid) || pid < 1 || !ownerHasExited(pid)) {
      result.skipped.push(name);
      continue;
    }

    await readData(name);
    try {
      await releaseLock(lock, owner.name);
      result.recovered.push(name);
    } catch (error) {
      if (error.code !== "ENOENT" && error.code !== "ENOTEMPTY") throw error;
      result.skipped.push(name);
    }
  }

  return result;
}
