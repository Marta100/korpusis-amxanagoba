import { toTbilisiDate } from "../dates";
import type { Locale, LocalizedText } from "../types";
import { en } from "./en";
import { ka, type Dict } from "./ka";

export type { Dict };
export const LOCALE_COOKIE = "locale";
export const getDict = (locale: Locale): Dict => (locale === "en" ? en : ka);
export const pick = (text: LocalizedText, locale: Locale) => (typeof text === "string" ? text : text[locale]);

// Formatting is done by hand because browsers and Node ship different Georgian locale data,
// which would make server and client HTML disagree.
export function formatMoney(tetri: number): string {
  const [whole, cents] = (Math.abs(tetri) / 100).toFixed(2).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${tetri < 0 ? "−" : ""}${grouped}${cents === "00" ? "" : `.${cents}`} ₾`;
}

export function formatPeriod(period: string, t: Dict): string {
  const [y, m] = period.split("-");
  return `${t.months[Number(m) - 1]} ${y}`;
}

/** Accepts "YYYY-MM-DD" or an ISO timestamp (shown in Tbilisi time). */
export function formatDate(value: string, t: Dict): string {
  const [y, m, d] = (value.length > 10 ? toTbilisiDate(new Date(value)) : value).split("-");
  return `${Number(d)} ${t.monthsShort[Number(m) - 1]} ${y}`;
}
