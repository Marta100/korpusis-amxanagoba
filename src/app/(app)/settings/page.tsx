import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BuildingForm, Residents, ServiceFee } from "@/components/settings";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth/session";
import { getApartments, getBuilding, getResidents } from "@/lib/data";
import { pick } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { isChairperson } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.settings.title };
}

export default async function SettingsPage() {
  const user = await requireUser();
  if (!isChairperson(user)) redirect("/dashboard");
  const { locale, t } = await getI18n();
  const [building, residents, apartments] = await Promise.all([getBuilding(user), getResidents(user, locale), getApartments(user, locale)]);
  return (
    <>
      <PageHeader title={t.settings.title} sub={t.settings.sub} />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <BuildingForm
          name={pick(building.name, locale)} address={pick(building.address, locale)} monthlyFee={building.monthlyFee}
          dueDay={building.dueDay} openingBalance={building.openingBalance}
          bankAccount={building.bankAccount && { ...building.bankAccount, recipient: pick(building.bankAccount.recipient, locale) }}
        />
        <div className="grid min-w-0 gap-5">
          <Residents residents={residents} inviteCode={building.inviteCode} />
          <ServiceFee apartments={apartments.length} />
        </div>
      </div>
    </>
  );
}
