// Errors
export default function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  if (error.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Invalid JSON body" });
  }

  if (error.type === "entity.too.large") {
    return res.status(413).json({ message: "Request body is too large" });
  }

  if (error.status === 503) {
    return res.status(503).json({ message: "Data file is busy" });
  }

  console.error(error.code || error.name || "Error");
  return res.status(500).json({ message: "Internal server error" });
}
