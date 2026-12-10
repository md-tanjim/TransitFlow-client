import type { Metadata } from "next";
import OperatorApplicationsPage from "@/components/admin/operator-applications/operator-applications-page";
import type { OperatorApplicationStatus } from "@/lib/admin-api";

export const metadata: Metadata = {
  title: "Operator Applications | TransitFlow Admin",
  description: "Review transport operator applications submitted to TransitFlow.",
};

const STATUSES: OperatorApplicationStatus[] = ["PENDING", "APPROVED", "REJECTED", "SUSPENDED"];

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ status?: string | string[] }>;
}) {
  const params = await searchParams;
  const value = Array.isArray(params.status) ? params.status[0] : params.status;
  const initialStatus = STATUSES.find((status) => status === value);
  return <OperatorApplicationsPage initialStatus={initialStatus} />;
}
