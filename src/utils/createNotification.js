import { randomUUID } from "node:crypto";
import { readData, saveData } from "./db.js";

const types = ["like", "comment", "request", "accepted", "message", "repost"];

// Notification
export async function createNotification({ userId, type, fromUserId, postId, eventKey, messageId, conversationId }) {
  if (!types.includes(type) || !userId || !fromUserId) {
    throw new Error("Invalid notification data");
  }

  const isMessage = type === "message";
  if (isMessage && (!messageId || !conversationId || userId === fromUserId)) {
    throw new Error("Invalid message notification data");
  }

  const key = isMessage ? `message:${messageId}` : eventKey;

  const notification = {
    id: randomUUID(),
    userId,
    type,
    fromUserId,
    read: false,
    createdAt: new Date().toISOString(),
  };

  if (postId !== undefined) notification.postId = postId;
  if (key) notification.eventKey = key;
  if (isMessage) {
    notification.messageId = messageId;
    notification.conversationId = conversationId;
  }

  let result = notification;
  await saveData("notifications", async (data) => {
    const existing = key && data.find((item) =>
      item.userId === userId && (
        item.eventKey === key ||
        (!item.eventKey && type === "like" && item.type === type &&
         item.fromUserId === fromUserId && item.postId === postId)
      )
    );
    if (existing) {
      result = existing;
      return false;
    }

    // A chat read can commit before the notification is created.
    if (isMessage) {
      const messages = await readData("messages");
      const message = messages.find((item) =>
        item.id === messageId && item.senderId === fromUserId && item.receiverId === userId
      );
      if (!message) throw new Error("Message for notification not found");
      notification.read = Boolean(message.read);
      notification.createdAt = message.createdAt;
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
