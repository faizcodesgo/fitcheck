/**
 * Seeds ONE clearly labelled DEMO account: a fictional student, her resume, three fictional job
 * descriptions and a demo GitHub profile. Nothing here is a real person or company.
 *
 *   SEED_DEMO_EMAIL=... SEED_DEMO_PASSWORD=... npm run db:seed
 *
 * Credentials come from the environment so no password is ever committed.
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import type { Prisma } from "../src/generated/prisma/client";
import { DEMO_JD_BACKEND, DEMO_RESUME_TEXT } from "../src/lib/fixtures/demo-resume";
import { githubItems } from "../src/lib/profiles/github";
import { leetcodeItems } from "../src/lib/profiles/competitive";
import { db } from "../src/server/db";
import { createJob } from "../src/server/jobs";
import { runMatch } from "../src/server/match";
import { ingestUpload } from "../src/server/resumes";

const DEMO_JD_FRONTEND = `Kiranakart (DEMO company) — Frontend Engineering Intern
Remote (India) · 3 months

What you'll do
- Build React screens for our kirana-store ordering app
- Turn Figma designs into accessible, responsive components
- Write unit tests with Jest and fix bugs reported by shop owners

Must have
- JavaScript and TypeScript
- React
- HTML and CSS
- Git

Good to have
- Next.js
- Tailwind CSS
- Experience with REST APIs
`;

const DEMO_JD_VERIFICATION = `Siliconmint (DEMO company) — Design Verification Intern
Bengaluru · 6 months

Responsibilities
- Write SystemVerilog testbenches for RTL blocks
- Build UVM sequences and track functional coverage
- Debug failing simulations with the design team

Requirements
- Verilog or SystemVerilog
- Digital design fundamentals
- C or Python scripting
- Linux

Preferred
- UVM
- FPGA prototyping
`;

async function main() {
  const email = process.env.SEED_DEMO_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_DEMO_PASSWORD;
  if (!email || !password || password.length < 8) {
    console.error("Set SEED_DEMO_EMAIL and SEED_DEMO_PASSWORD (8+ characters) to seed the demo account.");
    process.exit(1);
  }

  await db.user.deleteMany({ where: { email } });
  const user = await db.user.create({
    data: { email, name: "Ananya Rao (DEMO)", passwordHash: await bcrypt.hash(password, 10), isDemo: true, targetTrack: "product" },
  });

  const resume = await ingestUpload(user.id, "Backend v1 (DEMO)", "ananya-rao-demo.pdf", {
    text: DEMO_RESUME_TEXT,
    facts: { kind: "PDF", bytes: 84_000, pages: 1 },
    links: [],
  });

  const jds = [
    { company: "Ledgerline (DEMO)", role: "Backend Developer Intern", text: DEMO_JD_BACKEND, status: "APPLIED" as const },
    { company: "Kiranakart (DEMO)", role: "Frontend Engineering Intern", text: DEMO_JD_FRONTEND, status: "SAVED" as const },
    { company: "Siliconmint (DEMO)", role: "Design Verification Intern", text: DEMO_JD_VERIFICATION, status: "SAVED" as const },
  ];
  for (const jd of jds) {
    const job = await createJob(user.id, { company: jd.company, role: jd.role, text: jd.text, resumeId: resume.id });
    await db.job.update({ where: { id: job.id }, data: { status: jd.status, appliedAt: jd.status === "APPLIED" ? new Date("2026-11-03T00:00:00Z") : null } });
    const match = await runMatch(user.id, resume.id, job.id);
    console.log(`  ${jd.company}: score ${match.report.score}${job.notice ? ` (${job.notice})` : ""}`);
  }

  const gh = githubItems({ login: "ananya-rao-demo", html_url: "https://github.com/ananya-rao-demo", public_repos: 5 }, [
    { name: "fest-registration-api", description: "REST service for college fest sign-ups with role-based access (DEMO repo)", fork: false, stargazers_count: 12, language: "TypeScript", topics: ["postgresql", "express"] },
    { name: "attendance-tracker", description: "Marks attendance from a QR code and exports a weekly CSV (DEMO repo)", fork: false, stargazers_count: 4, language: "Python", topics: ["flask"] },
    { name: "mess-menu-bot", description: "Discord bot that posts the hostel mess menu every morning (DEMO repo)", fork: false, stargazers_count: 2, language: "JavaScript", topics: [] },
    { name: "dotfiles", description: null, fork: false, stargazers_count: 0, language: "Shell", topics: [] },
  ]);
  const lc = leetcodeItems({
    data: {
      matchedUser: { username: "ananya-demo", submitStatsGlobal: { acSubmissionNum: [{ difficulty: "All", count: 312 }, { difficulty: "Easy", count: 140 }, { difficulty: "Medium", count: 151 }, { difficulty: "Hard", count: 21 }] } },
      userContestRanking: { rating: 1642, topPercentage: 18.2, attendedContestsCount: 9 },
    },
  })!;
  await db.profileSource.createMany({
    data: [
      { userId: user.id, kind: "GITHUB", handle: "ananya-rao-demo (DEMO)", items: gh as unknown as Prisma.InputJsonValue },
      { userId: user.id, kind: "LEETCODE", handle: "ananya-demo (DEMO)", items: lc as unknown as Prisma.InputJsonValue },
    ],
  });

  console.log(`Seeded DEMO account ${email} with 1 resume, 3 jobs and 2 profiles.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
