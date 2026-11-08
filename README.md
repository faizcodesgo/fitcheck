# FitCheck

Checks your resume against a job description, shows exactly why it scored what it did, and helps you fix it without making anything up.

**Interactive preview:** https://devkeerthi-code.github.io/fitcheck/ (static walkthrough of every screen with demo data; GitHub Pages can't run the server, database or AI)

**Live app:** TODO: add the Vercel link after deploying.

![FitCheck match report](docs/report.png)
<!-- TODO: screenshots. Save docs/report.png, docs/builder.png, docs/openings.png, docs/mobile.png (see "Screenshots" below). -->

## Who is this for and what problem does it solve?

College students in India applying for internships and placements. Most of them send the same resume to every company. The company's ATS filters it out on keywords, and the student never finds out which skills the role expected or how to describe work they've really done.

FitCheck reads the resume and the JD, then shows:
- which must-have skills are covered and which are missing;
- which of your lines already show a skill in other words;
- what an ATS will trip over in the file itself.

From there it can:
- suggest stronger bullets, leaving blanks for any number only you know;
- build a version of the resume for a specific kind of company;
- find current openings at companies with public job boards;
- track your applications.

## Features

- **Accounts and resume versions:** email and password login (bcrypt). Keep up to 12 versions, for example "Backend v3" and "Product v1".
- **Resume parsing:** reads PDF and DOCX files in memory and splits them into contact, education, experience, projects, skills, achievements and certifications. The file itself is never stored.
- **JD extraction:** Gemini pulls out required skills, nice-to-haves, experience level, responsibilities and ATS keywords. The output is validated with zod. If the model is down or out of quota, a rules-based extractor takes over.
- **Match report:** a 0–100 score made of four weighted parts, each with its formula written out:

  | Part | Weight | How it's computed |
  |---|---|---|
  | Skills coverage | 40 | (must matched + 0.5 × nice matched) ÷ (must total + 0.5 × nice total) |
  | Keyword overlap | 25 | JD terms that appear word-for-word in the resume, the way an ATS scans |
  | Experience relevance | 25 | average embedding similarity of your closest line to each responsibility, mapped 0.77 → 0 and 0.89 → 1 |
  | Section completeness | 10 | how many of Contact, Education, Experience, Projects and Skills are present |

- **Semantic matching with pgvector:** every resume line and JD requirement is embedded once (gemini-embedding-001, 768 dimensions) and stored in Postgres. Postgres finds the nearest line for each requirement. "REST APIs" can match "built backend endpoints", and the report shows the line and its similarity.
- **ATS checks:** whether text can be read, single-column layout, standard section names, contact details, file format and page count, and bullet quality. Each check is pass, warn or fail and comes with a fix.
- **Bullet improver:** original and rewrite side by side. Accept, reject or swipe. Rewrites never add a skill or number the original didn't have; the server checks every suggestion and checks again on accept. Missing numbers become blanks like `[X%]` that you must fill before accepting. Accepted rewrites can be saved as a new resume version.
- **Profile import:**
  - GitHub (official API): repos, languages, stars, descriptions. Forks are ignored.
  - LeetCode: problems solved and contest rating.
  - Codeforces: rating.
  - Portfolio page: headings, which you confirm.
  - LinkedIn, by uploading its "Save to PDF" export.
  - Every item has a "use in resume" tick.
- **Resume builder for 10 company tracks:**
  - The tracks are product, service, semiconductor/VLSI, enterprise SaaS, startup, fintech, data/AI, core engineering, government/PSU and research.
  - Each track changes the section order and what comes first, with a "why here" note.
  - Every line carries a tag showing which source it came from. If a track needs skills you don't have, the builder says so instead of padding the resume.
  - The result can be downloaded as a single-column text PDF.
- **Openings:**
  - Searches the public job-board APIs of 33 companies hiring in India (Greenhouse, Lever and Ashby), filtered by track, internship or full-time, location and how recent the posting is. Google Search through Gemini grounding is added when the quota allows.
  - Each opening gets a quick fit score against your best resume, and "Save to tracker" turns it into a job with its full JD.
- **Application tracker:** a kanban board (Saved, Applied, Interview, Offer, Rejected) showing score and date applied.
- **Compare:** one resume against several JDs, or several resume versions against one JD.
- **Privacy:** resumes are private to your account. "Delete my data" and "Delete my account" are in Settings. Usage tracking stores only the event type and time.

