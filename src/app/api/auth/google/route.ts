import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { CALLBACK_PATH, FLOW_COOKIE, FLOW_PATH, googleAuthUrl, googleClient } from "@/lib/auth/google";

/** Sends the visitor to Google. The cookie ties the answer to this browser. */
export async function GET(request: NextRequest) {
  const client = googleClient();
  if (!client) redirect("/login?error=googleFailed");
  const random = () => randomBytes(32).toString("base64url");
  const flow = { state: random(), nonce: random(), verifier: random() };
  (await cookies()).set(FLOW_COOKIE, JSON.stringify(flow), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: FLOW_PATH, maxAge: 600,
  });
  redirect(googleAuthUrl(client.id, request.nextUrl.origin + CALLBACK_PATH, flow));
}
