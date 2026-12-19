import { randomUUID } from "node:crypto";
import { saveData } from "./db.js";

const types = ["like", "comment", "request", "accepted"];

// Notification
export async function createNotification({ userId, type, fromUserId, postId, eventKey }) {
  if (!types.includes(type) || !userId || !fromUserId) {
    throw new Error("Invalid notification data");
  }

  const notification = {
    id: randomUUID(),
    userId,
    type,
    fromUserId,
    read: false,
    createdAt: new Date().toISOString(),
  };

  if (postId !== undefined) notification.postId = postId;
  if (eventKey) notification.eventKey = eventKey;

  let result = notification;
  await saveData("notifications", (data) => {
    const existing = eventKey && data.find((item) =>
      item.userId === userId && (
        item.eventKey === eventKey ||
        (!item.eventKey && type === "like" && item.type === type &&
         item.fromUserId === fromUserId && item.postId === postId)
      )
    );
    if (existing) {
      result = existing;
      return false;
    }
    data.push(notification);
  });

  return result;
}

// Side effect
export async function notifyAfterSave(event, warning) {
  try {
    await createNotification(event);
    return {};
  } catch (error) {
    console.error("Notification write failed:", error.code || error.name);
    return { warning };
  }
}
