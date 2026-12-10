import type { Metadata } from "next";
import ScheduleCreatePage from "@/components/operator/schedules/schedule-create-page";

export const metadata: Metadata = {
  title: "Add Schedule Template | TransitFlow Operator",
  description: "Create a recurring departure rule for a route and bus.",
};

export default function Page() {
  return <ScheduleCreatePage />;
}
