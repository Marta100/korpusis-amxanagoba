import { getBilling } from "./billing";
import { addMonths, monthRange } from "./dates";
import type { ServicePaymentDoc } from "./types";

/** Where people write when the site itself has a problem. */
export const CONTACT_EMAIL = "gogidzenatia5@gmail.com";

/** The last apartment count that still pays the smaller fee. */
export const SMALL_BUILDING = 100;

/** What a building pays each month for using the site, in tetri. */
export const serviceFee = (apartments: number) => (apartments > SMALL_BUILDING ? 1500 : 1000);

/** The service can be paid for a month, half a year or a year at once. */
export const SERVICE_MONTHS = ["1", "6", "12"] as const;

type Covered = Pick<ServicePaymentDoc, "period" | "months">;
export const coveredMonths = ({ period, months }: Covered) => monthRange(period, addMonths(period, months - 1));

/** Counted from the month the building started billing its residents. A month is overdue once it has ended. */
export function serviceStatus(billingStart: string, apartments: number, payments: Covered[], today: string) {
  const paid = payments.flatMap(coveredMonths).sort();
  const fee = serviceFee(apartments);
  return { fee, paidUntil: paid.at(-1), ...getBilling({ billingStart, dueDay: 31, monthlyFee: fee }, new Set(paid), today) };
}
