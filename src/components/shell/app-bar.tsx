import Link from "next/link";
import { signOutAction } from "@/app/(auth)/actions";
import { BrandMark, GearIcon } from "@/components/ui/icons";
import { NavTabs } from "./nav-tabs";
import { SignOutButton } from "./sign-out-button";
import { ThemeButton } from "./theme-button";

export function AppBar({ name }: { name: string }) {
  return (
    <header className="topbar has-tabs">
      <div className="topbar-row">
        <Link className="brand" href="/dashboard" aria-label="FitCheck, your resumes">
          <BrandMark />
          <span>FitCheck</span>
        </Link>
        <div className="top-actions">
          <span className="user-name" title={name}>
            {name}
          </span>
          <ThemeButton />
          <Link className="top-btn" href="/settings" aria-label="Settings">
            <GearIcon />
            <span className="lbl">Settings</span>
          </Link>
          <form action={signOutAction}>
            <SignOutButton />
          </form>
        </div>
      </div>
      <NavTabs />
    </header>
  );
}
