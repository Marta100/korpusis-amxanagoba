import { getCurrentUser } from "@/lib/auth/session";
import { collections } from "@/lib/db";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const { id } = await params;
  const file = await (await collections()).files.findOne({ _id: id, ...(user.role === "admin" ? {} : { buildingId: user.buildingId }) });
  if (!file) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(file.data.buffer), {
    headers: {
      "Content-Type": file.contentType,
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
