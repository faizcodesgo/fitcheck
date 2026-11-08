import { PublicBar } from "@/components/shell/public-bar";
import { AuthCard } from "./auth-card";
import { DemoSheet } from "./demo-sheet";

const PROMISES = [
  { n: "01", strong: "A score you can audit.", rest: " Four parts, each with its weight and formula. No magic number." },
  { n: "02", strong: "Missing must-haves, flagged before an ATS filters you out.", rest: "" },
  { n: "03", strong: "Rewrites that never make things up.", rest: " Where a number is needed, you fill in the real one." },
];

export function Landing() {
  return (
    <>
      <PublicBar />
      <main id="main" tabIndex={-1}>
        <div className="landing">
          <div className="landing-copy">
            <p className="eyebrow">For internship and placement season</p>
            <h1 className="display">Your resume, marked up against the job you actually want.</h1>
            <p className="lede">
              Paste a job description. FitCheck shows the skills it expects, which ones your resume already proves, and how to phrase the rest. Every number comes with the maths behind it.
            </p>
            <ol className="promises">
              {PROMISES.map((p) => (
                <li key={p.n}>
                  <span className="mono">{p.n}</span>
                  <div>
                    <strong>{p.strong}</strong>
                    {p.rest}
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <AuthCard />
          <DemoSheet />
        </div>
      </main>
    </>
  );
}
