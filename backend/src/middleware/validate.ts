import { z } from "zod";
import { ApiError } from "../errors";

/** Strict parsing also blocks NoSQL operator injection: objects never pass as strings. */
export function parse<T extends z.ZodTypeAny>(schema: T, input: unknown): z.infer<T> {
  const result = schema.safeParse(input ?? {});
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }));
    throw new ApiError(422, "VALIDATION_ERROR", details.map((d) => `${d.field || "body"}: ${d.message}`).join("; "), details);
  }
  return result.data;
}
export const objectId = z.string().regex(/^[a-f\d]{24}$/i, "must be a valid id");
export const paging = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
};
export const meta = (page: number, limit: number, total: number) => ({ page, limit, total, totalPages: Math.ceil(total / limit) });
