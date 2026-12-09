import type { Metadata } from "next";
import { notFound } from "next/navigation";

import PassengerDetailsPage from "@/components/passenger/passenger-details-page";

export const metadata: Metadata = {
  title: "Passenger Details | TransitFlow",
  description: "Enter traveller details and submit your TransitFlow booking.",
};

const OBJECT_ID_PATTERN = /^[a-fA-F0-9]{24}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const SEAT_ID_PATTERN = /^[A-Za-z0-9_-]{1,32}$/;

type SearchParams = {
  tripId?: string | string[];
  originLocationId?: string | string[];
  destinationLocationId?: string | string[];
  serviceDate?: string | string[];
  seatIds?: string | string[];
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
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const query = await searchParams;
  const tripId = firstValue(query.tripId);
  const originLocationId = firstValue(query.originLocationId);
  const destinationLocationId = firstValue(query.destinationLocationId);
  const serviceDate = firstValue(query.serviceDate);
  const rawSeatIds = firstValue(query.seatIds);
  const seatIds = rawSeatIds ? rawSeatIds.split(",") : [];

  if (
    !OBJECT_ID_PATTERN.test(tripId) ||
    !OBJECT_ID_PATTERN.test(originLocationId) ||
    !OBJECT_ID_PATTERN.test(destinationLocationId) ||
    originLocationId.toLowerCase() === destinationLocationId.toLowerCase() ||
    !isValidServiceDate(serviceDate) ||
    seatIds.length < 1 ||
    seatIds.length > 120 ||
    seatIds.some((seatId) => !SEAT_ID_PATTERN.test(seatId)) ||
    new Set(seatIds).size !== seatIds.length
  ) {
    notFound();
  }

  return (
    <PassengerDetailsPage
      tripId={tripId.toLowerCase()}
      originLocationId={originLocationId.toLowerCase()}
      destinationLocationId={destinationLocationId.toLowerCase()}
      serviceDate={serviceDate}
      seatIds={seatIds}
    />
  );
}
