import type { Metadata } from "next";
import OperatorApplicationPage from "@/components/onboarding/operator-application/operator-application-page";

export const metadata: Metadata = {
  title: "Apply as an Operator | TransitFlow",
  description: "Submit your transport business details for TransitFlow operator approval.",
};

export default function Page() {
  return <OperatorApplicationPage />;
}
