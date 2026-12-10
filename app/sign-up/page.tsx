import type { Metadata } from "next";

import SignInPage from "@/components/auth/sign-in-page";

export const metadata: Metadata = {
  title: "Create Passenger Account | TransitFlow",
  description: "Create a TransitFlow passenger account to book and manage bus journeys.",
};

export default function Page() {
  return <SignInPage initialMode="sign-up" />;
}
