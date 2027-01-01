import type { Metadata } from "next";
import { SuggestionsList } from "@/components/suggestions-list";
import { requireUser } from "@/lib/auth/session";
import { getSuggestions } from "@/lib/data";
import { getI18n } from "@/lib/i18n/server";
import { isChairperson } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.suggestions.title };
}

export default async function SuggestionsPage() {
  const user = await requireUser();
  const { locale } = await getI18n();
  return <SuggestionsList suggestions={await getSuggestions(user, locale)} isChair={isChairperson(user)} />;
}
