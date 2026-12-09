import type { Metadata } from "next";

import MyBookingsPage from "@/components/passenger/my-bookings-page";

export const metadata: Metadata = {
  title: "My Bookings | TransitFlow",
  description: "View and track your TransitFlow bus bookings.",
};

export default function Page() {
  return <MyBookingsPage />;
}
