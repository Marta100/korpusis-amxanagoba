"use server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { collections } from "@/lib/db";
import { PRIORITIES, SUGGESTION_CATEGORIES, SUGGESTION_STATUSES, type ActionResult, type Priority, type SuggestionStatus } from "@/lib/types";
import { authorOf, fail, statusNoteSchema, withUser } from "./guard";

const suggestionSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(3).max(2000),
  category: z.enum(SUGGESTION_CATEGORIES),
});

export async function createSuggestion(form: FormData): Promise<ActionResult> {
  return withUser("any", async (user) => {
    const input = suggestionSchema.safeParse(Object.fromEntries(form));
    if (!input.success) return fail("invalid");
    await (await collections()).suggestions.insertOne({
      _id: randomUUID(), buildingId: user.buildingId, ...input.data, priority: null, status: "new",
      author: authorOf(user), votes: [user._id], createdAt: new Date(),
    });
    return { ok: true };
  });
}

const changeSchema = z.union([
  z.object({ status: z.enum(SUGGESTION_STATUSES), statusNote: statusNoteSchema.default("") }),
  z.object({ priority: z.enum(PRIORITIES).nullable() }),
]);

export async function updateSuggestion(id: string, change: { status: SuggestionStatus; statusNote?: string } | { priority: Priority | null }): Promise<ActionResult> {
  return withUser("chairperson", async (user) => {
    const input = changeSchema.safeParse(change);
    if (!input.success) return fail("invalid");
    const result = await (await collections()).suggestions.updateOne({ _id: String(id), buildingId: user.buildingId }, { $set: input.data });
    return result.matchedCount ? { ok: true } : fail("notFound");
  });
}

export async function setSuggestionVote(id: string, voted: boolean): Promise<ActionResult> {
  return withUser("any", async (user) => {
    const result = await (await collections()).suggestions.updateOne(
      { _id: String(id), buildingId: user.buildingId },
      voted ? { $addToSet: { votes: user._id } } : { $pull: { votes: user._id } },
    );
    return result.matchedCount ? { ok: true } : fail("notFound");
  });
}
