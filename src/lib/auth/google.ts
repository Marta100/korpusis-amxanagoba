import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";
import { createHash } from "node:crypto";

// Google's OpenID Connect sign-in (authorization code with PKCE). No database or cookies here, so it can be tested alone.
export const FLOW_COOKIE = "korpusi_google_flow";
export const FLOW_PATH = "/api/auth/google";
export const CALLBACK_PATH = "/api/auth/google/callback";

export interface GoogleProfile { googleId: string; email: string; name: string }

const googleKeys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));

/** Null until both settings are filled in; the Google button stays hidden then. */
export function googleClient() {
  const { GOOGLE_CLIENT_ID: id, GOOGLE_CLIENT_SECRET: secret } = process.env;
  return id && secret ? { id, secret } : null;
}

export interface GoogleFlow { state: string; nonce: string; verifier: string }

export function googleAuthUrl(clientId: string, redirectUri: string, flow: GoogleFlow): string {
  return `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    client_id: clientId, redirect_uri: redirectUri, response_type: "code", scope: "openid email profile",
    state: flow.state, nonce: flow.nonce, prompt: "select_account",
    code_challenge: createHash("sha256").update(flow.verifier).digest("base64url"), code_challenge_method: "S256",
  })}`;
}

/** Trades the one-time code for a signed ID token and returns who signed in. Throws if anything does not match. */
export async function fetchGoogleProfile(client: { id: string; secret: string }, redirectUri: string, code: string, flow: GoogleFlow) {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      client_id: client.id, client_secret: client.secret, code, code_verifier: flow.verifier, grant_type: "authorization_code", redirect_uri: redirectUri,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  const body = await response.json();
  if (!response.ok) throw new Error(`Google refused the sign-in code: ${body.error}`);
  return verifyIdToken(body.id_token, client.id, flow.nonce);
}

export async function verifyIdToken(idToken: string, clientId: string, nonce: string, keys: JWTVerifyGetKey = googleKeys): Promise<GoogleProfile> {
  const { payload } = await jwtVerify(idToken, keys, {
    algorithms: ["RS256"], audience: clientId, issuer: ["https://accounts.google.com", "accounts.google.com"], requiredClaims: ["exp", "sub"],
  });
  if (payload.nonce !== nonce) throw new Error("Google ID token has the wrong nonce.");
  if (payload.email_verified !== true || typeof payload.email !== "string") throw new Error("Google has not verified this email.");
  return { googleId: payload.sub!, email: payload.email.toLowerCase(), name: typeof payload.name === "string" ? payload.name.slice(0, 80) : "" };
}
