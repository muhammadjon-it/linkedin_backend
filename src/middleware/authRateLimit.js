
const windowMs = 15 * 60 * 1000;
const maxAddresses = 5000;

// Rate limit
export default function authRateLimit(maxRequests) {
  const addresses = new Map();
  let sweepAt = 0;

  return (req, res, next) => {
    const now = Date.now();
    const address = req.ip || req.socket.remoteAddress || "unknown";

    if (now >= sweepAt) {
      for (const [key, entry] of addresses) {
        if (entry.until <= now) addresses.delete(key);
      }
      sweepAt = now + 60000;
    }

    let entry = addresses.get(address);
    if (!entry || entry.until <= now) {
      if (!entry && addresses.size >= maxAddresses) {
        res.set("Retry-After", "60");
        return res.status(429).json({ message: "Too many authentication requests. Try again later." });
      }
      entry = { count: 0, until: now + windowMs };
      addresses.set(address, entry);
    }

    if (entry.count >= maxRequests) {
      res.set("Retry-After", String(Math.ceil((entry.until - now) / 1000)));
      return res.status(429).json({ message: "Too many authentication requests. Try again later." });
    }

    entry.count++;
    return next();
  };
}
