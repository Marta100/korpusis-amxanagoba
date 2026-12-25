"use client";
import { useState } from "react";
import type { MonthTotals } from "@/lib/data";
import { formatMoney, formatPeriod } from "@/lib/i18n";
import { useI18n } from "./providers";

const HEIGHT = 190;

function axisStep(max: number): number {
  const steps = [5000, 10000, 20000, 25000, 50000, 100000, 200000, 250000, 500000, 1000000];
  return steps.find((s) => max / s <= 4) ?? Math.ceil(max / 4 / 1000000) * 1000000;
}

export function FundChart({ months }: { months: MonthTotals[] }) {
  const { t } = useI18n();
  const [table, setTable] = useState(false);
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(1, ...months.flatMap((m) => [m.income, m.expense]));
  const step = axisStep(max);
  const top = Math.ceil(max / step) * step;
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);

  return (
    <section className="card p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-bold">{t.dashboard.chart}</h2>
          <p className="text-xs text-muted">{t.dashboard.chartSub}</p>
        </div>
        <button type="button" onClick={() => setTable(!table)} className="min-h-8 rounded-md px-2 text-xs font-semibold text-brand-700 hover:bg-brand-50">
          {table ? t.dashboard.showChart : t.dashboard.showTable}
        </button>
      </div>
      {table ? (
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted"><tr>
            <th className="py-2 font-medium">{t.common.month}</th>
            <th className="py-2 text-right font-medium">{t.dashboard.income}</th>
            <th className="py-2 text-right font-medium">{t.dashboard.expense}</th>
          </tr></thead>
          <tbody>{months.map((m) => (
            <tr key={m.period} className="border-t border-line tabular-nums transition-colors hover:bg-brand-50/50">
              <td className="py-2">{formatPeriod(m.period, t)}</td>
              <td className="py-2 text-right">{formatMoney(m.income)}</td>
              <td className="py-2 text-right">{formatMoney(m.expense)}</td>
            </tr>
          ))}</tbody>
        </table>
      ) : (
        <>
          <div className="mb-4 flex gap-4 text-xs text-muted">
            <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-brand-500" />{t.dashboard.income}</span>
            <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-expense" />{t.dashboard.expense}</span>
          </div>
          <div className="relative pl-12" style={{ height: HEIGHT + 28 }} onMouseLeave={() => setActive(null)}>
            {ticks.map((tick) => (
              <div key={tick} className="absolute inset-x-0 flex items-center" style={{ top: HEIGHT - (tick / top) * HEIGHT }}>
                <span className="w-10 -translate-y-1/2 text-right text-[11px] tabular-nums text-muted">{(tick / 100).toLocaleString("en-US")}</span>
                <span className="absolute left-12 right-0 top-0 h-px bg-line" />
              </div>
            ))}
            <div className="relative flex">
              {months.map((m, i) => (
                <div
                  key={m.period} tabIndex={0} role="img"
                  aria-label={`${formatPeriod(m.period, t)}: ${t.dashboard.income} ${formatMoney(m.income)}, ${t.dashboard.expense} ${formatMoney(m.expense)}`}
                  onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(null)}
                  className="relative flex-1 rounded-md"
                >
                  <div className={`flex items-end justify-center gap-0.5 rounded-t-md ${active === i ? "bg-brand-950/5" : ""}`} style={{ height: HEIGHT }}>
                    <span className="grow-y w-full max-w-5 rounded-t bg-brand-500" style={{ height: (m.income / top) * HEIGHT }} />
                    <span className="grow-y w-full max-w-5 rounded-t bg-expense" style={{ height: (m.expense / top) * HEIGHT }} />
                  </div>
                  <p className="pt-2 text-center text-xs text-muted">{t.monthsShort[Number(m.period.slice(5)) - 1]}</p>
                  {active === i && (
                    <div className={`pointer-events-none absolute top-0 z-10 w-max rounded-lg bg-brand-950 px-3 py-2 text-xs text-white shadow-lg ${i < 3 ? "left-1/2" : "right-1/2"}`}>
                      <p className="mb-1 font-semibold">{formatPeriod(m.period, t)}</p>
                      <p className="flex items-center gap-1.5 tabular-nums"><i className="size-2 rounded-sm bg-brand-500" />{t.dashboard.income}: {formatMoney(m.income)}</p>
                      <p className="flex items-center gap-1.5 tabular-nums"><i className="size-2 rounded-sm bg-expense" />{t.dashboard.expense}: {formatMoney(m.expense)}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
