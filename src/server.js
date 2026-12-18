// Imports
import "dotenv/config";
import app from "./app.js";

// Config
const port = Number(process.env.PORT ?? 4000);
const secret = process.env.JWT_SECRET;

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer from 1 to 65535");
}

if (!secret || !secret.trim()) {
  throw new Error("JWT_SECRET is required");
}

// Server
const server = app.listen(port);

server.on("listening", () => {
  console.log(`Server running on http://localhost:${port}`);
});

server.on("error", (error) => {
  console.error("Server error", error.code || error.name);
  process.exitCode = 1;
});
