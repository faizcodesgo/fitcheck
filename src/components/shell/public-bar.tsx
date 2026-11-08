import Link from "next/link";
import { BrandMark } from "@/components/ui/icons";
import { ThemeButton } from "./theme-button";

/** Top bar for signed-out pages: brand and theme only. */
export function PublicBar() {
  return (
    <header className="topbar">
      <div className="topbar-row">
        <Link className="brand" href="/" aria-label="FitCheck home">
          <BrandMark />
          <span>FitCheck</span>
        </Link>
        <div className="top-actions">
          <ThemeButton />
        </div>
      </div>
    </header>
  );
}
