import type { Metadata } from "next";
import { SignUpForm } from "@/components/auth-forms";
import { isDemoMode } from "@/lib/config";
import { getI18n } from "@/lib/i18n/server";
import seed from "../../../../data.json";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.auth.signUp };
}

export default function SignUpPage() {
  return <SignUpForm demoCode={isDemoMode() ? seed.building.inviteCode : undefined} />;
}
