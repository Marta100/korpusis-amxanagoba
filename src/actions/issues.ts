"use server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getBuilding } from "@/lib/data";
import { collections } from "@/lib/db";
import { saveImage } from "@/lib/files";
import { ISSUE_CATEGORIES, ISSUE_STATUSES, PRIORITIES, type ActionResult, type IssueStatus, type UserDoc } from "@/lib/types";
import { fail, withUser } from "./guard";

const authorOf = (user: UserDoc) => ({
  userId: user._id, name: user.name, role: user.role, apartmentNumber: user.apartmentNumber,
});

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

export async function setIssueStatus(id: string, status: IssueStatus): Promise<ActionResult> {
  return withUser("chairperson", async (user) => {
    if (!ISSUE_STATUSES.includes(status)) return fail("invalid");
    const { issues } = await collections();
    const filter = { _id: String(id), buildingId: user.buildingId };
    const now = new Date();
    // The $ne condition keeps a double click from adding the same history entry twice.
    const result = await issues.updateOne({ ...filter, status: { $ne: status } }, {
      $set: { status, updatedAt: now },
      $push: { history: { status, at: now, by: authorOf(user) } },
    });
    return result.matchedCount || (await issues.countDocuments(filter)) ? { ok: true } : fail("notFound");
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
