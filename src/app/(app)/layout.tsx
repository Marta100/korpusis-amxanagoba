import { AppShell } from "@/components/nav";
import { requireUser } from "@/lib/auth/session";
import { getBuilding } from "@/lib/data";
import { pick } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [building, { locale }] = await Promise.all([getBuilding(user), getI18n()]);
  return (
    <AppShell
      name={pick(user.name, locale)} role={user.role} apartmentNumber={user.apartmentNumber}
      building={pick(building.name, locale)} address={pick(building.address, locale)}
    >
      {children}
    </AppShell>
  );
}
