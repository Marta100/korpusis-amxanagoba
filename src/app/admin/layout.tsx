import { AdminShell } from "@/components/admin-shell";
import { toQuery } from "@/lib/admin";
import { requireAdmin } from "@/lib/auth/session";
import { collections } from "@/lib/db";
import { pick } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const [{ users, issues }, { locale }] = await Promise.all([collections(), getI18n()]);
  const [pending, unread] = await Promise.all([
    users.countDocuments(toQuery("users", { status: "pending" })), issues.countDocuments(toQuery("issues", { status: "new" })),
  ]);
  return <AdminShell name={pick(admin.name, locale)} email={admin.email} waiting={{ users: pending, issues: unread }}>{children}</AdminShell>;
}
