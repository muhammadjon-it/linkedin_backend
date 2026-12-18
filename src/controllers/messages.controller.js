// Imports
import { randomUUID } from "node:crypto";
import { readData, saveData } from "../utils/db.js";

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

    res.json({ conversations });
  } catch (error) {
    next(error);
  }
}

// Get messages of one chat
export async function getMessages(req, res, next) {
  try {
    const myId = req.userId;
    const otherId = req.params.userId;

    // Validation
    const problem = await checkChat(myId, otherId);
    if (problem) {
      return res.status(problem.status).json({ message: problem.message });
    }

    // Mark received messages as read (no write if nothing changed)
    await saveData("messages", (messages) => {
      let changed = false;

      messages.forEach((m) => {
        if (m.senderId === otherId && m.receiverId === myId && !m.read) {
          m.read = true;
          changed = true;
        }
      });

      return changed ? true : false;
    });

    // Read chat (oldest first)
    const messages = await readData("messages");
    const chat = getChatMessages(messages, myId, otherId).sort(
      (a, b) => new Date(a.createdAt) - new Date(b.createdAt)
    );

    res.json({ messages: chat });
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

    res.status(201).json({ message: newMessage });
  } catch (error) {
    next(error);
  }
}