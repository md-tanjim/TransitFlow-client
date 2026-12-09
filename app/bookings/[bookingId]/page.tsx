import type { Metadata } from "next";
import { notFound } from "next/navigation";

import BookingDetailsPage from "@/components/passenger/booking-details-page";

export const metadata: Metadata = {
  title: "Booking Details | TransitFlow",
  description: "Review your TransitFlow booking, traveller information and fare breakdown.",
};

const OBJECT_ID_PATTERN = /^[a-fA-F0-9]{24}$/;

export default async function Page({
  params,
}: {
  params: Promise<{ bookingId: string }>;
}) {
  const { bookingId } = await params;

  if (!OBJECT_ID_PATTERN.test(bookingId)) {
    notFound();
  }

  return <BookingDetailsPage bookingId={bookingId.toLowerCase()} />;
}
