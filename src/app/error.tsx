"use client";

import Link from "next/link";
import { ErrorCard } from "@/components/ui/states";

export default function RootError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main id="main" tabIndex={-1}>
      <ErrorCard
        title="This page broke on our side"
        actions={
          <>
            <button className="btn" type="button" onClick={reset}>
              Try again
            </button>
            <Link className="btn btn-ghost" href="/">
              Back to the start
            </Link>
          </>
        }
      >
        Nothing you saved is lost. If it keeps happening, wait a minute and reload; the database may be waking up.
      </ErrorCard>
    </main>
  );
}
