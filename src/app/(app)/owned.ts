import { notFound } from "next/navigation";
import { HttpError } from "@/server/errors";

/** Runs an ownership-checked lookup; a 404 from the server layer becomes the not-found page. */
export async function ownedOr404<T>(load: () => Promise<T>): Promise<T> {
  try {
    return await load();
  } catch (err) {
    if (err instanceof HttpError && err.status === 404) notFound();
    throw err;
  }
}
