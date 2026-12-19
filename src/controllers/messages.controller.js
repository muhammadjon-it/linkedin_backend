// Imports
import { randomUUID } from "node:crypto";
import { readData, saveData } from "../utils/db.js";
import { notifyAfterSave } from "../utils/createNotification.js";

// Helper: safe user info (no email, no passwordHash)
function getUserInfo(user) {
  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    headline: user.headline,
    avatarUrl: user.avatarUrl,
  };
}

// Helper: messages between two users
function getChatMessages(messages, userA, userB) {
  return messages.filter(
    (m) =>
      (m.senderId === userA && m.receiverId === userB) ||
      (m.senderId === userB && m.receiverId === userA)
  );
}

function getConversationId(userA, userB) {
  return [userA, userB].sort().map(encodeURIComponent).join(":");
}

function requestClosed(req, res) {
  return req.aborted || res.destroyed || req.socket?.destroyed;
}

async function markChatNotifications(chat, myId, otherId, conversationId, messagesChanged) {
  const readIds = new Set(chat.filter((item) =>
    item.senderId === otherId && item.receiverId === myId && item.read
  ).map((item) => item.id));

  if (!readIds.size) return false;

  function matches(item) {
    return !item.read && item.userId === myId && item.fromUserId === otherId &&
      item.type === "message" && item.conversationId === conversationId && readIds.has(item.messageId);
  }

  // For an unchanged chat, only take the lock to repair a pending notification read.
  if (!messagesChanged) {
    const notifications = await readData("notifications");
    if (!notifications.some(matches)) return false;
  }

  return saveData("notifications", (notifications) => {
    let changed = false;
    for (const item of notifications) {
      if (matches(item)) {
        item.read = true;
        changed = true;
      }
    }
    return changed;
  });
}

// Validation: returns { status, message } or null if chat is allowed
async function checkChat(myId, otherId) {
  const users = await readData("users");

  if (!users.some((u) => u.id === myId)) {
    return { status: 401, message: "Invalid token" };
  }

  if (myId === otherId) {
    return { status: 400, message: "Cannot chat with yourself" };
  }

  if (!users.some((u) => u.id === otherId)) {
    return { status: 404, message: "User not found" };
  }

  // Only accepted connections can chat
  const connections = await readData("connections");
  const connected = connections.some(
    (c) =>
      c.status === "accepted" &&
      ((c.senderId === myId && c.receiverId === otherId) ||
        (c.senderId === otherId && c.receiverId === myId))
  );

  if (!connected) {
    return { status: 403, message: "You can message only your connections" };
  }

  return null;
}

// Get conversations
export async function getConversations(req, res, next) {
  try {
    const myId = req.userId;
    const users = await readData("users");

    if (!users.some((u) => u.id === myId)) {
      return res.status(401).json({ message: "Invalid token" });
    }

    const connections = await readData("connections");
    const messages = await readData("messages");

    // My accepted connections
    const myConnections = connections.filter(
      (c) =>
        c.status === "accepted" && (c.senderId === myId || c.receiverId === myId)
    );

    // Build one conversation per connection
    const conversations = [];

    myConnections.forEach((c) => {
      const otherId = c.senderId === myId ? c.receiverId : c.senderId;
      const otherUser = users.find((u) => u.id === otherId);

      if (!otherUser) {
        return;
      }

      const chat = getChatMessages(messages, myId, otherId).sort(
        (a, b) => new Date(a.createdAt) - new Date(b.createdAt)
      );

      conversations.push({
        conversationId: getConversationId(myId, otherId),
        user: getUserInfo(otherUser),
        lastMessage: chat.length > 0 ? chat[chat.length - 1] : null,
        unreadCount: chat.filter((m) => m.receiverId === myId && !m.read).length,
      });
    });

    // Newest chat first, chats without messages at the end
    conversations.sort((a, b) => {
      const timeA = a.lastMessage ? new Date(a.lastMessage.createdAt).getTime() : 0;
      const timeB = b.lastMessage ? new Date(b.lastMessage.createdAt).getTime() : 0;
      return timeB - timeA;
    });

    res.set("Cache-Control", "private, no-store").json({ conversations });
  } catch (error) {
    next(error);
  }
}

// Get messages of one chat
export async function getMessages(req, res, next) {
  try {
    const myId = req.userId;
    const otherId = req.params.userId;
    const read = req.query.read;

    if (read !== undefined && read !== "0" && read !== "1") {
      return res.status(400).json({ message: "Invalid read option" });
    }

    // Validation
    const problem = await checkChat(myId, otherId);
    if (problem) {
      return res.status(problem.status).json({ message: problem.message });
    }

    let chat = getChatMessages(await readData("messages"), myId, otherId);
    let readChanged = false;
    let warning;

    if (requestClosed(req, res)) return;

    if (read !== "0") {
      const isIncomingUnread = (item) => item.senderId === otherId && !item.read;

      // Return the same chat snapshot whose messages were marked under the lock.
      if (chat.some(isIncomingUnread)) {
        readChanged = await saveData("messages", (messages) => {
          if (requestClosed(req, res)) return false;

          chat = getChatMessages(messages, myId, otherId);
          const unread = chat.filter(isIncomingUnread);
          for (const item of unread) item.read = true;
          return unread.length > 0;
        });
      }

      if (!readChanged && requestClosed(req, res)) return;

      // Release the messages lock before acquiring the notifications lock.
      try {
        const notificationsChanged = await markChatNotifications(
          chat, myId, otherId, getConversationId(myId, otherId), readChanged
        );
        readChanged = readChanged || notificationsChanged;
      } catch (error) {
        console.error("Chat notification read failed:", error.code || error.name);
        warning = "Messages are available, but notifications could not be marked as read";
      }
    }

    if (requestClosed(req, res)) return;
    chat.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    res.set("Cache-Control", "private, no-store").json({ messages: chat, readChanged, warning });
  } catch (error) {
    next(error);
  }
}

// Send message
export async function sendMessage(req, res, next) {
  try {
    const myId = req.userId;
    const otherId = req.params.userId;
    const { text } = req.body || {};

    // Validation
    const problem = await checkChat(myId, otherId);
    if (problem) {
      return res.status(problem.status).json({ message: problem.message });
    }

    if (typeof text !== "string" || text.trim() === "") {
      return res.status(400).json({ message: "Message text is required" });
    }

    if (text.trim().length > 2000) {
      return res.status(400).json({ message: "Message is too long (max 2000)" });
    }

    const newMessage = {
      id: randomUUID(),
      senderId: myId,
      receiverId: otherId,
      text: text.trim(),
      read: false,
      createdAt: new Date().toISOString(),
    };

    // Save
    await saveData("messages", (messages) => {
      messages.push(newMessage);
    });

    const notification = await notifyAfterSave({
      userId: otherId,
      type: "message",
      fromUserId: myId,
      messageId: newMessage.id,
      conversationId: getConversationId(myId, otherId),
    }, "Message sent, but the notification could not be created");

    res.status(201).json({ message: newMessage, ...notification });
  } catch (error) {
    next(error);
  }
}
