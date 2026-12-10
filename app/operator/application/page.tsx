import type { Metadata } from "next";
import OperatorApplicationStatusPage from "@/components/onboarding/operator-application/operator-application-status-page";

export const metadata: Metadata = {
  title: "Operator Application Status | TransitFlow",
  description: "View the latest status of your TransitFlow operator application.",
};

export default function Page() {
  return <OperatorApplicationStatusPage />;
}
