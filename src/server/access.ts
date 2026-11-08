import { notFound } from "./errors";

interface OwnedDelegate<T> {
  findFirst(args: { where: { id: string; userId: string } }): PromiseLike<T | null>;
}

/**
 * Every lookup of a user's private record goes through here: the query always filters on userId,
 * so someone else's id behaves exactly like an id that doesn't exist (404, never 403, so ids can't be probed).
 */
export async function findOwned<T>(delegate: OwnedDelegate<T>, userId: string, id: string, what: string): Promise<T> {
  const row = await delegate.findFirst({ where: { id, userId } });
  if (!row) throw notFound(what);
  return row;
}
