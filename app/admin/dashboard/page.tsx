import type { Metadata } from "next";
import AdminDashboardPage from "@/components/admin/dashboard/admin-dashboard-page";

export const metadata: Metadata = {
  title: "Admin Overview | TransitFlow",
  description: "Platform administration overview for operator applications and locations.",
};

export default function Page() {
  return <AdminDashboardPage />;
}
