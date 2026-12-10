import type { Metadata } from "next";
import AdminLocationsPage from "@/components/admin/locations/locations-page";
import type { LocationStatus } from "@/lib/admin-api";

export const metadata: Metadata = {
  title: "Locations | TransitFlow Admin",
  description: "Manage the shared TransitFlow terminal and stop catalogue.",
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ status?: string | string[] }>;
}) {
  const params = await searchParams;
  const value = Array.isArray(params.status) ? params.status[0] : params.status;
  const initialStatus: LocationStatus | undefined =
    value === "ACTIVE" || value === "INACTIVE" ? value : undefined;

  return <AdminLocationsPage initialStatus={initialStatus} />;
}
