import Link from "next/link";
import { PublicBar } from "@/components/shell/public-bar";
import { EmptySearchArt, EmptyState } from "@/components/ui/states";

export default function NotFound() {
  return (
    <>
      <PublicBar />
      <main id="main" tabIndex={-1}>
        <EmptyState
          art={<EmptySearchArt />}
          title="This page isn't here"
          actions={
            <Link className="btn" href="/dashboard">
              Go to your resumes
            </Link>
          }
        >
          <p>The link may be old, or the resume, report or job it pointed to was deleted. Anything that belongs to someone else also shows up as missing.</p>
        </EmptyState>
      </main>
    </>
  );
}
