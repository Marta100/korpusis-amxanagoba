import "server-only";
import { cookies } from "next/headers";
import { getDict, LOCALE_COOKIE } from ".";
import type { Locale } from "../types";

export async function getI18n(): Promise<{ locale: Locale; t: ReturnType<typeof getDict> }> {
  const locale: Locale = (await cookies()).get(LOCALE_COOKIE)?.value === "en" ? "en" : "ka";
  return { locale, t: getDict(locale) };
}
