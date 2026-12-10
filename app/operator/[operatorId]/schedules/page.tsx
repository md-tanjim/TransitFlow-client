import type { Metadata } from "next";
import SchedulesPage from "@/components/operator/schedules/schedules-page";

export const metadata: Metadata = {
  title: "Schedule Templates | TransitFlow Operator",
  description: "Manage recurring departure rules and generate dated trips.",
};

export default function Page() {
  return <SchedulesPage />;
}
