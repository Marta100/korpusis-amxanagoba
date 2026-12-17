import { jwtVerify, SignJWT } from "jose";
import { isDemoOnly } from "../config";

// Only signing and verifying live here (no database), so proxy.ts can use it too.
export const SESSION_COOKIE = "korpusi_session";
export const SESSION_SECONDS = 60 * 60 * 24 * 7;

function secret(): Uint8Array {
  const value = process.env.JWT_SECRET;
  if (value && value.length >= 32) return new TextEncoder().encode(value);
  // The public fallback below is safe only while there are no real accounts or data to protect.
  if (process.env.NODE_ENV === "production" && !isDemoOnly()) throw new Error("JWT_SECRET must be set to at least 32 characters.");
  return new TextEncoder().encode("public-fallback-for-demo-and-local-development-only");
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
