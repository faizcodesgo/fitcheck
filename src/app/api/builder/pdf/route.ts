import { placeholdersIn } from "@/lib/bullets/fabrication";
import { builderInputSchema } from "@/lib/validation";
import { buildFor } from "@/server/builder";
import { HttpError } from "@/server/errors";
import { readJson, withUser } from "@/server/http";
import { renderResumePdf } from "@/server/pdf";

export const POST = withUser(async (req, userId) => {
  const { track, baseResumeId } = builderInputSchema.parse(await readJson(req));
  const built = await buildFor(userId, track, baseResumeId);
  const blanks = built.sections.flatMap((s) => s.lines).filter((l) => placeholdersIn(l.text).length > 0).length;
  // A resume with "[X%]" left in it would go out looking unfinished, so the download waits for real values.
  if (blanks > 0)
    throw new HttpError(422, `${blanks} line${blanks === 1 ? " still has a blank" : "s still have blanks"} like [X%]. Save it as a version, fill them in with the bullet improver, then download.`);
  const pdf = await renderResumePdf(built);
  const name = (built.contact.name ?? "resume").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "resume";
  return new Response(Buffer.from(pdf), { headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="${name}-${track}.pdf"` } });
});
