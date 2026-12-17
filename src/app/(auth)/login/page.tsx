import type { Metadata } from "next";
import { SignInForm } from "@/components/auth-forms";
import { isDemoMode, isDemoOnly } from "@/lib/config";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.auth.signIn };
}

export default function LoginPage() {
  return <SignInForm demo={isDemoMode()} demoOnly={isDemoOnly()} />;
}
