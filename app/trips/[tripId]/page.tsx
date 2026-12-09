import type { Metadata } from "next";
import { notFound } from "next/navigation";

import SeatSelectionPage from "@/components/passenger/seat-selection-page";

export const metadata: Metadata = {
  title: "Select Seats | TransitFlow",
  description: "View live seat availability and select seats for your TransitFlow journey.",
};

const OBJECT_ID_PATTERN = /^[a-fA-F0-9]{24}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

type RouteParams = {
  tripId: string;
};

type SearchParams = {
  originLocationId?: string | string[];
  destinationLocationId?: string | string[];
  serviceDate?: string | string[];
};

function firstValue(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function isValidServiceDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const date = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<RouteParams>;
  searchParams: Promise<SearchParams>;
}) {
  const [{ tripId }, query] = await Promise.all([params, searchParams]);
  const originLocationId = firstValue(query.originLocationId);
  const destinationLocationId = firstValue(query.destinationLocationId);
  const serviceDate = firstValue(query.serviceDate);

  if (
    !OBJECT_ID_PATTERN.test(tripId) ||
    !OBJECT_ID_PATTERN.test(originLocationId) ||
    !OBJECT_ID_PATTERN.test(destinationLocationId) ||
    originLocationId.toLowerCase() === destinationLocationId.toLowerCase() ||
    !isValidServiceDate(serviceDate)
  ) {
    notFound();
  }

  return (
    <SeatSelectionPage
      tripId={tripId.toLowerCase()}
      originLocationId={originLocationId.toLowerCase()}
      destinationLocationId={destinationLocationId.toLowerCase()}
      serviceDate={serviceDate}
    />
  );
}
