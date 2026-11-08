import type { Metadata } from "next";
import { SettingsView } from "@/components/settings/settings-view";
import { dataSummary } from "@/server/account";
import { requireUser } from "../require-user";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  const summary = await dataSummary(user.id);
  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">Settings</p>
          <h1 className="h1">Theme, privacy and your data</h1>
        </div>
      </div>
      <SettingsView summary={summary} email={user.email} />
    </>
  );
}
