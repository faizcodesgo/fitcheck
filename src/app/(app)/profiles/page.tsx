import type { Metadata } from "next";
import { ProfilesView } from "@/components/profiles/profiles-view";
import type { ProfileItem } from "@/lib/profiles/types";
import { listProfiles } from "@/server/profiles";
import { requireUser } from "../require-user";

export const metadata: Metadata = { title: "Profiles" };

export default async function ProfilesPage() {
  const user = await requireUser();
  const profiles = await listProfiles(user.id);
  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">Profiles</p>
          <h1 className="h1">Bring in what you&apos;ve already built</h1>
          <p className="muted small head-sub">We read public data only and never post anything. You tick what&apos;s allowed into a resume; nothing goes in without a source tag.</p>
        </div>
      </div>
      <ProfilesView initial={profiles.map((p) => ({ kind: p.kind, handle: p.handle, items: p.items as unknown as ProfileItem[], fetchedAt: p.fetchedAt.toISOString() }))} />
    </>
  );
}