## Tech stack

Next.js 16 (App Router) · TypeScript (strict) · Tailwind CSS v4 · PostgreSQL on Neon with pgvector · Prisma 7 · Auth.js (credentials, bcrypt) · zod · Gemini API (`gemini-flash-lite-latest` for generation, `gemini-embedding-001` for embeddings) · unpdf (pdf.js) · mammoth (DOCX) · pdf-lib · Vitest.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[Next.js pages<br/>spring physics, toasts]
  end
  subgraph Server["Next.js server (Vercel)"]
    API[Route handlers<br/>withUser + zod]
    EX[extract.ts<br/>unpdf / mammoth]
    LIB[lib/: parser, ATS checks,<br/>score formula, no-fabrication rule,<br/>builder, filters]
    GEM[gemini.ts<br/>JSON schema + zod]
    OPEN[openings.ts]
  end
  subgraph Neon["Postgres (Neon) + pgvector"]
    T[(User, Resume, ResumeChunk.embedding,<br/>Job, JobRequirement.embedding,<br/>Match, BulletSuggestion,<br/>ProfileSource, OpeningSearch, UsageEvent)]
  end
  G[(Gemini API)]
  B[(Greenhouse / Lever / Ashby<br/>public job boards)]
  P[(GitHub, LeetCode,<br/>Codeforces APIs)]

  UI -->|fetch / server actions| API
  API --> EX --> LIB
  API --> LIB
  API --> GEM --> G
  API -->|"nearest line per requirement<br/>embedding <=> embedding, LATERAL join"| T
  API --> OPEN --> B
  API --> P
