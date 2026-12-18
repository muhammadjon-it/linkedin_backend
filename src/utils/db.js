import { mkdir, readFile, rename, rm, rmdir, writeFile } from 'node:fs/promises';
import { setTimeout } from 'node:timers/promises';

const dataDir = new URL('../../data/', import.meta.url);
const files = [
  'users', 'posts', 'comments', 'connections',
  'jobs', 'applications', 'messages', 'notifications',
];

function getFile(name, suffix = '') {
  if (!files.includes(name)) {
    throw new Error('Unknown data file');
  }

  return new URL(`${name}.json${suffix}`, dataDir);
}

// Read
export async function readData(name) {
  const text = await readFile(getFile(name), 'utf8');
  const data = JSON.parse(text);

  if (!Array.isArray(data)) {
    throw new Error('Invalid data file');
  }

  return data;
}

// Lock
async function lockFile(lock) {
  const deadline = Date.now() + 5000;

  while (Date.now() < deadline) {
    try {
      await mkdir(lock);
      return;
    } catch (error) {
      if (error.code !== 'EEXIST') {
        throw error;
      }
    }

    await setTimeout(25);
  }

  const error = new Error('Data file is busy');
  error.status = 503;
  throw error;
}

// Write
export async function saveData(name, changeData) {
  const file = getFile(name);
  const lock = getFile(name, '.lock');
  const temp = getFile(name, '.tmp');

  await lockFile(lock);

  try {
    const data = await readData(name);
    const result = await changeData(data);

    if (result === false) {
      return false;
    }

    await writeFile(temp, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
    await rename(temp, file);
    return result;
  } catch (error) {
    await rm(temp, { force: true }).catch(() => {});
    throw error;
  } finally {
    await rmdir(lock);
  }
}
