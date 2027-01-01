import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminTable } from "@/components/admin";
import { Field } from "@/components/ui";
import { FILTERS, isAdminCollection, optionLabel, readFilters } from "@/lib/admin";
import { getAdminPage, getBuildingOptions } from "@/lib/admin-data";
import { requireAdmin } from "@/lib/auth/session";
import { today } from "@/lib/dates";
import { getI18n } from "@/lib/i18n/server";

type Props = { params: Promise<{ collection: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { collection } = await params;
  const { t } = await getI18n();
  return { title: isAdminCollection(collection) ? t.admin.collections[collection] : t.notFound.title };
}

export default async function AdminCollectionPage({ params, searchParams }: Props) {
  await requireAdmin();
  const [{ collection }, query, { locale, t }] = await Promise.all([params, searchParams, getI18n()]);
  if (!isAdminCollection(collection)) notFound();
  const filters = readFilters(collection, query);
  const buildings = await getBuildingOptions(locale);
  const { rows, total, page, pages } = await getAdminPage(collection, filters, Number(query.page), buildings, locale, t);
  const path = `/admin/${collection}`;
  const pageLink = (n: number) => `${path}?${new URLSearchParams({ ...filters, page: String(n) })}`;
  const filterLabel = (name: string) => (name === "search" || name === "from" || name === "to" ? t.admin[name] : t.admin.fields[name as keyof typeof t.admin.fields]);

  return (
    <AdminTable collection={collection} rows={rows} buildings={buildings} building={filters.building} today={today()}>
      {/* The key resets the fields when the filters change by a link. */}
      <Form key={JSON.stringify(filters)} action={path} className="card mb-5 grid grid-cols-2 items-end gap-3 p-4 lg:grid-cols-4">
        {FILTERS[collection].map((f) => (
          <Field key={f.name} label={filterLabel(f.name)}>
            {f.type === "select" || f.type === "building" ? (
              <select name={f.name} defaultValue={filters[f.name] ?? ""} className="input">
                <option value="">{t.common.all}</option>
                {f.type === "building"
                  ? buildings.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)
                  : f.options!.map((o) => <option key={o} value={o}>{optionLabel(t, f.labels!, o)}</option>)}
              </select>
            ) : <input name={f.name} type={f.type} defaultValue={filters[f.name]} min={f.type === "number" ? 0 : undefined} maxLength={200} className="input" />}
          </Field>
        ))}
        <div className="col-span-2 flex flex-wrap gap-2 lg:col-span-1">
          <button className="btn-primary">{t.admin.filter}</button>
          {Object.keys(filters).length > 0 && <Link href={path} className="btn-secondary">{t.admin.clear}</Link>}
        </div>
      </Form>
      <div className="mb-3 flex min-h-10 flex-wrap items-center justify-between gap-3 text-sm text-muted">
        <p role="status">{t.admin.found(total)}</p>
        {pages > 1 && (
          <nav aria-label={t.admin.page(page, pages)} className="flex items-center gap-2">
            {page > 1 && <Link href={pageLink(page - 1)} className="btn-secondary">{t.admin.previous}</Link>}
            <span className="tabular-nums">{t.admin.page(page, pages)}</span>
            {page < pages && <Link href={pageLink(page + 1)} className="btn-secondary">{t.admin.next}</Link>}
          </nav>
        )}
      </div>
    </AdminTable>
  );
}
