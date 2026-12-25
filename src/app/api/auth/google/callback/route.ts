import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { CALLBACK_PATH, fetchGoogleProfile, FLOW_COOKIE, FLOW_PATH, googleClient, type GoogleFlow, type GoogleProfile } from "@/lib/auth/google";
import { findGoogleUser } from "@/lib/auth/providers/google";
import { createSession, saveGoogleSignUp } from "@/lib/auth/session";

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams;
  const jar = await cookies();
  const saved = jar.get(FLOW_COOKIE)?.value;
  jar.delete({ name: FLOW_COOKIE, path: FLOW_PATH }); // each attempt works once
  if (query.get("error") === "access_denied") redirect("/login"); // the visitor pressed Cancel

  const profile = await readAnswer(saved, query, request.nextUrl.origin + CALLBACK_PATH);
  if (!profile) redirect("/login?error=googleFailed");

  const result = await findGoogleUser(profile);
  if (!result) {
    await saveGoogleSignUp(profile);
    redirect("/signup?google=1");
  }
  if (!result.ok) redirect(`/login?error=${result.error}`);
  await createSession(result.user._id);
  redirect("/dashboard");
}

async function readAnswer(saved: string | undefined, query: URLSearchParams, redirectUri: string): Promise<GoogleProfile | null> {
  const client = googleClient();
  const code = query.get("code");
  if (!client || !saved || !code) return null;
  try {
    const flow: GoogleFlow = JSON.parse(saved);
    if (!flow.state || flow.state !== query.get("state")) return null;
    return await fetchGoogleProfile(client, redirectUri, code, flow);
  } catch (error) {
    console.error("[google]", error instanceof Error ? error.message : error);
    return null;
  }
}
