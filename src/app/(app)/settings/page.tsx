import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BuildingForm, Residents } from "@/components/settings";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth/session";
import { getBuilding, getResidents } from "@/lib/data";
import { pick } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.settings.title };
}

export default async function SettingsPage() {
  const user = await requireUser();
  if (user.role !== "chairperson") redirect("/dashboard");
  const { locale, t } = await getI18n();
  const [building, residents] = await Promise.all([getBuilding(user), getResidents(user, locale)]);
  return (
    <>
      <PageHeader title={t.settings.title} sub={t.settings.sub} />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <BuildingForm
          name={pick(building.name, locale)} address={pick(building.address, locale)} monthlyFee={building.monthlyFee}
          dueDay={building.dueDay} openingBalance={building.openingBalance}
          bankAccount={building.bankAccount && { ...building.bankAccount, recipient: pick(building.bankAccount.recipient, locale) }}
        />
        <Residents residents={residents} inviteCode={building.inviteCode} />
      </div>
    </>
  );
}
