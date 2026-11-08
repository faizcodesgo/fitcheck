/** Prints honest usage numbers for the README ("Used by N people"). Demo accounts are excluded. */
import "dotenv/config";
import { db } from "../src/server/db";

async function main() {
  const real = { isDemo: false };
  const [users, activeUsers, events] = await Promise.all([
    db.user.count({ where: real }),
    db.user.count({ where: { ...real, usageEvents: { some: { type: "MATCH_RUN" } } } }),
    db.usageEvent.groupBy({ by: ["type"], where: { OR: [{ user: real }, { userId: null }] }, _count: { _all: true }, orderBy: { type: "asc" } }),
  ]);
  console.log(`Accounts (excluding demo): ${users}`);
  console.log(`Accounts that ran at least one match: ${activeUsers}`);
  for (const e of events) console.log(`  ${e.type.padEnd(20)} ${e._count._all}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
