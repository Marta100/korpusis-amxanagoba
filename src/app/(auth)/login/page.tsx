import type { Metadata } from "next";
import { SignInForm } from "@/components/auth-forms";
import { GoogleButton } from "@/components/google-button";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.auth.signIn };
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { errors } = (await getI18n()).t;
  const known = error === "googleFailed" || error === "googleEmailTaken" || error === "pendingApproval" || error === "deactivated" || error === "rateLimited";
  return <SignInForm googleError={known ? errors[error] : undefined}><GoogleButton /></SignInForm>;
}
