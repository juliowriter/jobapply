import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

/**
 * Parse and validate a JSON request body.
 *
 * Returns `{ data }` on success or `{ error }` (a 400 NextResponse) on bad
 * JSON or schema mismatch, so callers can do:
 *
 *   const parsed = await parseBody(req, Schema);
 *   if ("error" in parsed) return parsed.error;
 *   const body = parsed.data;
 *
 * Unknown keys are stripped (zod's default), so a client can never smuggle
 * extra columns such as `credits` or `isAdmin` into an update.
 */
export async function parseBody<S extends z.ZodType>(
  req: NextRequest,
  schema: S,
): Promise<{ data: z.infer<S> } | { error: NextResponse }> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return { error: NextResponse.json({ error: "Invalid request body" }, { status: 400 }) };
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    const issue = result.error.issues[0];
    const field = issue?.path?.length ? issue.path.join(".") : "body";
    return {
      error: NextResponse.json(
        { error: `Invalid ${field}: ${issue?.message ?? "invalid value"}` },
        { status: 400 },
      ),
    };
  }
  return { data: result.data };
}

/** Parse a positive integer route param (e.g. params.id); null if invalid. */
export function parseId(value: string | undefined): number | null {
  if (!value || !/^\d+$/.test(value)) return null;
  const n = Number(value);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

// Reusable field schemas
export const zId = z.coerce.number().int().positive();
export const zShortText = (max = 255) => z.string().trim().max(max);
export const zOptionalText = (max = 5000) => z.string().max(max).nullable().optional();
/** Accepts "YYYY-MM-DD", ISO strings, or null/empty. */
export const zDateString = z
  .union([z.string().max(40), z.null()])
  .optional()
  .refine((v) => v === undefined || v === null || v === "" || !isNaN(new Date(v).getTime()), "Invalid date");

/**
 * Boolean that also accepts MariaDB's 0/1 (and "true"/"false"), because several
 * pages echo DB rows straight back to the API.
 */
export const zBool = z.union([
  z.boolean(),
  z.literal(0).transform(() => false),
  z.literal(1).transform(() => true),
  z.literal("true").transform(() => true),
  z.literal("false").transform(() => false),
]);
