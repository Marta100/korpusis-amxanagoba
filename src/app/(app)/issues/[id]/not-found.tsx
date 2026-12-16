import Link from "next/link";
import { getI18n } from "@/lib/i18n/server";

export default async function IssueNotFound() {
  const { t } = await getI18n();
  return (
    <div className="card grid justify-items-center gap-5 p-10 text-center">
      <h1 className="text-lg font-bold">{t.issues.notFound}</h1>
      <Link href="/issues" className="btn-primary">{t.issues.back}</Link>
    </div>
  );
}
