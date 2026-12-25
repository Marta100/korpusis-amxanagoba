import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";

// Google's OpenID Connect sign-in. Google posts a signed ID token straight to the callback, so no client secret is needed.
// No database or cookies here, so it can be tested alone.
export const FLOW_COOKIE = {
  name: "korpusi_google_flow", path: "/api/auth/google", httpOnly: true,
  // Google's answer is a POST from another site; browsers attach only SameSite=None cookies to that, and those must be Secure.
  sameSite: "none", secure: true,
} as const;
export const CALLBACK_PATH = "/api/auth/google/callback";

export interface GoogleProfile { googleId: string; email: string; name: string }
export interface GoogleFlow { state: string; nonce: string }

const googleKeys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));

/** Empty until it is set; the Google button stays hidden then. */
export const googleClientId = () => process.env.GOOGLE_CLIENT_ID;

export function googleAuthUrl(clientId: string, redirectUri: string, { state, nonce }: GoogleFlow): string {
  return `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    client_id: clientId, redirect_uri: redirectUri, response_type: "id_token", response_mode: "form_post",
    scope: "openid email profile", state, nonce, prompt: "select_account",
  })}`;
}

/** Returns who signed in. Throws if the token was not made by Google for this app and this attempt. */
export async function verifyIdToken(idToken: string, clientId: string, nonce: string, keys: JWTVerifyGetKey = googleKeys): Promise<GoogleProfile> {
  const { payload } = await jwtVerify(idToken, keys, {
    algorithms: ["RS256"], audience: clientId, issuer: ["https://accounts.google.com", "accounts.google.com"], requiredClaims: ["exp", "sub"],
  });
  if (payload.nonce !== nonce) throw new Error("Google ID token has the wrong nonce.");
  if (payload.email_verified !== true || typeof payload.email !== "string") throw new Error("Google has not verified this email.");
  return { googleId: payload.sub!, email: payload.email.toLowerCase(), name: typeof payload.name === "string" ? payload.name.slice(0, 80) : "" };
}
