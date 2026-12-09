import type { Metadata } from "next";

import SearchTripsPage from "@/components/passenger/search-trips-page";

export const metadata: Metadata = {
  title: "Find Bus Trips | TransitFlow",
  description: "Search available bus trips across Bangladesh with TransitFlow.",
};

export default function Page() {
  return <SearchTripsPage />;
}
