import type { UserDoc } from "../../types";

export type AuthResult = { ok: true; user: UserDoc } | { ok: false; error: string };

/**
 * A provider proves who someone is and returns the matching user; it never touches cookies.
 * To add Google: verify the OAuth callback, find the user by
 * identities { provider: "google", providerId: sub }, then call createSession(user._id).
 */
export interface AuthProvider<Input> {
  id: string;
  authenticate(input: Input): Promise<AuthResult>;
}
