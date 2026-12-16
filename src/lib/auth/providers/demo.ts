import "server-only";
import { isDemoMode } from "../../config";
import { collections } from "../../db";
import type { Role } from "../../types";
import type { AuthProvider } from "./types";

export const demoProvider: AuthProvider<{ role: Role }> = {
  id: "demo",
  async authenticate({ role }) {
    if (!isDemoMode()) return { ok: false, error: "demoDisabled" };
    const user = await (await collections()).users.findOne({ isDemo: true, role });
    return user ? { ok: true, user } : { ok: false, error: "demoDisabled" };
  },
};
