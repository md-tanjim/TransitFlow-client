import type { Metadata } from "next";
import ScheduleDetailPage from "@/components/operator/schedules/schedule-detail-page";

export const metadata: Metadata = {
  title: "Schedule Details | TransitFlow Operator",
  description: "Review, edit and generate dated trips from a schedule template.",
};

export default function Page() {
  return <ScheduleDetailPage />;
}
