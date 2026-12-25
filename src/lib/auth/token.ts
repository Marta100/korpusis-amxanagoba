import { jwtVerify, SignJWT } from "jose";
import type { GoogleProfile } from "./google";

// Only signing and verifying live here (no database), so proxy.ts can use it too.
export const SESSION_COOKIE = "korpusi_session";
export const SESSION_SECONDS = 60 * 60 * 24 * 7;
export const GOOGLE_SIGN_UP_SECONDS = 60 * 30;

function secret(): Uint8Array {
  const value = process.env.JWT_SECRET;
  if (value && value.length >= 32) return new TextEncoder().encode(value);
  // The public fallback below is safe only with the temporary local database.
  if (process.env.NODE_ENV === "production" || process.env.MONGODB_URI) throw new Error("JWT_SECRET must be set to at least 32 characters.");
  return new TextEncoder().encode("public-fallback-for-local-development-only");
}

/** The token holds only the user id; role and building are read fresh from the database. */
export function signToken(userId: string): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_SECONDS}s`)
    .sign(secret());
}

/**
 * Carries a new Google user's verified details to the sign-up form. It has no subject, so it never works as a session,
 * and its audience keeps a session token from working here.
 */
export function signGoogleSignUp(profile: GoogleProfile): Promise<string> {
  return new SignJWT({ ...profile })
    .setProtectedHeader({ alg: "HS256" })
    .setAudience("google-sign-up")
    .setExpirationTime(`${GOOGLE_SIGN_UP_SECONDS}s`)
    .sign(secret());
}

export async function verifyGoogleSignUp(token: string | undefined): Promise<GoogleProfile | null> {
  if (!token) return null;
  const key = secret();
  try {
    const { payload } = await jwtVerify<GoogleProfile>(token, key, { algorithms: ["HS256"], audience: "google-sign-up" });
    return { googleId: payload.googleId, email: payload.email, name: payload.name };
  } catch {
    return null;
  }
}

export async function verifyToken(token: string | undefined): Promise<string | null> {
  if (!token) return null;
  const key = secret(); // outside try: a missing secret must fail loudly
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
    return payload.sub ?? null;
  } catch {
    return null;
  }
}
