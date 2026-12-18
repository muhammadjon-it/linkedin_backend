// Imports
import express from "express";
import cors from "cors";
import authRoutes from "./routes/auth.routes.js";

import postsRoutes from "./routes/posts.routes.js";
import messagesRoutes from "./routes/messages.routes.js";
import notificationsRoutes from "./routes/notifications.routes.js";

import connectionsRoutes from "./routes/connections.routes.js";
import jobsRoutes from "./routes/jobs.routes.js";
import usersRoutes from "./routes/users.routes.js";
import errorHandler from "./middleware/errorHandler.js";
import { uploadsDirectory } from "./utils/profilePhotos.js";

// Config
const app = express();

app.use(cors());
app.use(express.json());

// Routes
app.use("/uploads", express.static(uploadsDirectory, {
  dotfiles: "deny",
  index: false,
  redirect: false,
  setHeaders(res) {
    res.setHeader("X-Content-Type-Options", "nosniff");
  },
}));
app.use("/api/auth", authRoutes);

app.use("/api/posts", postsRoutes);
app.use("/api/conversations", messagesRoutes);
app.use("/api/notifications", notificationsRoutes);

app.use("/api/users", usersRoutes);
app.use("/api/connections", connectionsRoutes);
app.use("/api/jobs", jobsRoutes);

// Errors
app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

app.use(errorHandler);

export default app;