```

A match goes like this:
1. The JD is extracted (Gemini, validated by zod; the rules extractor takes over if that fails).
2. Requirements and resume lines get embeddings, once each.
3. pgvector finds the nearest resume line for each requirement.
4. `buildReport` (pure, unit-tested) applies the two-key rule and the formula.
5. The report is stored as JSON on `Match`.

## Design decisions

1. **A skill only counts "by meaning" when two keys agree.** I measured gemini-embedding-001 on real resume lines before choosing thresholds. Against a Docker bullet, "Kubernetes" scored 0.855. A genuine "REST APIs" ↔ "built backend endpoints" pair scored 0.860. Embeddings alone would have credited Kubernetes to anyone who used Docker. So a skill counts by meaning only if the line is close (≥ 0.82) **and** contains a related term from a small curated table (e.g. "endpoints" for REST, "LeetCode" for DSA). The report shows close-but-not-counted pairs with that reason. *Alternatives:* embeddings with one threshold (wrong credit), or only exact keywords (misses paraphrases). *Trade-off:* the related-term table has to be maintained.
2. **AI extracts; plain code scores.** Gemini only turns the JD into structured lists (JSON schema plus zod). The score is a pure function in `lib/match/score.ts`, so the same inputs always give the same number, every formula is shown, and the browser re-runs the same code for "if you add the skills you've used". *Alternative:* asking the LLM for a score, which can't be explained or tested.
3. **Embeddings stored once per line in pgvector, nearest neighbour in SQL.** Each resume line and each requirement is embedded once and stored in a `vector(768)` column. A single `CROSS JOIN LATERAL … ORDER BY embedding <=> …` returns the best line for every requirement. The free tier allows only 100 embedded texts a minute, so re-running a match or comparing versions costs no new calls. If embeddings fail, the match falls back to word overlap and the report says so.
4. **The no-fabrication rule is enforced in code, not only asked for in the prompt.** Every rewrite is checked: any skill (from the dictionary) or number (digits or words like "doubled") not in the original bullet gets it rejected, and a safe rule-based rewrite is used instead. The check runs again on accept, so a tampered request can't get around it. Numbers the student fills into `[X%]` blanks are theirs to stand behind.
5. **Openings come from public ATS APIs, not scraping.** Greenhouse, Lever and Ashby publish job boards as JSON for exactly this. LinkedIn and Naukri forbid scraping, and LinkedIn profiles have no public API, which is why the LinkedIn import uses its own "Save to PDF" export. Google Search grounding is added when available. On this project's free key it has **zero quota**, so the page says "job boards only today" instead of failing.

## How to run locally

You need Node 20+ and a Postgres database with the pgvector extension (Neon's free tier has it).

```bash
cp .env.example .env      # fill in DATABASE_URL, GEMINI_API_KEY, AUTH_SECRET
npm install               # also runs prisma generate
npm run db:migrate        # creates tables and the vector extension
npm run dev               # http://localhost:3000
```

Optional:
```bash
SEED_DEMO_EMAIL=you@example.com SEED_DEMO_PASSWORD=some-long-password npm run db:seed   # one DEMO account
npm test                  # unit tests (parser, normaliser, formula, no-fabrication, builder, filters, access control)
npm run stats             # honest usage numbers, demo accounts excluded
```

If your database already has other tables, for example Neon's sample `playing_with_neon`, `migrate deploy` refuses to run on a non-empty schema. In that case run `npx prisma db execute --file prisma/migrations/20261108000000_init/migration.sql`, then `npx prisma migrate resolve --applied 20261108000000_init`.

## Deploy

1. Create a Neon project (free tier) and copy the **pooled** connection string.
2. Push this repo to GitHub, then import it in Vercel (free tier). `vercel.json` already runs `prisma migrate deploy && next build`.
3. In Vercel → Settings → Environment Variables, add:
   - `DATABASE_URL`: the Neon pooled URL
   - `GEMINI_API_KEY`: from https://aistudio.google.com/apikey
   - `AUTH_SECRET`: from `npx auth secret`
   - `GITHUB_TOKEN` *(optional)*: a no-scope token, which raises GitHub imports from 60 to 5,000 an hour
   - `GEMINI_MODEL` *(optional)*
4. Deploy, then open the site and create an account.

## Limitations and what breaks at scale

- **Gemini free tier:** about 100 embedded texts a minute and a daily generation cap. With many students at once, embeddings fall back to word overlap and JD extraction falls back to rules. Both say so on screen, but the results are weaker. A paid key or a self-hosted embedding model fixes this.
- **Google Search grounding has no free quota** on this key, so openings come from 33 curated job boards only. Service companies (TCS, Infosys and others), PSUs and core-engineering firms run their own portals with no API, so for those tracks the page links to the official portals instead.
- **The skill dictionary and related-term table are hand-written** (~150 skills). A niche skill outside them is still matched as free text but never "by meaning".
- **PDF parsing:** two-column and heavily designed resumes are read line by line across columns, as most ATS tools do. The ATS check warns, but section detection can still mix things up. Scanned PDFs have no text and are rejected.
- **LeetCode has no official API.** The import uses its public GraphQL, which can change without notice, and the app shows a clear error when it does.
- **Openings search** fetches up to ~20 job boards per search and caches each board for 20 minutes in memory per server instance. At high traffic that should move to a scheduled job writing to a table.
- **Portfolio import** blocks private and loopback addresses (SSRF), but it resolves DNS before fetching, so a DNS-rebinding attack isn't fully closed. Pinning the resolved IP for the fetch would close it.
- **Rate limits** are per user per hour, counted from the `UsageEvent` table. That's fine for a college cohort; at scale it should move to Redis.
- **No vector index:** each nearest-neighbour search only scans one resume's ~30 lines. An HNSW index would only help if matching moved to searching across all users' resumes.

## What I learned

- Measure an embedding model before trusting a threshold. Raw similarities sat between 0.74 and 0.90 for almost everything, and the "obvious" threshold would have credited Kubernetes to anyone who used Docker.
- Keeping the LLM in a narrow, validated role (structured extraction) made everything after it testable. The score, the ATS checks and the no-fabrication rule are all plain functions with tests.
- Free-tier quotas shape the design: caching embeddings per line and falling back gracefully mattered more than prompt tuning.
- Public ATS job-board APIs exist and are the honest way to list openings. Scraping job sites would have been fragile and against their terms.

## What I'd improve next

- A background job that refreshes job boards hourly into a table, plus email alerts for new openings that match a student's best resume.
- Learn the related-term table from accepted matches instead of hand-writing it.
- Highlight on a rendered preview of the resume where ATS parsing broke.

## Screenshots

TODO: capture these at 1440px and 360px and save them in `docs/`: the match report (`report.png`), the builder (`builder.png`), openings (`openings.png`) and the mobile report (`mobile.png`).

## GitHub

**About:** Resume-to-JD matcher for students: explainable fit score, pgvector semantic matching, ATS checks, honest bullet rewrites, track-based resume builder and live openings from public job boards.

**Topics:** `nextjs` `pgvector` `resume-parser` `ats` `gemini-api`
