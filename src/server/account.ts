import { db } from "./db";
import { track } from "./usage";

/** "Delete my data": every resume, job, match, suggestion, profile and search goes. With "account", the login too. */
export async function deleteAllData(userId: string, scope: "data" | "account"): Promise<void> {
  if (scope === "account") {
    // Logged before the delete; the cascade then detaches the event from the user (userId becomes null).
    await track("DELETE_ACCOUNT", userId);
    await db.user.delete({ where: { id: userId } });
    return;
  }
  // Resume and Job deletes cascade to chunks, requirements, matches and suggestions.
  await db.$transaction([
    db.match.deleteMany({ where: { userId } }),
    db.job.deleteMany({ where: { userId } }),
    db.resume.deleteMany({ where: { userId } }),
    db.profileSource.deleteMany({ where: { userId } }),
    db.openingSearch.deleteMany({ where: { userId } }),
    db.user.update({ where: { id: userId }, data: { targetTrack: null } }),
  ]);
  await track("DELETE_DATA", userId);
}

export async function dataSummary(userId: string) {
  const [resumes, jobs, matches, profiles] = await Promise.all([
    db.resume.count({ where: { userId } }),
    db.job.count({ where: { userId } }),
    db.match.count({ where: { userId } }),
    db.profileSource.count({ where: { userId } }),
  ]);
  return { resumes, jobs, matches, profiles };
}
