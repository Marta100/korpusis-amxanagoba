import type { Metadata } from "next";
import { SignUpForm } from "@/components/auth-forms";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.auth.signUp };
}

export default function SignUpPage() {
  return <SignUpForm />;
}
