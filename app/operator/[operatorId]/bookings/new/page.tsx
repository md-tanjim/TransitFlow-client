import type { Metadata } from "next";
import CounterBookingCreatePage from "@/components/operator/bookings/counter-booking-create-page";

export const metadata: Metadata = {
  title: "Counter Booking | TransitFlow Operator",
  description: "Create a temporary counter booking seat hold.",
};

export default function Page() {
  return <CounterBookingCreatePage />;
}
