// Imports
import { randomUUID } from "node:crypto";
import { readData, saveData } from "../utils/db.js";
import { normalizeImageUrl } from "../utils/imageUrl.js";
import { removeUnusedProfilePhotos, saveProfilePhoto } from "../utils/profilePhotos.js";

function publicUser(user) {
  const { passwordHash, email, ...data } = user;
  return data;
}

// Validation
const profileFields = [
  "firstName", "lastName", "headline", "about", "location", "avatarUrl", "coverUrl",
];
const experienceFields = ["title", "company", "startDate", "endDate", "description"];
const educationFields = ["school", "degree", "fieldOfStudy", "startDate", "endDate", "description"];

function readEntry(body, fields) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return null;
  }

  const data = {};

  for (const field of Object.keys(body)) {
    if (!fields.includes(field) || typeof body[field] !== "string") {
      return null;
    }

    data[field] = body[field].trim();
  }

  return data;
}

// Dates
function isValidDate(value) {
  if (!value) {
    return true;
  }

  if (!/^\d{4}(-\d{2}(-\d{2})?)?$/.test(value)) {
    return false;
  }

  let date = value;

  if (value.length === 4) {
    date += "-01-01";
  } else if (value.length === 7) {
    date += "-01";
  }

  const parsed = new Date(date + "T00:00:00.000Z");
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

function areDatesValid(startDate, endDate) {
  if (!isValidDate(startDate) || !isValidDate(endDate)) {
    return false;
  }

  if (!startDate || !endDate) {
    return true;
  }

  const length = Math.min(startDate.length, endDate.length);
  return startDate.slice(0, length) <= endDate.slice(0, length);
}

// Update
async function updateOwnUser(req, res, changeUser, status = 200) {
  let error;

  const user = await saveData("users", (users) => {
    const current = users.find((item) => item.id === req.userId);

    if (!current) {
      error = { status: 401, message: "Invalid token" };
      return false;
    }

    error = changeUser(current);

    if (error) {
      return false;
    }

    return publicUser(current);
  });

  if (error) {
    return res.status(error.status).json({ message: error.message });
  }

  return res.status(status).json({ user });
}

// Profile
export async function getProfile(req, res) {
  const users = await readData("users");

  if (!users.some((user) => user.id === req.userId)) {
    return res.status(401).json({ message: "Invalid token" });
  }

  const user = users.find((item) => item.id === req.params.id);

  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  return res.json({ user: publicUser(user) });
}

// Photos
async function updateProfilePhotos(req, res) {
  const newPaths = [];
  const oldPaths = [];
  let result;

  try {
    result = await saveData("users", async (users) => {
      const user = users.find((item) => item.id === req.userId);

      if (!user) {
        return false;
      }

      for (const photo of req.profilePhotos) {
        const field = photo.fieldName === "avatar" ? "avatarUrl" : "coverUrl";
        const path = await saveProfilePhoto(photo);
        newPaths.push(path);
        oldPaths.push(user[field]);
        user[field] = path;
      }

      return publicUser(user);
    });
  } catch (error) {
    await removeUnusedProfilePhotos(newPaths);
    throw error;
  }

  if (!result) {
    return res.status(401).json({ message: "Invalid token" });
  }

  await removeUnusedProfilePhotos(oldPaths);
  return res.json({ user: result });
}

export async function updateProfile(req, res) {
  if (req.profilePhotos) {
    return updateProfilePhotos(req, res);
  }

  const data = req.body ?? {};
  const fields = Object.keys(data);
  const valid = fields.length > 0 && fields.every(
    (field) => profileFields.includes(field) && typeof data[field] === "string",
  );

  if (!valid) {
    return res.status(400).json({ message: "Invalid profile data" });
  }

  for (const field of fields) {
    const value = data[field].trim();

    if ((field === "firstName" || field === "lastName") && !value) {
      return res.status(400).json({ message: "Name cannot be empty" });
    }

    if (field === "avatarUrl" || field === "coverUrl") {
      const url = normalizeImageUrl(value);
      if (!url) {
        return res.status(400).json({ message: "Use a valid HTTP or HTTPS image URL" });
      }
      data[field] = url;
    } else {
      data[field] = value;
    }
  }

  return updateOwnUser(req, res, (user) => {
    for (const field of fields) {
      user[field] = data[field];
    }
  });
}

// Experience
export async function addExperience(req, res) {
  const data = readEntry(req.body, experienceFields);

  if (!data?.title || !data.company || !areDatesValid(data.startDate, data.endDate)) {
    return res.status(400).json({ message: "Invalid experience data" });
  }

  const experience = {
    id: randomUUID(),
    title: data.title,
    company: data.company,
    startDate: data.startDate ?? "",
    endDate: data.endDate ?? "",
    description: data.description ?? "",
  };

  return updateOwnUser(req, res, (user) => {
    user.experience.push(experience);
  }, 201);
}

export async function updateExperience(req, res) {
  const data = readEntry(req.body, experienceFields);

  if (!data || Object.keys(data).length === 0) {
    return res.status(400).json({ message: "Invalid experience data" });
  }

  return updateOwnUser(req, res, (user) => {
    const index = user.experience.findIndex((item) => item.id === req.params.expId);

    if (index === -1) {
      return { status: 404, message: "Experience not found" };
    }

    const experience = { ...user.experience[index], ...data };

    if (!experience.title || !experience.company || !areDatesValid(experience.startDate, experience.endDate)) {
      return { status: 400, message: "Invalid experience data" };
    }

    user.experience[index] = experience;
  });
}

export async function deleteExperience(req, res) {
  return updateOwnUser(req, res, (user) => {
    const index = user.experience.findIndex((item) => item.id === req.params.expId);

    if (index === -1) {
      return { status: 404, message: "Experience not found" };
    }

    user.experience.splice(index, 1);
  });
}

// Education
export async function addEducation(req, res) {
  const data = readEntry(req.body, educationFields);

  if (!data?.school || !areDatesValid(data.startDate, data.endDate)) {
    return res.status(400).json({ message: "Invalid education data" });
  }

  const education = {
    id: randomUUID(),
    school: data.school,
    degree: data.degree ?? "",
    fieldOfStudy: data.fieldOfStudy ?? "",
    startDate: data.startDate ?? "",
    endDate: data.endDate ?? "",
    description: data.description ?? "",
  };

  return updateOwnUser(req, res, (user) => {
    user.education.push(education);
  }, 201);
}

export async function deleteEducation(req, res) {
  return updateOwnUser(req, res, (user) => {
    const index = user.education.findIndex((item) => item.id === req.params.eduId);

    if (index === -1) {
      return { status: 404, message: "Education not found" };
    }

    user.education.splice(index, 1);
  });
}

// Skills
export async function addSkill(req, res) {
  const skill = req.body?.skill;

  if (typeof skill !== "string" || !skill.trim()) {
    return res.status(400).json({ message: "Skill is required" });
  }

  const value = skill.trim();

  return updateOwnUser(req, res, (user) => {
    if (user.skills.some((item) => item.toLowerCase() === value.toLowerCase())) {
      return { status: 409, message: "Skill already exists" };
    }

    user.skills.push(value);
  }, 201);
}

export async function deleteSkill(req, res) {
  const skill = req.body?.skill;

  if (typeof skill !== "string" || !skill.trim()) {
    return res.status(400).json({ message: "Skill is required" });
  }

  const value = skill.trim().toLowerCase();

  return updateOwnUser(req, res, (user) => {
    const index = user.skills.findIndex((item) => item.toLowerCase() === value);

    if (index === -1) {
      return { status: 404, message: "Skill not found" };
    }

    user.skills.splice(index, 1);
  });
}

// Suggestions
export async function getSuggestions(req, res) {
  const users = await readData("users");

  if (!users.some((user) => user.id === req.userId)) {
    return res.status(401).json({ message: "Invalid token" });
  }

  const connections = await readData("connections");
  const suggestions = users.filter((user) => {
    if (user.id === req.userId) {
      return false;
    }

    return !connections.some((connection) =>
      (connection.senderId === req.userId && connection.receiverId === user.id) ||
      (connection.senderId === user.id && connection.receiverId === req.userId),
    );
  }).map(publicUser);

  return res.json({ suggestions });
}

// Search
export async function searchUsers(req, res) {
  const query = req.query.q;

  if (typeof query !== "string" || !query.trim() || query.trim().length > 200) {
    return res.status(400).json({ message: "Enter a search query of up to 200 characters" });
  }

  const users = await readData("users");

  if (!users.some((user) => user.id === req.userId)) {
    return res.status(401).json({ message: "Invalid token" });
  }

  const words = query.normalize("NFC").trim().toLowerCase().split(/\s+/);
  const matches = users.filter((user) => {
    const text = [user.firstName, user.lastName, user.headline].join(" ").normalize("NFC").toLowerCase();
    return words.every((word) => text.includes(word));
  });

  res.set("Cache-Control", "private, no-store");

  if (!matches.length) {
    return res.json({ users: [] });
  }

  const connections = await readData("connections");
  const statuses = new Map();

  for (const connection of connections) {
    if (connection.senderId === req.userId) {
      statuses.set(connection.receiverId, connection.status);
    } else if (connection.receiverId === req.userId) {
      const status = connection.status === "pending" ? "incoming" : connection.status;
      statuses.set(connection.senderId, status);
    }
  }

  const result = matches.map((user) => ({
    ...publicUser(user),
    connectionStatus: statuses.get(user.id) ?? "none",
  }));

  return res.json({ users: result });
}
