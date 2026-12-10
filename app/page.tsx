import type { Metadata } from "next";

import SearchTripsPage from "@/components/passenger/search-trips-page";

export const metadata: Metadata = {
  title: "TransitFlow | Your Journey Starts Here",
  description: "Discover bus routes across Bangladesh, compare available trips, choose your seats, and manage your bookings with TransitFlow.",
};

export default function Page() {
  return <SearchTripsPage />;
}
