import type { Metadata } from "next";
import { SignUpForm } from "@/components/auth-forms";
import { GoogleButton } from "@/components/google-button";
import { getGoogleSignUp } from "@/lib/auth/session";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.auth.signUp };
}

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ google?: string; building?: string }> }) {
  const { google, building } = await searchParams;
  const profile = google ? await getGoogleSignUp() : null;
  // Only what the form shows goes to the browser.
  return profile ? <SignUpForm google={{ name: profile.name, email: profile.email }} /> : <SignUpForm registerFirst={building === "1"}><GoogleButton /></SignUpForm>;
}
