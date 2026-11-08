import { redirect } from "next/navigation";
import { cache } from "react";
import { currentUser, type SessionUser } from "@/server/auth";

/** The signed-in user for this request, looked up once even when the layout and page both ask. */
export const requireUser = cache(async (): Promise<SessionUser> => {
  const user = await currentUser();
  if (!user) redirect("/login");
  return user;
});
