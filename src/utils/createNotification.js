import { randomUUID } from 'node:crypto';
import { saveData } from './db.js';

const types = ['like', 'comment', 'request', 'accepted'];

// Notification
export async function createNotification({ userId, type, fromUserId, postId }) {
  if (!types.includes(type) || !userId || !fromUserId) {
    throw new Error('Invalid notification data');
  }

  const notification = {
    id: randomUUID(),
    userId,
    type,
    fromUserId,
    read: false,
    createdAt: new Date().toISOString(),
  };

  if (postId !== undefined) {
    notification.postId = postId;
  }

  await saveData('notifications', (data) => {
    data.push(notification);
  });

  return notification;
}
