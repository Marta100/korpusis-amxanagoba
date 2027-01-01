import type { Metadata } from "next";
import { IssuesBoard } from "@/components/issues-board";
import { requireUser } from "@/lib/auth/session";
import { getBuilding, getIssues } from "@/lib/data";
import { getI18n } from "@/lib/i18n/server";
import { isChairperson } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.issues.title };
}

export default async function IssuesPage() {
  const user = await requireUser();
  const { locale } = await getI18n();
  const [building, issues] = await Promise.all([getBuilding(user), getIssues(user, locale)]);
  return <IssuesBoard issues={issues} isChair={isChairperson(user)} floors={building.floors} />;
}
