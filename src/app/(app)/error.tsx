"use client";

import Link from "next/link";
import { ErrorCard } from "@/components/ui/states";

export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <ErrorCard
      title="We couldn't load this page"
      actions={
        <>
          <button className="btn" type="button" onClick={reset}>
            Try again
          </button>
          <Link className="btn btn-ghost" href="/dashboard">
            Back to resumes
          </Link>
        </>
      }
    >
      Your resumes, reports and tracker are safe. This is usually a slow database start or a dropped connection; trying again almost always works.
    </ErrorCard>
  );
}
