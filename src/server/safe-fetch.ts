import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { HttpError } from "./errors";

const MAX_BYTES = 1_500_000;

function isPrivate(ip: string): boolean {
  if (isIP(ip) === 6) {
    const v = ip.toLowerCase();
    if (v.startsWith("::ffff:")) return isPrivate(v.slice(7));
    return v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80");
  }
  const [a, b] = ip.split(".").map(Number) as [number, number];
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
}

/**
 * Fetches a page a student typed in, refusing anything that resolves to a private or loopback
 * address so the server can't be pointed at its own network (SSRF). Redirects are followed by hand
 * so each hop is checked too.
 */
export async function fetchPublicPage(raw: string): Promise<{ url: URL; html: string }> {
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    throw new HttpError(400, "That doesn't look like a web address.");
  }
  for (let hop = 0; hop < 4; hop++) {
    if (url.protocol !== "https:" && url.protocol !== "http:") throw new HttpError(400, "Only http and https links can be imported.");
    if (url.username || url.password || (url.port && !["80", "443"].includes(url.port))) throw new HttpError(400, "That link can't be imported.");
    const addresses = await lookup(url.hostname, { all: true }).catch(() => []);
    if (addresses.length === 0) throw new HttpError(422, `${url.hostname} doesn't exist. Check the spelling.`);
    if (addresses.some((a) => isPrivate(a.address))) throw new HttpError(400, "That address points to a private network and can't be imported.");

    const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(10_000), headers: { "user-agent": "FitCheck portfolio importer", accept: "text/html" } }).catch(() => {
      throw new HttpError(504, `${url.hostname} didn't respond. Is the site up?`);
    });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      url = new URL(res.headers.get("location")!, url);
      continue;
    }
    if (!res.ok) throw new HttpError(422, `${url.hostname} answered with an error (${res.status}).`);
    if (!(res.headers.get("content-type") ?? "").includes("html")) throw new HttpError(422, "That link isn't a web page.");
    const text = await res.text();
    return { url, html: text.slice(0, MAX_BYTES) };
  }
  throw new HttpError(422, "That link redirects too many times.");
}
