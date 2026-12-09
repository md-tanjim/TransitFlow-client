import type { Metadata } from "next";

import SignInPage from "@/components/auth/sign-in-page";

export const metadata: Metadata = {
  title: "Sign In | TransitFlow",
  description: "Sign in or create your TransitFlow passenger account.",
};

export default function Page() {
  return <SignInPage />;
}
