"use server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getBuilding } from "@/lib/data";
import { collections } from "@/lib/db";
import { saveImage } from "@/lib/files";
import { undoLastStatus } from "@/lib/issue-status";
import { ISSUE_CATEGORIES, ISSUE_STATUSES, PRIORITIES, type ActionResult, type IssueStatus } from "@/lib/types";
import { authorOf, fail, statusNoteSchema, withUser } from "./guard";

const issueSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(3).max(2000),
  location: z.string().trim().min(2).max(120),
  category: z.enum(ISSUE_CATEGORIES),
  priority: z.enum(PRIORITIES),
});

export async function createIssue(form: FormData): Promise<ActionResult> {
  return withUser("any", async (user) => {
    const input = issueSchema.safeParse(Object.fromEntries(form));
    if (!input.success) return fail("invalid");
    const floorText = String(form.get("floor") ?? "");
    const floor = floorText === "" ? null : Number(floorText);
    if (floor !== null && (!Number.isInteger(floor) || floor < 0 || floor > (await getBuilding(user)).floors)) return fail("invalid");
    const image = await saveImage(user, form.get("photo"));
    if (image.error) return fail(image.error);

    const now = new Date();
    const _id = randomUUID();
    const author = authorOf(user);
    await (await collections()).issues.insertOne({
      _id, buildingId: user.buildingId, ...input.data, floor, status: "new", reporter: author, votes: [user._id],
      history: [{ status: "new", at: now, by: author }], comments: [], createdAt: now, updatedAt: now,
      ...(image.url ? { photoUrl: image.url } : {}),
    });
    return { ok: true, id: _id };
  });
}

export async function setIssueStatus(id: string, status: IssueStatus, note = ""): Promise<ActionResult> {
  return withUser("chairperson", async (user) => {
    const text = statusNoteSchema.safeParse(note);
    if (!ISSUE_STATUSES.includes(status) || !text.success) return fail("invalid");
    const { issues } = await collections();
    const filter = { _id: String(id), buildingId: user.buildingId };
    const now = new Date();
    // The $ne condition keeps a double click from adding the same history entry twice.
    const result = await issues.updateOne({ ...filter, status: { $ne: status } }, {
      $set: { status, updatedAt: now },
      $push: { history: { status, at: now, by: authorOf(user), ...(text.data ? { note: text.data } : {}) } },
    });
    return result.matchedCount || (await issues.countDocuments(filter)) ? { ok: true } : fail("notFound");
  });
}

/** Takes back the chairperson's own latest change, so a slip does not stay in the public history. */
export async function undoIssueStatus(id: string, status: IssueStatus): Promise<ActionResult> {
  return withUser("chairperson", async (user) => {
    const { issues } = await collections();
    const issue = await issues.findOne({ _id: String(id), buildingId: user.buildingId });
    if (!issue) return fail("notFound");
    // Already gone. Common in the demo without a database, where each server instance has its own data.
    if (issue.status !== status) return { ok: true };
    const now = new Date();
    const history = undoLastStatus(issue.history, user._id, now);
    if (!history) return fail("undoExpired");
    // Matching updatedAt makes this fail, not overwrite, if the issue changed in between.
    const result = await issues.updateOne(
      { _id: issue._id, buildingId: user.buildingId, updatedAt: issue.updatedAt },
      { $set: { status: history.at(-1)!.status, history, updatedAt: now } },
    );
    return result.matchedCount ? { ok: true } : fail("generic");
  });
}

export async function setVote(id: string, voted: boolean): Promise<ActionResult> {
  return withUser("any", async (user) => {
    const result = await (await collections()).issues.updateOne(
      { _id: String(id), buildingId: user.buildingId },
      voted ? { $addToSet: { votes: user._id } } : { $pull: { votes: user._id } },
    );
    return result.matchedCount ? { ok: true } : fail("notFound");
  });
}

export async function addComment(form: FormData): Promise<ActionResult> {
  return withUser("any", async (user) => {
    const text = z.string().trim().min(1).max(1000).safeParse(form.get("text"));
    if (!text.success) return fail("invalid");
    const now = new Date();
    const result = await (await collections()).issues.updateOne(
      { _id: String(form.get("issueId")), buildingId: user.buildingId },
      { $push: { comments: { id: randomUUID(), author: authorOf(user), text: text.data, at: now } }, $set: { updatedAt: now } },
    );
    return result.matchedCount ? { ok: true } : fail("notFound");
  });
}
