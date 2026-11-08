"use client";

import { useRouter } from "next/navigation";
import { ResumeUpload } from "@/components/resume/resume-upload";

/** Upload from the dashboard, then re-read the server data so the new version shows up. */
export function UploadRefresh({ small }: { small?: boolean }) {
  const router = useRouter();
  return <ResumeUpload small={small} onUploaded={() => router.refresh()} />;
}
