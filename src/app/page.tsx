import { redirect } from "next/navigation";
import { Landing } from "@/components/landing/landing";
import { currentUser } from "@/server/auth";

export default async function Home() {
  if (await currentUser()) redirect("/dashboard");
  return <Landing />;
}
