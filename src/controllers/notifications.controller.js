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

    res.json({ notifications, unreadCount });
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

    res.json({ message: "All notifications marked as read", unreadCount: 0 });
  } catch (error) {
    next(error);
  }
}