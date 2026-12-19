// Imports
import { randomUUID } from "node:crypto";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { readData, saveData } from "../utils/db.js";

// Validation
function normalizeEmail(email) {
  if (typeof email !== "string") {
    return "";
  }

  return email.trim().toLowerCase();
}

function isValidEmail(email) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// Token
function createToken(user) {
  return jwt.sign({}, process.env.JWT_SECRET, {
    algorithm: "HS256",
    subject: user.id,
    expiresIn: "1d",
  });
}

function publicUser(user) {
  const { passwordHash, ...data } = user;
  return data;
}

// Register
export async function register(req, res) {
  const { firstName, lastName, email, password, headline = "" } = req.body ?? {};
  const normalizedEmail = normalizeEmail(email);

  if (
    typeof firstName !== "string" || !firstName.trim() ||
    typeof lastName !== "string" || !lastName.trim() ||
    typeof headline !== "string" ||
    !isValidEmail(normalizedEmail) ||
    typeof password !== "string" || Array.from(password).length < 6 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    return res.status(400).json({ message: "Invalid registration data" });
  }

  // Hashing
  const passwordHash = await bcrypt.hash(password, 12);
  const user = {
    id: randomUUID(),
    firstName: firstName.trim(),
    lastName: lastName.trim(),
    email: normalizedEmail,
    passwordHash,
    headline: headline.trim(),
    location: "",
    about: "",
    avatarUrl: "",
    coverUrl: "",
    experience: [],
    education: [],
    skills: [],
    createdAt: new Date().toISOString(),
  };

  // Save
  const saved = await saveData("users", (users) => {
    const exists = users.some((item) => normalizeEmail(item.email) === normalizedEmail);

    if (exists) {
      return false;
    }

    users.push(user);
    return true;
  });

  if (!saved) {
    return res.status(409).json({ message: "Email already exists" });
  }

  return res.status(201).json({ token: createToken(user), user: publicUser(user) });
}

// Login
export async function login(req, res) {
  const { email, password } = req.body ?? {};
  const normalizedEmail = normalizeEmail(email);

  if (
    !isValidEmail(normalizedEmail) ||
    typeof password !== "string" || !password ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    return res.status(400).json({ message: "Invalid login data" });
  }

  const users = await readData("users");
  const user = users.find((item) => normalizeEmail(item.email) === normalizedEmail);

  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ message: "Invalid email or password" });
  }

  return res.json({ token: createToken(user), user: publicUser(user) });
}

// Current
export async function getCurrentUser(req, res) {
  const users = await readData("users");
  const user = users.find((item) => item.id === req.userId);

  if (!user) {
    return res.status(401).json({ message: "Invalid token" });
  }

  return res.json({ user: publicUser(user) });
}
