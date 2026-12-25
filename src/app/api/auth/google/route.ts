import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { CALLBACK_PATH, FLOW_COOKIE, googleAuthUrl, googleClientId } from "@/lib/auth/google";
import { isRateLimited } from "@/lib/auth/rate-limit";

/** Sends the visitor to Google. The cookie ties the answer to this browser. */
export async function GET(request: NextRequest) {
  if (isRateLimited(request.headers)) redirect("/login?error=rateLimited");
  const clientId = googleClientId();
  if (!clientId) redirect("/login?error=googleFailed");
  const random = () => randomBytes(32).toString("base64url");
  const flow = { state: random(), nonce: random() };
  (await cookies()).set({ ...FLOW_COOKIE, value: JSON.stringify(flow), maxAge: 600 });
  redirect(googleAuthUrl(clientId, request.nextUrl.origin + CALLBACK_PATH, flow));
}
