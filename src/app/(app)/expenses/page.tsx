import type { Metadata } from "next";
import { ExpensesView } from "@/components/expenses-view";
import { requireUser } from "@/lib/auth/session";
import { getExpenses } from "@/lib/data";
import { today } from "@/lib/dates";
import { getI18n } from "@/lib/i18n/server";
import { isChairperson } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.expenses.title };
}

export default async function ExpensesPage() {
  const user = await requireUser();
  const { locale } = await getI18n();
  return <ExpensesView expenses={await getExpenses(user, locale)} canEdit={isChairperson(user)} today={today()} />;
}
