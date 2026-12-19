import { randomUUID } from "node:crypto";
import { readData, saveData } from "../utils/db.js";

async function getAccountUsers(userId) {
  const users = await readData("users");
  return users.some((user) => user.id === userId) ? users : null;
}

function cleanQuery(value) {
  return typeof value === "string" ? value.normalize("NFC").trim().replace(/\s+/g, " ") : "";
}

function publicEntry(item, targetUser) {
  return {
    id: item.id,
    query: item.query,
    createdAt: item.createdAt,
    targetUser: targetUser ? {
      id: targetUser.id,
      firstName: targetUser.firstName,
      lastName: targetUser.lastName,
      avatarUrl: targetUser.avatarUrl,
    } : null,
  };
}

export async function getHistory(req, res) {
  const users = await getAccountUsers(req.userId);
  if (!users) {
    return res.status(401).json({ message: "Invalid token" });
  }

  const history = await readData("searchHistory");
  const items = history.filter((item) => item.userId === req.userId).slice(0, 20);
  return res.set("Cache-Control", "private, no-store").json({
    history: items.map((item) => publicEntry(item, users.find((user) => user.id === item.targetUserId))),
  });
}

export async function saveHistoryItem(req, res) {
  const body = req.body;
  if (!body || typeof body !== "object" || Array.isArray(body) ||
      Object.keys(body).some((key) => key !== "query" && key !== "targetUserId")) {
    return res.status(400).json({ message: "Invalid history entry" });
  }

  const query = cleanQuery(body.query);
  const targetUserId = body.targetUserId;
  if (!query || query.length > 200 ||
      (targetUserId !== undefined && (typeof targetUserId !== "string" || !targetUserId.trim() || targetUserId.length > 128))) {
    return res.status(400).json({ message: "Invalid search query or profile" });
  }

  const users = await getAccountUsers(req.userId);
  if (!users) {
    return res.status(401).json({ message: "Invalid token" });
  }

  const target = targetUserId === undefined ? undefined : users.find((user) => user.id === targetUserId);
  if (targetUserId !== undefined && !target) {
    return res.status(404).json({ message: "Profile not found" });
  }

  const entry = await saveData("searchHistory", (history) => {
    const duplicateIndex = history.findIndex((item) => item.userId === req.userId && (
      target ? item.targetUserId === target.id : !item.targetUserId && cleanQuery(item.query).toLowerCase() === query.toLowerCase()
    ));
    const previous = duplicateIndex >= 0 ? history.splice(duplicateIndex, 1)[0] : null;
    const item = {
      id: previous?.id ?? randomUUID(),
      userId: req.userId,
      query,
      targetUserId: target?.id,
      createdAt: new Date().toISOString(),
    };
    history.unshift(item);

    let count = 0;
    for (let index = 0; index < history.length; index++) {
      if (history[index].userId === req.userId && ++count > 20) {
        history.splice(index, 1);
        index--;
      }
    }

    return item;
  });

  return res.status(201).set("Cache-Control", "private, no-store").json({ entry: publicEntry(entry, target) });
}

export async function removeHistoryItem(req, res) {
  if (!await getAccountUsers(req.userId)) {
    return res.status(401).json({ message: "Invalid token" });
  }

  const removed = await saveData("searchHistory", (history) => {
    const index = history.findIndex((item) => item.userId === req.userId && item.id === req.params.id);
    if (index < 0) return false;

    history.splice(index, 1);
    return true;
  });

  if (!removed) {
    return res.status(404).json({ message: "History entry not found" });
  }

  return res.status(204).end();
}

export async function clearHistory(req, res) {
  if (!await getAccountUsers(req.userId)) {
    return res.status(401).json({ message: "Invalid token" });
  }

  await saveData("searchHistory", (history) => {
    let removed = false;
    for (let index = history.length - 1; index >= 0; index--) {
      if (history[index].userId === req.userId) {
        history.splice(index, 1);
        removed = true;
      }
    }

    return removed;
  });

  return res.status(204).end();
}
