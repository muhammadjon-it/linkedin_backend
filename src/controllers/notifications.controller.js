// Imports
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

// Get my notifications (newest first) and unread count
export async function getNotifications(req, res, next) {
  try {
    const myId = req.userId;
    const users = await readData("users");

    // Validation
    if (!users.some((u) => u.id === myId)) {
      return res.status(401).json({ message: "Invalid token" });
    }

    const all = await readData("notifications");

    // Only my notifications, newest first
    const mine = all
      .filter((n) => n.userId === myId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    // Add sender info for the frontend
    const notifications = mine.map((n) => {
      const fromUser = users.find((u) => u.id === n.fromUserId);
      const notification = { ...n };
      delete notification.eventKey;
      return { ...notification, fromUser: fromUser ? getUserInfo(fromUser) : null };
    });

    const unreadCount = mine.filter((n) => !n.read).length;

    res.set("Cache-Control", "private, no-store").json({ notifications, unreadCount });
  } catch (error) {
    next(error);
  }
}

// Mark one as read
export async function markNotificationAsRead(req, res, next) {
  try {
    const myId = req.userId;
    const users = await readData("users");

    if (!users.some((user) => user.id === myId)) {
      return res.status(401).json({ message: "Invalid token" });
    }

    let found = false;
    await saveData("notifications", (notifications) => {
      const item = notifications.find((notification) =>
        notification.id === req.params.id && notification.userId === myId
      );

      if (!item) return false;
      found = true;
      if (item.read) return false;

      item.read = true;
    });

    if (!found) {
      return res.status(404).json({ message: "Notification not found" });
    }

    return res.set("Cache-Control", "private, no-store").json({ message: "Notification marked as read" });
  } catch (error) {
    next(error);
  }
}

// Mark all my notifications as read
export async function markAllAsRead(req, res, next) {
  try {
    const myId = req.userId;
    const users = await readData("users");

    // Validation
    if (!users.some((u) => u.id === myId)) {
      return res.status(401).json({ message: "Invalid token" });
    }

    // Update (no write if nothing changed)
    await saveData("notifications", (notifications) => {
      let changed = false;

      notifications.forEach((n) => {
        if (n.userId === myId && !n.read) {
          n.read = true;
          changed = true;
        }
      });

      return changed ? true : false;
    });

    res.set("Cache-Control", "private, no-store").json({ message: "All notifications marked as read", unreadCount: 0 });
  } catch (error) {
    next(error);
  }
}