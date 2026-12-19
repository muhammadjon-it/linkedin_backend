
import "dotenv/config";
import { copyFile, mkdir, readdir, readFile, realpath, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { canonicalPath, dataDirectory, isInside, pathsOverlap, uploadsDirectory } from "./config.js";
import { dataFiles, recoverStaleLocks } from "./utils/db.js";
import { stagingDirectoryName } from "./utils/postMedia.js";

// Data
async function copyData(source, target) {
  const files = await readdir(source, { withFileTypes: true });

  for (const name of dataFiles) {
    const file = name + ".json";
    const item = files.find((entry) => entry.name === file);
    if (!item && name === "searchHistory") continue;
    if (!item?.isFile()) throw new Error("Missing regular data file: " + name);

    const raw = await readFile(join(source, file), "utf8");
    if (!Array.isArray(JSON.parse(raw))) throw new Error("Invalid data file: " + name);
    await writeFile(join(target, file), raw, { flag: "wx", mode: 0o600 });
  }
}

// Uploads
async function copyUploads(source, target) {
  let files;
  try {
    files = await readdir(source, { withFileTypes: true });
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return;
  }

  for (const file of files) {
    if (file.isDirectory() && stagingDirectoryName.test(file.name)) continue;
    if (file.isDirectory() && file.name === "posts") {
      const posts = join(source, "posts");
      const targetPosts = join(target, "posts");
      await mkdir(targetPosts);
      const media = await readdir(posts, { withFileTypes: true });
      for (const item of media) {
        if (!item.isFile()) throw new Error("Post uploads must contain regular files");
        await copyFile(join(posts, item.name), join(targetPosts, item.name));
      }
      continue;
    }
    if (!file.isFile()) throw new Error("Uploads must contain regular files");
    await copyFile(join(source, file.name), join(target, file.name));
  }
}

// Snapshot
async function makeSnapshot(dataSource, uploadsSource, destination) {
  const target = canonicalPath(destination);
  if ([dataDirectory, uploadsDirectory, dataSource, uploadsSource].some((directory) => pathsOverlap(directory, target))) {
    throw new Error("Choose a destination outside all data and upload directories");
  }

  await mkdir(target, { mode: 0o700 });
  const targetData = join(target, "data");
  const targetUploads = join(target, "uploads");
  await mkdir(targetData);
  await mkdir(targetUploads);
  await copyData(dataSource, targetData);
  await copyUploads(uploadsSource, targetUploads);
  await writeFile(join(target, "manifest.json"), JSON.stringify({ version: 1 }) + "\n", { flag: "wx" });
}

async function main() {
  const args = process.argv.slice(2);
  if (args.at(-1) !== "--offline") throw new Error("Stop all writers before using --offline");

  const [mode, source, target] = args.slice(0, -1);
  if (mode === "backup" && args.length === 3) {
    await makeSnapshot(dataDirectory, uploadsDirectory, source);
    console.log("Backup completed");
  } else if (mode === "restore" && args.length === 4) {
    const snapshot = await realpath(source);
    const manifest = JSON.parse(await readFile(join(snapshot, "manifest.json"), "utf8"));
    if (manifest.version !== 1) throw new Error("Unsupported backup format");
    const data = await realpath(join(snapshot, "data"));
    const uploads = await realpath(join(snapshot, "uploads"));
    if (!isInside(snapshot, data) || !isInside(snapshot, uploads) || pathsOverlap(data, uploads)) {
      throw new Error("Backup paths must stay inside the snapshot");
    }
    await makeSnapshot(data, uploads, target);
    console.log("Restore completed in a new directory");
  } else if (mode === "recover-locks" && args.length === 2) {
    const result = await recoverStaleLocks();
    console.log(JSON.stringify(result));
  } else {
    throw new Error("Use backup DEST, restore SOURCE DEST, or recover-locks with --offline");
  }
}

main().catch((error) => {
  console.error("Storage operation failed:", error.code || error.name);
  process.exitCode = 1;
});
