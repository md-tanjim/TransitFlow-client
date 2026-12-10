import type { Metadata } from "next";
import BookingsPage from "@/components/operator/bookings/bookings-page";

export const metadata: Metadata = {
  title: "Bookings | TransitFlow Operator",
  description: "Review online and counter bookings for this operator.",
};

export default function Page() {
  return <BookingsPage />;
}
