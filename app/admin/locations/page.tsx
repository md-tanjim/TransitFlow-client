import type { Metadata } from "next";
import AdminLocationsPage from "@/components/admin/locations/locations-page";

export const metadata: Metadata = {
  title: "Locations | TransitFlow Admin",
  description: "Manage the shared TransitFlow terminal and stop catalogue.",
};

export default function Page() {
  return <AdminLocationsPage />;
}
