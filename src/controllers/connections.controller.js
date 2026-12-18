// Imports
import { randomUUID } from "node:crypto";
import { readData, saveData } from "../utils/db.js";
import { createNotification } from "../utils/createNotification.js";

// Validation
async function userExists(id) {
  const users = await readData("users");
  return users.some((user) => user.id === id);
}

function isParticipant(connection, userId) {
  return connection.senderId === userId || connection.receiverId === userId;
}

// Notification
async function notify(userId, type, fromUserId) {
  try {
    await createNotification({ userId, type, fromUserId });
    return {};
  } catch (error) {
    console.error("Connection notification failed:", error.code || error.name);
    return { warning: "Connection saved, but notification could not be created" };
  }
}

// Connections
export async function getConnections(req, res) {
  if (!(await userExists(req.userId))) {
    return res.status(401).json({ message: "Invalid token" });
  }

  const data = await readData("connections");
  const connections = data.filter(
    (connection) => connection.status === "accepted" && isParticipant(connection, req.userId),
  );

  return res.json({ connections });
}

// Requests
export async function getRequests(req, res) {
  if (!(await userExists(req.userId))) {
    return res.status(401).json({ message: "Invalid token" });
  }

  const data = await readData("connections");
  const requests = data.filter(
    (connection) => connection.status === "pending" && connection.receiverId === req.userId,
  );

  return res.json({ requests });
}

// Profile connection status
export async function getConnectionStatus(req, res) {
  const userId = req.params.userId;
  const users = await readData("users");

  if (!users.some((user) => user.id === req.userId)) {
    return res.status(401).json({ message: "Invalid token" });
  }

  if (!users.some((user) => user.id === userId)) {
    return res.status(404).json({ message: "User not found" });
  }

  const connections = await readData("connections");
  const connectionsCount = connections.filter(
    (item) => item.status === "accepted" && isParticipant(item, userId),
  ).length;
  const connection = userId === req.userId ? undefined : connections.find(
    (item) => isParticipant(item, req.userId) && isParticipant(item, userId),
  );

  let status = connection?.status ?? "none";
  if (connection?.status === "pending" && connection.receiverId === req.userId) {
    status = "incoming";
  }

  res.set("Cache-Control", "private, no-store");
  return res.json({ connectionsCount, status });
}

// Send
export async function sendRequest(req, res) {
  const senderId = req.userId;
  const receiverId = req.params.userId;
  const users = await readData("users");

  if (!users.some((user) => user.id === senderId)) {
    return res.status(401).json({ message: "Invalid token" });
  }

  if (senderId === receiverId) {
    return res.status(400).json({ message: "Cannot connect to yourself" });
  }

  if (!users.some((user) => user.id === receiverId)) {
    return res.status(404).json({ message: "User not found" });
  }

  const connection = {
    id: randomUUID(),
    senderId,
    receiverId,
    status: "pending",
    createdAt: new Date().toISOString(),
  };

  const saved = await saveData("connections", (connections) => {
    const exists = connections.some((item) =>
      (item.senderId === senderId && item.receiverId === receiverId) ||
      (item.senderId === receiverId && item.receiverId === senderId),
    );

    if (exists) {
      return false;
    }

    connections.push(connection);
    return true;
  });

  if (!saved) {
    return res.status(409).json({ message: "Connection already exists" });
  }

  const notification = await notify(receiverId, "request", senderId);
  return res.status(201).json({ connection, ...notification });
}

// Status
async function updateRequest(req, res, status) {
  if (!(await userExists(req.userId))) {
    return res.status(401).json({ message: "Invalid token" });
  }

  let error;

  const connection = await saveData("connections", (connections) => {
    const item = connections.find((record) => record.id === req.params.id);

    if (!item) {
      error = { status: 404, message: "Connection not found" };
      return false;
    }

    if (item.receiverId !== req.userId) {
      error = { status: 403, message: "Only the receiver can update this request" };
      return false;
    }

    if (item.status !== "pending") {
      error = { status: 409, message: "Connection request is not pending" };
      return false;
    }

    item.status = status;
    return item;
  });

  if (!connection) {
    return res.status(error.status).json({ message: error.message });
  }

  if (status === "accepted") {
    const notification = await notify(connection.senderId, "accepted", connection.receiverId);
    return res.json({ connection, ...notification });
  }

  return res.json({ connection });
}

export async function acceptRequest(req, res) {
  return updateRequest(req, res, "accepted");
}

export async function declineRequest(req, res) {
  return updateRequest(req, res, "declined");
}

// Remove
export async function removeConnection(req, res) {
  if (!(await userExists(req.userId))) {
    return res.status(401).json({ message: "Invalid token" });
  }

  let error;

  const removed = await saveData("connections", (connections) => {
    const index = connections.findIndex((item) => item.id === req.params.id);

    if (index === -1) {
      error = { status: 404, message: "Connection not found" };
      return false;
    }

    const connection = connections[index];

    if (!isParticipant(connection, req.userId)) {
      error = { status: 403, message: "Only participants can remove this connection" };
      return false;
    }

    if (connection.status !== "accepted") {
      error = { status: 409, message: "Connection is not accepted" };
      return false;
    }

    connections.splice(index, 1);
    return true;
  });

  if (!removed) {
    return res.status(error.status).json({ message: error.message });
  }

  return res.json({ message: "Connection removed" });
}
