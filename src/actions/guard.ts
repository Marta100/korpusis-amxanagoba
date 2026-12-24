import "server-only";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import type { ActionResult, Author, Role, UserDoc } from "@/lib/types";

export const fail = (error: string): ActionResult => ({ ok: false, error });

export const statusNoteSchema = z.string().trim().max(500);

/** "12.50" or "12,50" GEL to tetri; NaN when it is not a valid amount. */
export const parseGel = (value: unknown) => {
  const text = String(value ?? "").trim().replace(",", ".");
  return /^\d{1,7}(\.\d{1,2})?$/.test(text) ? Math.round(Number(text) * 100) : NaN;
};

export const authorOf = (user: UserDoc): Author => ({
  userId: user._id, name: user.name, role: user.role, apartmentNumber: user.apartmentNumber,
});

/** Server Actions are public endpoints, so every one that needs a user goes through here. */
export async function withUser(role: Role | "any", run: (user: UserDoc) => Promise<ActionResult>): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return fail("unauthorized");
  if (role !== "any" && user.role !== role) return fail("forbidden");
  const result = await run(user);
  if (result.ok) revalidatePath("/", "layout");
  return result;
}
