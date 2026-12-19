// Imports
import "dotenv/config";
import bcrypt from "bcrypt";
import { saveData } from "./utils/db.js";

// Users
const password = "DemoPass2026!";
const seedUsers = [
  {
    id: "seed-user-1",
    firstName: "Мадина",
    lastName: "Саидова",
    email: "seed1@example.test",
    headline: "Backend Developer",
    location: "Душанбе",
    skills: ["JavaScript", "Node.js", "Express"],
  },
  {
    id: "seed-user-2",
    firstName: "Фаридун",
    lastName: "Раҳимов",
    email: "seed2@example.test",
    headline: "Frontend Developer",
    location: "Хуҷанд",
    skills: ["HTML", "CSS", "JavaScript"],
  },
  {
    id: "seed-user-3",
    firstName: "Нилуфар",
    lastName: "Алиева",
    email: "seed3@example.test",
    headline: "UI/UX Designer",
    location: "Душанбе",
    skills: ["UI Design", "Prototyping"],
  },
  {
    id: "seed-user-4",
    firstName: "Сӯҳроб",
    lastName: "Каримов",
    email: "seed4@example.test",
    headline: "QA Engineer",
    location: "Бохтар",
    skills: ["API Testing", "Postman"],
  },
  {
    id: "seed-user-5",
    firstName: "Ситора",
    lastName: "Назарова",
    email: "seed5@example.test",
    headline: "Project Coordinator",
    location: "Душанбе",
    skills: ["Planning", "Communication"],
  },
];

// Posts
const seedPosts = [
  {
    id: "seed-post-1",
    seedAuthorId: "seed-user-1",
    text: "Имрӯз REST API-и аввалини худро бо Express сохтам. Пеш аз сабти маълумот, майдонҳои дархостро месанҷам.",
  },
  {
    id: "seed-post-2",
    seedAuthorId: "seed-user-1",
    text: "Дар санҷиши бақайдгирӣ ду дархостро бо як email фиристодам. Пас аз ҳар ду дархост дар рӯйхат бояд як корбар бошад.",
  },
  {
    id: "seed-post-3",
    seedAuthorId: "seed-user-2",
    text: "Саҳифаи профилро дар телефон санҷидам. Барои матни дароз ва тасвири набуда ҳам тарҳро омода кардам.",
  },
  {
    id: "seed-post-4",
    seedAuthorId: "seed-user-2",
    text: "Дар вақти пайваст кардани frontend ба API барои боркунӣ, ҷавоби холӣ ва хатогӣ ҳолатҳои ҷудогона илова кардам.",
  },
  {
    id: "seed-post-5",
    seedAuthorId: "seed-user-3",
    text: "Имрӯз тарҳи шакли бақайдгириро бо се ҳамкор санҷидам. Паёми хатогиро назди майдони нодуруст мегузорам.",
  },
  {
    id: "seed-post-6",
    seedAuthorId: "seed-user-3",
    text: "Барои рӯйхати ҷойҳои корӣ тарҳи кортҳоро омода кардам. Номи вазифа ва макон дар болои ҳар корт ҷой доранд.",
  },
  {
    id: "seed-post-7",
    seedAuthorId: "seed-user-4",
    text: "Дар Postman воридшавиро бо пароли дуруст ва нодуруст санҷидам. Натиҷа ва рамзи HTTP-и ҳар санҷишро сабт кардам.",
  },
  {
    id: "seed-post-8",
    seedAuthorId: "seed-user-4",
    text: "Барои санҷиши JWT дархостҳои бе token, бо token-и нодуруст ва бо token-и дуруст омода кардам.",
  },
  {
    id: "seed-post-9",
    seedAuthorId: "seed-user-5",
    text: "Пеш аз намоиши лоиҳа вазифаҳои боқимондаро ба ду гурӯҳ ҷудо кардем. Қисмҳои барои намоиш заруриро имрӯз месанҷем.",
  },
  {
    id: "seed-post-10",
    seedAuthorId: "seed-user-5",
    text: "Барои ҳамоҳангии frontend ва backend ҷадвали endpoint-ҳо ва намунаҳои ҷавоби API-ро нав кардем.",
  },
];

