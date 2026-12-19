// Imports
import { randomUUID } from "node:crypto";
import { readData, saveData } from "../utils/db.js";

const workArrangements = ["Remote", "Office", "Hybrid"];
const employmentTypes = ["Full-time", "Part-time", "Internship"];

// Validation
async function userExists(userId) {
  const users = await readData("users");
  return users.some((user) => user.id === userId);
}

function isValidCvUrl(value) {
  if (value === "") {
    return true;
  }

  try {
    const url = new URL(value);
    return /^https?:\/\//i.test(value) && !url.username && !url.password;
  } catch {
    return false;
  }
}

// Jobs
function jobResponse(job, applied) {
  const type = workArrangements.includes(job.type) ? job.type : null;
  const storedEmploymentType = employmentTypes.includes(job.employmentType)
    ? job.employmentType
    : job.type;
  const employmentType = employmentTypes.includes(storedEmploymentType) ? storedEmploymentType : null;

  return { ...job, type, employmentType, applied };
}

export async function getJobs(req, res) {
  if (!(await userExists(req.userId))) {
    return res.status(401).json({ message: "Invalid token" });
  }

  const jobs = await readData("jobs");
  const applications = await readData("applications");
  const appliedJobIds = new Set(
    applications
      .filter((item) => item.userId === req.userId)
      .map((item) => item.jobId),
  );

  return res.set("Cache-Control", "private, no-store").json({
    jobs: jobs.map((job) => jobResponse(job, appliedJobIds.has(job.id))),
  });
}

export async function getJob(req, res) {
  if (!(await userExists(req.userId))) {
    return res.status(401).json({ message: "Invalid token" });
  }

  const jobs = await readData("jobs");
  const job = jobs.find((item) => item.id === req.params.id);

  if (!job) {
    return res.status(404).json({ message: "Job not found" });
  }

  const applications = await readData("applications");
  const applied = applications.some(
    (item) => item.jobId === job.id && item.userId === req.userId,
  );

  return res.set("Cache-Control", "private, no-store").json({
    job: jobResponse(job, applied),
  });
}

// Apply
export async function applyForJob(req, res) {
  const userId = req.userId;

  if (!(await userExists(userId))) {
    return res.status(401).json({ message: "Invalid token" });
  }

  const body = req.body === undefined ? {} : req.body;

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return res.status(400).json({ message: "Invalid application data" });
  }

  const { coverLetter = "", cvUrl = "" } = body;
  const hasUnexpectedField = Object.keys(body).some(
    (key) => key !== "coverLetter" && key !== "cvUrl",
  );

  if (hasUnexpectedField || typeof coverLetter !== "string" || typeof cvUrl !== "string") {
    return res.status(400).json({ message: "Invalid application data" });
  }

  const cleanCvUrl = cvUrl.trim();

  if (!isValidCvUrl(cleanCvUrl)) {
    return res.status(400).json({ message: "Invalid CV URL" });
  }

  const jobs = await readData("jobs");
  const job = jobs.find((item) => item.id === req.params.id);

  if (!job) {
    return res.status(404).json({ message: "Job not found" });
  }

  const application = await saveData("applications", (applications) => {
    const exists = applications.some(
      (item) => item.jobId === job.id && item.userId === userId,
    );

    if (exists) {
      return false;
    }

    const result = {
      id: randomUUID(),
      jobId: job.id,
      userId,
      coverLetter: coverLetter.trim(),
      cvUrl: cleanCvUrl,
      createdAt: new Date().toISOString(),
    };

    applications.push(result);
    return result;
  });

  if (!application) {
    return res.status(409).json({ message: "Already applied for this job" });
  }

  return res.status(201).json({ application });
}
