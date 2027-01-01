import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { ADMIN_COLLECTIONS } from "@/lib/admin";
import { getStats } from "@/lib/admin-data";
import { requireAdmin } from "@/lib/auth/session";
import { formatMoney } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.admin.title };
}

const kilobytes = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`;

export default async function AdminPage() {
  await requireAdmin();
  const { t } = await getI18n();
  const stats = await Promise.all(ADMIN_COLLECTIONS.map(async (name) => ({ name, ...(await getStats(name, t)) })));
  return (
    <>
      <PageHeader title={t.admin.title} sub={t.admin.sub} />
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ name, count, sum, storage, groups }) => (
          <section key={name} className="card flex flex-col p-5">
            <h2 className="font-bold"><Link href={`/admin/${name}`} className="text-brand-700 underline-offset-4 hover:underline">{t.admin.collections[name]}</Link></h2>
            <p className="mt-2 text-3xl font-bold tabular-nums">{count} <span className="text-sm font-medium text-muted">{t.admin.records}</span></p>
            {sum !== undefined && <p className="mt-1 text-sm text-muted">{t.admin.sum}: <span className="font-semibold text-ink tabular-nums">{formatMoney(sum)}</span></p>}
            {groups.map((g) => (
              <div key={g.filter} className="mt-4 text-sm">
                <h3 className="text-xs font-semibold text-muted">{t.admin.fields[g.filter as keyof typeof t.admin.fields]}</h3>
                <ul>{g.options.map((o) => (
                  <li key={o.value}>
                    <Link href={`/admin/${name}?${g.filter}=${encodeURIComponent(o.value)}`} className="-mx-2 flex min-h-8 items-center justify-between gap-3 rounded-md px-2 hover:bg-canvas">
                      <span>{o.label}</span><span className="font-semibold tabular-nums">{o.count}</span>
                    </Link>
                  </li>
                ))}</ul>
              </div>
            ))}
            {storage && (
              <dl className="mt-auto grid gap-1 pt-4 text-xs text-muted">
                {[[t.admin.size, kilobytes(storage.size)], [t.admin.storage, kilobytes(storage.disk)], [t.admin.indexes, storage.indexes]].map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-3 first:border-t first:border-line first:pt-3"><dt>{label}</dt><dd className="tabular-nums">{value}</dd></div>
                ))}
              </dl>
            )}
          </section>
        ))}
      </div>
    </>
  );
}
