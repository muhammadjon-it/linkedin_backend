// Imports
import "dotenv/config";
import app from "./app.js";
import { getServerPort } from "./config.js";

// Server
const port = getServerPort();
const server = app.listen(port);

server.on("listening", () => {
  console.info(JSON.stringify({ event: "server-started", port }));
});

server.on("error", (error) => {
  console.error("Server error", error.code || error.name);
  process.exitCode = 1;
});

// Shutdown
let stopping = false;
function shutdown() {
  if (stopping) return;
  stopping = true;

  const deadline = setTimeout(() => {
    process.exitCode = 1;
    server.closeAllConnections();
  }, 10000);
  deadline.unref();

  server.close((error) => {
    clearTimeout(deadline);
    if (error) {
      console.error("Server shutdown failed:", error.code || error.name);
      process.exitCode = 1;
      return;
    }

    console.info(JSON.stringify({ event: "server-stopped" }));
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
