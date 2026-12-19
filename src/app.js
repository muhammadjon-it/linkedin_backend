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
import searchRoutes from "./routes/search.routes.js";
import errorHandler from "./middleware/errorHandler.js";
import { uploadsDirectory } from "./utils/profilePhotos.js";
import { getAllowedOrigins } from "./config.js";

// Config
const app = express();
const origins = getAllowedOrigins();
app.disable("x-powered-by");

app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
  });

  if (process.env.NODE_ENV === "production") {
    const start = Date.now();
    res.on("finish", () => {
      console.info(JSON.stringify({
        event: "request",
        method: req.method,
        status: res.statusCode,
        durationMs: Date.now() - start,
      }));
    });
  }

  return next();
});

app.use(cors({
  origin(origin, callback) {
    callback(null, Boolean(!origin || origins.has(origin)));
  },
}));
app.use(express.json({ limit: "100kb" }));

// Routes
app.get("/api/health", (_req, res) => {
  res.set("Cache-Control", "no-store").json({ status: "ok" });
});

app.use("/uploads", express.static(uploadsDirectory, {
  dotfiles: "deny",
  index: false,
  redirect: false,
}));
app.use("/api/auth", authRoutes);

app.use("/api/posts", postsRoutes);
app.use("/api/conversations", messagesRoutes);
app.use("/api/notifications", notificationsRoutes);

app.use("/api/users", usersRoutes);
app.use("/api/connections", connectionsRoutes);
app.use("/api/jobs", jobsRoutes);
app.use("/api/search", searchRoutes);

// Errors
app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

app.use(errorHandler);

export default app;
