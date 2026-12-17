import type { Metadata } from "next";
import { ApartmentsView } from "@/components/apartments-view";
import { requireUser } from "@/lib/auth/session";
import { isDemoMode } from "@/lib/config";
import { getApartments, getBuilding } from "@/lib/data";
import { pick } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.apartments.title };
}

export default async function ApartmentsPage() {
  const user = await requireUser();
  const { locale } = await getI18n();
  const [building, apartments] = await Promise.all([getBuilding(user), getApartments(user, locale)]);
  const isChair = user.role === "chairperson";
  return (
    <ApartmentsView
      apartments={apartments} isChair={isChair} fee={building.monthlyFee} dueDay={building.dueDay}
      inviteCode={isChair ? building.inviteCode : undefined} canPay={isDemoMode()}
      bankAccount={building.bankAccount && { ...building.bankAccount, recipient: pick(building.bankAccount.recipient, locale) }}
    />
  );
}
