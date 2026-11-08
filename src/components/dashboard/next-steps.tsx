import Link from "next/link";

interface Props {
  linked: number;
  trackName: string | null;
}

export function NextSteps({ linked, trackName }: Props) {
  const steps = [
    { n: "01", href: "/profiles", title: "Connect profiles", body: "GitHub, LeetCode, Codeforces, portfolio, LinkedIn PDF", meta: `${linked} of 5 linked`, pen: linked === 0 },
    { n: "02", href: "/builder", title: "Build for a track", body: "Product, service, VLSI, PSU… each reads resumes differently", meta: trackName ?? "No track picked yet", pen: !trackName },
    { n: "03", href: "/openings", title: "Find openings", body: "Roles from public job boards, checked before they're shown", meta: trackName ? `For ${trackName}` : "Pick a track first, or browse product roles", pen: false },
  ];
  return (
    <section className="next" aria-labelledby="nextH">
      <h2 className="sr-only" id="nextH">
        Next steps
      </h2>
      {steps.map((s) => (
        <Link key={s.n} className="next-card card" href={s.href}>
          <span className="mono next-n">{s.n}</span>
          <span>
            <strong>{s.title}</strong>
            <span className="muted">{s.body}</span>
          </span>
          <span className={s.pen ? "next-meta mono pen-text" : "next-meta mono"}>{s.meta}</span>
        </Link>
      ))}
    </section>
  );
}
