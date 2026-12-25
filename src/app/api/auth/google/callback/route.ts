import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { FLOW_COOKIE, googleClientId, verifyIdToken, type GoogleFlow, type GoogleProfile } from "@/lib/auth/google";
import { findGoogleUser } from "@/lib/auth/providers/google";
import { createSession, saveGoogleSignUp } from "@/lib/auth/session";

export async function POST(request: NextRequest) {
  // 303 makes the browser open the next page with GET instead of posting the token to it.
  const go = (path: string) => NextResponse.redirect(new URL(path, request.nextUrl.origin), 303);
  const form = await request.formData();
  const jar = await cookies();
  const saved = jar.get(FLOW_COOKIE.name)?.value;
  jar.set({ ...FLOW_COOKIE, value: "", maxAge: 0 }); // each attempt works once
  if (form.get("error") === "access_denied") return go("/login"); // the visitor pressed Cancel

  const profile = await readAnswer(saved, form);
  if (!profile) return go("/login?error=googleFailed");

  const result = await findGoogleUser(profile);
  if (!result) {
    await saveGoogleSignUp(profile);
    return go("/signup?google=1");
  }
  if (!result.ok) return go(`/login?error=${result.error}`);
  await createSession(result.user._id);
  return go("/dashboard");
}

async function readAnswer(saved: string | undefined, form: FormData): Promise<GoogleProfile | null> {
  const clientId = googleClientId();
  const idToken = form.get("id_token");
  if (!clientId || !saved || typeof idToken !== "string") return null;
  try {
    const flow: GoogleFlow = JSON.parse(saved);
    if (!flow.state || !flow.nonce || flow.state !== form.get("state")) return null;
    return await verifyIdToken(idToken, clientId, flow.nonce);
  } catch (error) {
    console.error("[google]", error instanceof Error ? error.message : error);
    return null;
  }
}
