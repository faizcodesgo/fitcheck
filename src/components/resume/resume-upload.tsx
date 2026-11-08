"use client";

import { useState } from "react";
import { api, errorMessage } from "@/client/api";
import { FileDrop } from "@/components/ui/file-drop";
import { useToast } from "@/components/ui/toast";

export interface UploadedResume {
  id: string;
  label: string;
}

interface Props {
  onUploaded: (resume: UploadedResume) => void;
  small?: boolean;
}

/** PDF/DOCX upload: the server extracts the text, splits it into sections and keeps no file. */
export function ResumeUpload({ onUploaded, small }: Props) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);

  const upload = async (file: File) => {
    setBusy(true);
    setError(null);
    setFileName(file.name);
    const form = new FormData();
    form.set("file", file);
    try {
      const saved = await api<UploadedResume>("/api/resumes", { form });
      toast(`"${saved.label}" uploaded and split into sections.`, { action: { label: "Check what we read", href: `/resumes/${saved.id}` } });
      onUploaded(saved);
    } catch (err) {
      setError(errorMessage(err));
      setFileName(null);
      toast("Couldn't read that resume. Nothing was saved.", { type: "error" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <FileDrop
      accept={["pdf", "docx"]}
      small={small}
      busy={busy}
      error={error}
      fileName={fileName}
      title={
        fileName && !busy ? (
          <>
            <span className="mono">{fileName}</span> uploaded · <u>add another</u>
          </>
        ) : (
          <>
            Drop your resume here, or <u>choose a file</u>
          </>
        )
      }
      sub="PDF or DOCX, up to 5 MB. Text-based files work best. We keep the text, not the file."
      onFile={upload}
    />
  );
}
