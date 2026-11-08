import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

/** In-memory stand-in for the two tables these tests touch. Rows belong to "alice" or "bob". */
const rows = {
  job: [
    { id: "job_alice_000001", userId: "alice", appliedAt: null as Date | null },
    { id: "job_bob_00000001", userId: "bob", appliedAt: null as Date | null },
  ],
  resume: [{ id: "res_bob_00000001", userId: "bob" }],
};

const matches = (row: { id: string; userId: string }, where: { id: string; userId: string }) => row.id === where.id && row.userId === where.userId;

vi.mock("@/server/db", () => ({
  db: {
    job: {
      findFirst: async ({ where }: { where: { id: string; userId: string } }) => rows.job.find((r) => matches(r, where)) ?? null,
      updateMany: async ({ where }: { where: { id: string; userId: string } }) => ({ count: rows.job.filter((r) => matches(r, where)).length }),
      deleteMany: async ({ where }: { where: { id: string; userId: string } }) => ({ count: rows.job.filter((r) => matches(r, where)).length }),
    },
    resume: {
      findFirst: async ({ where }: { where: { id: string; userId: string } }) => rows.resume.find((r) => matches(r, where)) ?? null,
    },
  },
}));

let sessionUser: string | null = null;
vi.mock("@/server/auth", () => ({ currentUserId: async () => sessionUser }));

const { findOwned } = await import("./access");
const { db } = await import("./db");
const { deleteJob, updateJob } = await import("./jobs");
const { withUser } = await import("./http");

beforeEach(() => {
  sessionUser = null;
});

describe("ownership", () => {
  it("returns a user's own record", async () => {
    await expect(findOwned(db.job, "alice", "job_alice_000001", "job")).resolves.toMatchObject({ id: "job_alice_000001" });
  });

  it("treats someone else's record exactly like a missing one (404, not 403)", async () => {
    await expect(findOwned(db.job, "alice", "job_bob_00000001", "job")).rejects.toMatchObject({ status: 404 });
    await expect(findOwned(db.job, "alice", "job_missing_0001", "job")).rejects.toMatchObject({ status: 404 });
  });

  it("can't update or delete another user's job", async () => {
    await expect(updateJob("alice", "job_bob_00000001", { status: "OFFER" })).rejects.toMatchObject({ status: 404 });
    await expect(deleteJob("alice", "job_bob_00000001")).rejects.toMatchObject({ status: 404 });
    await expect(deleteJob("bob", "job_bob_00000001")).resolves.toBeUndefined();
  });

  it("can't attach someone else's resume to your application", async () => {
    await expect(updateJob("alice", "job_alice_000001", { resumeId: "res_bob_00000001" })).rejects.toMatchObject({ status: 404 });
  });
});

describe("withUser", () => {
  const handler = withUser(async (_req, userId) => Response.json({ userId }));

  it("rejects requests without a session with 401", async () => {
    const res = await handler(new Request("http://x"), undefined);
    expect(res.status).toBe(401);
  });

  it("passes the session's user id, never one from the request", async () => {
    sessionUser = "alice";
    const res = await handler(new Request("http://x?userId=bob", { headers: { "x-user-id": "bob" } }), undefined);
    expect(await res.json()).toEqual({ userId: "alice" });
  });
});

describe("every API route requires a session", () => {
  const PUBLIC = new Set(["auth/[...nextauth]/route.ts", "signup/route.ts"]);
  const root = join(process.cwd(), "src/app/api");
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (name === "route.ts") files.push(p);
    }
  };
  walk(root);

  it("found the route files", () => {
    expect(files.length).toBeGreaterThan(15);
  });

  it.each(files.map((f) => [f.slice(root.length + 1).replace(/\\/g, "/"), f]))("%s wraps every handler in withUser", (rel, file) => {
    if (PUBLIC.has(rel)) return;
    const src = readFileSync(file, "utf8");
    const handlers = [...src.matchAll(/export const (GET|POST|PUT|PATCH|DELETE)\s*=\s*([\w<>]+)/g)];
    expect(handlers.length).toBeGreaterThan(0);
    for (const [, method, wrapper] of handlers) expect(`${method}=${wrapper!.replace(/<.*>/, "")}`).toBe(`${method}=withUser`);
  });
});