// Jobs
const seedJobs = [
  {
    id: "seed-job-1",
    title: "Junior Backend Developer",
    company: "NavCode",
    location: "Душанбе",
    type: "Hybrid",
    employmentType: "Full-time",
    description: "Сохтан ва нигоҳдории endpoint-ҳои REST барои барномаи дохилии ширкат.",
    requirements: ["JavaScript", "Node.js", "Express"],
  },
  {
    id: "seed-job-2",
    title: "Frontend Developer",
    company: "Sugd Digital",
    location: "Хуҷанд",
    type: "Remote",
    employmentType: "Full-time",
    description: "Таҳияи саҳифаҳои мувофиқ ба телефон ва пайваст кардани онҳо ба API.",
    requirements: ["HTML", "CSS", "JavaScript"],
  },
  {
    id: "seed-job-3",
    title: "QA Intern",
    company: "Zarafshon Labs",
    location: "Душанбе",
    type: "Office",
    employmentType: "Internship",
    description: "Таҳияи ҳолатҳои санҷишӣ ва санҷидани дархостҳои API дар Postman.",
    requirements: ["Postman", "HTTP", "Bug Reporting"],
  },
  {
    id: "seed-job-4",
    title: "UI/UX Designer",
    company: "Ravshan Studio",
    location: "Душанбе",
    type: "Hybrid",
    employmentType: "Part-time",
    description: "Тарҳрезии шаклҳо ва прототипҳо барои барномаи ҷустуҷӯи кор.",
    requirements: ["Prototyping", "User Research"],
  },
  {
    id: "seed-job-5",
    title: "Technical Support Specialist",
    company: "Vakhsh Soft",
    location: "Бохтар",
    type: "Office",
    employmentType: "Full-time",
    description: "Посух ба дархостҳои корбарон ва сабти масъалаҳои такроршаванда барои гурӯҳи техникӣ.",
    requirements: ["Troubleshooting", "Communication"],
  },
  {
    id: "seed-job-6",
    title: "Project Coordinator",
    company: "Pamir Works",
    location: "Хоруғ",
    type: "Office",
    employmentType: "Full-time",
    description: "Тартиб додани нақшаи кор ва ҳамоҳанг кардани вазифаҳои гурӯҳи маҳсулот.",
    requirements: ["Planning", "Documentation"],
  },
  {
    id: "seed-job-7",
    title: "Technical Writer",
    company: "Somon Docs",
    location: "Душанбе",
    type: "Remote",
    employmentType: "Part-time",
    description: "Навиштани дастури истифода ва намунаҳои дархост барои API.",
    requirements: ["Technical Writing", "REST API"],
  },
  {
    id: "seed-job-8",
    title: "Web Developer Intern",
    company: "Istaravshan Web",
    location: "Истаравшан",
    type: "Hybrid",
    employmentType: "Internship",
    description: "Такмил додани саҳифаҳои веб ва ислоҳи хатогиҳо бо роҳнамоии developer.",
    requirements: ["HTML", "CSS", "JavaScript"],
  },
];

// Insert
async function saveMissingData(name, items) {
  await saveData(name, (data) => {
    const missing = items.filter((item) => !data.some((record) => record.id === item.id));

    if (missing.length === 0) {
      return false;
    }

    data.push(...missing);
  });
}

// Seed
async function seed() {
  const createdAt = new Date().toISOString();
  const authorIds = {};

  await saveData("users", async (users) => {
    let changed = false;

    for (const account of seedUsers) {
      let user = users.find((item) => {
        return typeof item.email === "string" && item.email.trim().toLowerCase() === account.email;
      });

      if (!user) {
        if (users.some((item) => item.id === account.id)) {
          throw new Error(`Seed user ID is already in use: ${account.id}`);
        }

        user = {
          ...account,
          passwordHash: await bcrypt.hash(password, 12),
          about: "",
          avatarUrl: "",
          coverUrl: "",
          experience: [],
          education: [],
          createdAt,
        };
        users.push(user);
        changed = true;
      }

      if (!user.id) {
        throw new Error(`Seed user has no id: ${account.email}`);
      }

      authorIds[account.id] = user.id;
    }

    return changed;
  });

  const posts = seedPosts.map((post) => ({
    id: post.id,
    authorId: authorIds[post.seedAuthorId],
    text: post.text,
    imageUrl: "",
    likes: [],
    createdAt,
    updatedAt: createdAt,
  }));
  const jobs = seedJobs.map((job) => ({ ...job, createdAt }));

  await saveMissingData("posts", posts);
  await saveMissingData("jobs", jobs);
}

try {
  await seed();
  console.log("Seed data is ready.");
} catch (error) {
  console.error("Seed failed:", error.message);
  process.exitCode = 1;
}
