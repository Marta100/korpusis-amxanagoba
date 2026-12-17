import "server-only";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import type { ActionResult, Author, Role, UserDoc } from "@/lib/types";

export const fail = (error: string): ActionResult => ({ ok: false, error });

export const statusNoteSchema = z.string().trim().max(500);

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
