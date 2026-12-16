import { monthRange } from "./dates";
import type { BuildingDoc, PaymentStatus } from "./types";

type Rules = Pick<BuildingDoc, "billingStart" | "dueDay" | "monthlyFee">;

export interface ApartmentBilling {
  status: PaymentStatus;
  /** Unpaid months, oldest first, including the current one before its due date. */
  unpaid: string[];
  overdue: string[];
  /** Overdue amount in tetri. */
  debt: number;
}

/** A month is overdue once its due day has passed; the due day itself is still on time. */
export function getBilling(rules: Rules, paidPeriods: Set<string>, today: string): ApartmentBilling {
  const currentMonth = today.slice(0, 7);
  const dayOfMonth = Number(today.slice(8, 10));
  const unpaid = monthRange(rules.billingStart, currentMonth).filter((p) => !paidPeriods.has(p));
  const overdue = unpaid.filter((p) => p < currentMonth || dayOfMonth > rules.dueDay);
  const status: PaymentStatus = overdue.length ? "overdue" : unpaid.length ? "pending" : "paid";
  return { status, unpaid, overdue, debt: overdue.length * rules.monthlyFee };
}
