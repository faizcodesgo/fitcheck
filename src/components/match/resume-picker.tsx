"use client";

import { shortDate } from "@/client/format";
import { ResumeUpload, type UploadedResume } from "@/components/resume/resume-upload";

export interface PickableResume {
  id: string;
  label: string;
  createdAt: string;
}

interface Props {
  resumes: PickableResume[];
  value: string | null;
  onChange: (id: string) => void;
  onUploaded: (r: UploadedResume) => void;
  invalid?: boolean;
}

export function ResumePicker({ resumes, value, onChange, onUploaded, invalid }: Props) {
  return (
    <>
      {resumes.length > 0 && (
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="sr-only">Pick a resume version</legend>
          <div className={invalid ? "pick-list is-bad" : "pick-list"}>
            {resumes.map((r) => (
              <label key={r.id} className="pick">
                <input type="radio" name="resume" value={r.id} checked={value === r.id} onChange={() => onChange(r.id)} />
                <span>
                  <span className="pick-name">{r.label}</span>
                  <span className="sub">Saved {shortDate(r.createdAt)}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {resumes.length > 0 && <p className="or-rule">or upload a new version</p>}
      <ResumeUpload small={resumes.length > 0} onUploaded={onUploaded} />
    </>
  );
}
