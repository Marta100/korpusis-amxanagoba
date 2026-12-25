import type { UserDoc } from "../../types";

export type AuthResult = { ok: true; user: UserDoc } | { ok: false; error: string };

/**
 * A provider proves who someone is and returns the matching user; it never touches cookies.
 * Google signs in through its own callback route instead (see google.ts).
 */
export interface AuthProvider<Input> {
  id: string;
  authenticate(input: Input): Promise<AuthResult>;
}
