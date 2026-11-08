"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, errorMessage } from "@/client/api";
import { JD_MAX, JD_MIN } from "@/client/constants";
import { cx } from "@/client/cx";
import { prefersReducedMotion, shake } from "@/client/spring";
import { Button } from "@/components/ui/button";
import { CardSkeleton } from "@/components/ui/skeletons";
import { ErrorCard } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { ResumePicker, type PickableResume } from "./resume-picker";

const STATUS = [
  "Reading the job description…",
  "Pulling out must-haves and nice-to-haves…",
  "Comparing your resume lines with the JD by meaning…",
  "Working out the four parts of the score…",
  "Almost there. Free-tier AI can take up to 20 seconds…",
];

interface Created {
  matchId: string;
  notice: string | null;
}

type Errors = Partial<Record<"resume" | "jd" | "link", string>>;

export function NewMatchForm({ initialResumes, preselect }: { initialResumes: PickableResume[]; preselect: string | null }) {
  const router = useRouter();
  const toast = useToast();
  const outRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [resumes, setResumes] = useState(initialResumes);
  const [resumeId, setResumeId] = useState<string | null>(preselect ?? initialResumes[0]?.id ?? null);
  const [jd, setJd] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [link, setLink] = useState("");
  const [errs, setErrs] = useState<Errors>({});
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const jdLen = jd.trim().length;

  useEffect(() => {
    if (!pending) return;
    const t = setInterval(() => setStep((s) => Math.min(s + 1, STATUS.length - 1)), 3000);
    return () => clearInterval(t);
  }, [pending]);

  const validate = (): Errors => {
    const e: Errors = {};
    if (!resumeId) e.resume = "Pick a resume version, or upload one.";
    if (jdLen < JD_MIN) e.jd = `Paste the full job description, including requirements. ${JD_MIN - jdLen} more characters needed.`;
    if (jdLen > JD_MAX) e.jd = "That's longer than any real JD. Paste just the job description.";
    if (link.trim() && !/^https?:\/\/\S+\.\S+/i.test(link.trim())) e.link = "Links start with http:// or https://";
    return e;
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (pending) return;
    const found = validate();
    setErrs(found);
    if (Object.keys(found).length) {
      if (formRef.current) shake(formRef.current);
      formRef.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
      return;
    }
    setPending(true);
    setFailure(null);
    setStep(0);
    requestAnimationFrame(() => outRef.current?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" }));
    try {
      const res = await api<Created>("/api/jobs", { json: { company: company.trim(), role: role.trim(), sourceUrl: link.trim() || undefined, text: jd.trim(), resumeId } });
      if (res.notice) toast(res.notice, { type: "info", timeout: 8000 });
      router.push(`/match/${res.matchId}`);
    } catch (err) {
      setFailure(errorMessage(err));
      setPending(false);
      toast("The match didn't run. Your job description is still here.", { type: "error" });
    }
  };

  return (
    <>
      <ol className="steps" aria-label="Progress">
        <li className={cx("is-on", resumeId && "is-done")}>
          <span className="mono">1</span>Resume
        </li>
        <li className={cx(resumeId && "is-on", jdLen >= JD_MIN && "is-done")}>
          <span className="mono">2</span>Job description
        </li>
        <li className={cx(pending && "is-on")}>
          <span className="mono">3</span>Report
        </li>
      </ol>

      <form ref={formRef} className="new-grid" noValidate onSubmit={submit}>
        <div className="card pad">
          <h2 className="h3">1 · Your resume</h2>
          <ResumePicker
            resumes={resumes}
            value={resumeId}
            invalid={!!errs.resume}
            onChange={(id) => {
              setResumeId(id);
              setErrs((p) => ({ ...p, resume: undefined }));
            }}
            onUploaded={(r) => {
              setResumes((list) => [{ id: r.id, label: r.label, createdAt: new Date().toISOString() }, ...list]);
              setResumeId(r.id);
              setErrs((p) => ({ ...p, resume: undefined }));
            }}
          />
          <p className="err" role="alert">
            {errs.resume}
          </p>
        </div>

        <div className="card pad">
          <h2 className="h3">2 · Job description</h2>
          <div className="field">
            <label htmlFor="jd">Paste the full JD, including responsibilities and requirements</label>
            <textarea
              id="jd"
              rows={10}
              value={jd}
              maxLength={JD_MAX + 1000}
              aria-invalid={errs.jd ? true : undefined}
              aria-describedby="jd-count jd-err"
              placeholder="e.g. We're hiring a Backend Developer Intern to design and maintain REST APIs in Node.js…"
              onChange={(e) => {
                setJd(e.target.value);
                if (errs.jd && e.target.value.trim().length >= JD_MIN) setErrs((p) => ({ ...p, jd: undefined }));
              }}
            />
            <div className="field-foot">
              <p className="err" id="jd-err" role="alert">
                {errs.jd}
              </p>
              <span className={cx("mono small", jdLen >= JD_MIN ? "muted" : "pen-text")} id="jd-count">
                {jdLen} / {JD_MIN} min
              </span>
            </div>
          </div>
          <div className="opt-grid">
            <div className="field">
              <label htmlFor="company">
                Company <span className="hint">optional</span>
              </label>
              <input id="company" value={company} maxLength={120} onChange={(e) => setCompany(e.target.value)} autoComplete="organization" />
            </div>
            <div className="field">
              <label htmlFor="role">
                Role <span className="hint">optional</span>
              </label>
              <input id="role" value={role} maxLength={160} onChange={(e) => setRole(e.target.value)} />
            </div>
            <div className="field wide">
              <label htmlFor="link">
                Link to the posting <span className="hint">optional</span>
              </label>
              <input id="link" type="url" inputMode="url" value={link} maxLength={500} placeholder="https://" aria-invalid={errs.link ? true : undefined} aria-describedby="link-err" onChange={(e) => setLink(e.target.value)} />
              <p className="err" id="link-err" role="alert">
                {errs.link}
              </p>
            </div>
          </div>
          <p className="muted small" style={{ marginTop: 12 }}>
            Leave company and role blank and we&apos;ll read them from the JD.
          </p>
        </div>

        <div className="submit-row">
          <Button type="submit" size="lg" pending={pending}>
            Read both and match
          </Button>
          <p className="muted small">Takes 5 to 20 seconds. Nothing is shared with the company.</p>
        </div>
      </form>

      <div ref={outRef} className="pending-out" aria-live="polite" style={{ scrollMarginTop: 120 }}>
        {pending && (
          <div aria-busy="true">
            <p className="sk-status">{STATUS[step]}</p>
            <div className="sk-grid mt">
              <CardSkeleton lines={4} chips />
              <CardSkeleton lines={5} chips />
            </div>
          </div>
        )}
        {failure && !pending && (
          <ErrorCard
            title="We couldn't run that match"
            actions={
              <Button onClick={() => formRef.current?.requestSubmit()} pending={pending}>
                Try again
              </Button>
            }
          >
            {failure}
          </ErrorCard>
        )}
      </div>
    </>
  );
}
