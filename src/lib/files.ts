import "server-only";
import { Binary } from "mongodb";
import { randomUUID } from "node:crypto";
import { collections } from "./db";
import type { UserDoc } from "./types";

const MAX_BYTES = 2 * 1024 * 1024;

/** Trusts the file's bytes, not its claimed type. SVG is refused because it can carry scripts. */
function detectImage(b: Buffer): string | null {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") return "image/webp";
  return null;
}

/** Returns the image URL, nothing when no file was chosen, or an error key. */
export async function saveImage(user: UserDoc, value: FormDataEntryValue | null): Promise<{ url?: string; error?: string }> {
  if (!(value instanceof File) || value.size === 0) return {};
  if (value.size > MAX_BYTES) return { error: "imageTooLarge" };
  const bytes = Buffer.from(await value.arrayBuffer());
  const contentType = detectImage(bytes);
  if (!contentType) return { error: "imageType" };
  const _id = randomUUID();
  await (await collections()).files.insertOne({
    _id, buildingId: user.buildingId, contentType, data: new Binary(bytes), uploadedBy: user._id, createdAt: new Date(),
  });
  return { url: `/api/files/${_id}` };
}

export async function deleteImage(user: UserDoc, url: string | undefined) {
  if (!url?.startsWith("/api/files/")) return; // seeded images are static files
  await (await collections()).files.deleteOne({ _id: url.slice("/api/files/".length), buildingId: user.buildingId });
}
