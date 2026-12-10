import type { Metadata } from "next";
import OperatorApplicationDetailPage from "@/components/admin/operator-applications/operator-application-detail-page";

export const metadata: Metadata = {
  title: "Operator Application Review | TransitFlow Admin",
  description: "Review the details and decision history of an operator application.",
};

export default function Page() {
  return <OperatorApplicationDetailPage />;
}
