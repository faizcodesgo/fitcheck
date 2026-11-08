import type { ReactNode } from "react";
import { AppBar } from "@/components/shell/app-bar";
import { requireUser } from "./require-user";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  return (
    <>
      <AppBar name={user.name} />
      <main id="main" tabIndex={-1}>
        {children}
      </main>
    </>
  );
}
