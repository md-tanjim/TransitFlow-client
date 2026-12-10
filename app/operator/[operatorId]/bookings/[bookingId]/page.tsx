import type { Metadata } from "next";
import BookingDetailPage from "@/components/operator/bookings/booking-detail-page";

export const metadata: Metadata = {
  title: "Booking Details | TransitFlow Operator",
  description: "Review an operator booking and its temporary hold information.",
};

export default function Page() {
  return <BookingDetailPage />;
}
