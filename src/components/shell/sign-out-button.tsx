"use client";

import { useFormStatus } from "react-dom";

export function SignOutButton() {
  const { pending } = useFormStatus();
  return (
    <button className="top-btn" type="submit" disabled={pending} aria-busy={pending || undefined}>
      {pending ? "Signing out…" : "Sign out"}
    </button>
  );
}
