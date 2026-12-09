"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BusFront,
  Check,
  CircleDot,
  Info,
  MapPin,
  RotateCcw,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import {
  getPassengerTripSeatAvailability,
  type PassengerSeat,
  type PassengerSeatCategory,
  type PassengerTripSeatAvailability,
} from "@/lib/passenger-api";

interface SeatSelectionPageProps {
  tripId: string;
  originLocationId: string;
  destinationLocationId: string;
  serviceDate: string;
}

const CATEGORY_LABELS: Record<PassengerSeatCategory, string> = {
  STANDARD: "Regular",
  PREMIUM: "Premium",
  SLEEPER: "Sleeper",
};

const CATEGORY_SHORT_LABELS: Record<PassengerSeatCategory, string> = {
  STANDARD: "Reg.",
  PREMIUM: "Prem.",
  SLEEPER: "Sleep",
};

function formatMoney(amountPaisa: number): string {
  return "৳" + new Intl.NumberFormat("en-BD", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(amountPaisa / 100);
}

function formatTime(value: string): string {
  return new Intl.DateTimeFormat("en-BD", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Dhaka",
  }).format(new Date(value));
}

function formatDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  }).format(new Date(Date.UTC(year, month - 1, day, 6)));
}

function formatDuration(start: string, end: string): string {
  const minutes = Math.max(
    0,
    Math.round((new Date(end).getTime() - new Date(start).getTime()) / 60_000),
  );
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return hours > 0
    ? hours + "h " + String(remainder).padStart(2, "0") + "m"
    : remainder + "m";
}

function getSeatAdjustment(
  seat: PassengerSeat,
  trip: PassengerTripSeatAvailability,
): number {
  return trip.seatCategoryAdjustmentsPaisa[seat.category] ?? 0;
}

function getSeatFare(seat: PassengerSeat, trip: PassengerTripSeatAvailability): number {
  return trip.baseFarePaisa + getSeatAdjustment(seat, trip);
}

function SeatButton({
  seat,
  trip,
  selected,
  onToggle,
}: {
  seat: PassengerSeat;
  trip: PassengerTripSeatAvailability;
  selected: boolean;
  onToggle: (seat: PassengerSeat) => void;
}) {
  const unavailable = !seat.available;
  const position = seat.position;

  return (
    <button
      type="button"
      disabled={unavailable}
      aria-pressed={selected}
      aria-label={
        seat.label +
        ", " +
        CATEGORY_LABELS[seat.category] +
        ", " +
        (unavailable ? "unavailable" : selected ? "selected" : "available") +
        ", " +
        formatMoney(getSeatFare(seat, trip))
      }
      title={
        seat.label +
        " · " +
        CATEGORY_LABELS[seat.category] +
        " · " +
        formatMoney(getSeatFare(seat, trip))
      }
      onClick={() => onToggle(seat)}
      className={[
        "absolute flex flex-col items-center justify-center overflow-hidden rounded-md border text-center transition",
        "focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]",
        unavailable
          ? "cursor-not-allowed border-[#e6eaf0] bg-[#eef1f5] text-[#a5afbb]"
          : selected
            ? "z-[1] border-[#16324f] bg-[#16324f] text-white shadow-sm"
            : "border-[#8797a8] bg-white text-[#31485e] hover:border-[#0d9488] hover:bg-[#f0fdfa]",
      ].join(" ")}
      style={{
        left: String((position.x / trip.seatLayout.canvasWidth) * 100) + "%",
        top: String((position.y / trip.seatLayout.canvasHeight) * 100) + "%",
        width: String((position.width / trip.seatLayout.canvasWidth) * 100) + "%",
        height: String((position.height / trip.seatLayout.canvasHeight) * 100) + "%",
        transform: position.rotation ? "rotate(" + position.rotation + "deg)" : undefined,
      }}
    >
      <span className="block max-w-full truncate text-[clamp(8px,1.4vw,11px)] leading-tight font-semibold">
        {seat.label}
      </span>
      <span
        className={[
          "mt-0.5 block max-w-full truncate px-0.5 text-[clamp(7px,1vw,9px)] leading-none",
          selected ? "text-white/75" : unavailable ? "text-[#a5afbb]" : "text-[#77889a]",
        ].join(" ")}
      >
        {CATEGORY_SHORT_LABELS[seat.category]}
      </span>
      {selected ? <Check className="absolute top-0.5 right-0.5 size-2.5" /> : null}
    </button>
  );
}

function SeatStateLegend() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-[#536477]">
      <span className="inline-flex items-center gap-1.5">
        <span className="size-3.5 rounded border border-[#8797a8] bg-white" />
        Available
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="size-3.5 rounded border border-[#16324f] bg-[#16324f]" />
        Selected
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="size-3.5 rounded border border-[#e6eaf0] bg-[#eef1f5]" />
        Unavailable
      </span>
    </div>
  );
}

function CategoryLegend({ trip, seats }: { trip: PassengerTripSeatAvailability; seats: PassengerSeat[] }) {
  const categories = Array.from(new Set(seats.map((seat) => seat.category)));

  return (
    <div className="flex flex-wrap gap-2">
      {categories.map((category) => {
        const adjustment = trip.seatCategoryAdjustmentsPaisa[category] ?? 0;
        return (
          <span
            key={category}
            className={[
              "rounded-full px-2.5 py-1 text-[10px] font-medium",
              category === "PREMIUM"
                ? "bg-[#fff1d8] text-[#8a5a13]"
                : category === "SLEEPER"
                  ? "bg-[#eee9ff] text-[#5b4a91]"
                  : "bg-[#edf2f7] text-[#536477]",
            ].join(" ")}
          >
            {CATEGORY_LABELS[category]}
            {adjustment > 0 ? " (+" + formatMoney(adjustment) + ")" : " (Base)"}
          </span>
        );
      })}
    </div>
  );
}

function TripSummarySkeleton() {
  return (
    <div className="animate-pulse rounded-xl border border-[#e7ebf0] bg-white p-5">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-4">
        <div className="h-12 rounded bg-[#edf1f5]" />
        <div className="h-12 rounded bg-[#edf1f5]" />
        <div className="h-12 rounded bg-[#edf1f5]" />
        <div className="h-12 rounded bg-[#edf1f5]" />
      </div>
    </div>
  );
}

function SeatCardSkeleton() {
  return (
    <div className="rounded-xl border border-[#e7ebf0] bg-white p-5">
      <div className="animate-pulse space-y-4">
        <div className="h-5 w-44 rounded bg-[#edf1f5]" />
        <div className="h-3 w-72 max-w-full rounded bg-[#edf1f5]" />
        <div className="h-9 rounded bg-[#edf1f5]" />
        <div className="mx-auto aspect-square w-full max-w-[350px] rounded-2xl bg-[#f0f3f7]" />
      </div>
    </div>
  );
}

function EmptyBookingSummary() {
  return (
    <div className="rounded-lg border border-dashed border-[#dce4ec] bg-[#fbfcfe] px-4 py-7 text-center">
      <span className="mx-auto flex size-10 items-center justify-center rounded-full bg-[#edf4ff] text-[#365875]">
        <BusFront className="size-5" />
      </span>
      <p className="mt-3 text-xs font-semibold text-[#344b61]">No seats selected</p>
      <p className="mt-1 text-[11px] leading-5 text-[#8794a3]">
        Select one or more available seats to see your fare summary.
      </p>
    </div>
  );
}

export default function SeatSelectionPage({
  tripId,
  originLocationId,
  destinationLocationId,
  serviceDate,
}: SeatSelectionPageProps) {
  const router = useRouter();
  const [trip, setTrip] = useState<PassengerTripSeatAvailability | null>(null);
  const [selectedSeatIds, setSelectedSeatIds] = useState<string[]>([]);
  const [activeLevel, setActiveLevel] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    getPassengerTripSeatAvailability(
      { tripId, originLocationId, destinationLocationId },
      controller.signal,
    )
      .then((result) => {
        if (result.serviceDate !== serviceDate) {
          throw new Error("The selected journey date does not match this trip.");
        }
        setTrip(result);
        setSelectedSeatIds([]);
        setActiveLevel(
          result.seats.length > 0
            ? Math.min(...result.seats.map((seat) => seat.position.level ?? 1))
            : 1,
        );
        setError(null);
      })
      .catch((requestError: unknown) => {
        if (requestError instanceof Error && requestError.name === "AbortError") return;
        setError(
          requestError instanceof Error
            ? requestError.message
            : "We could not load this trip's seat availability.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [tripId, originLocationId, destinationLocationId, serviceDate]);

  const selectedSeats = useMemo(() => {
    if (!trip) return [];
    return trip.seats.filter(
      (seat) => seat.available && selectedSeatIds.includes(seat.seatId),
    );
  }, [selectedSeatIds, trip]);

  const levels = useMemo(() => {
    if (!trip) return [1];
    return Array.from(
      new Set(trip.seats.map((seat) => seat.position.level ?? 1)),
    ).sort((a, b) => a - b);
  }, [trip]);

  const selectedBaseFarePaisa = selectedSeats.length * (trip?.baseFarePaisa ?? 0);
  const selectedAdjustmentPaisa =
    trip && selectedSeats.length > 0
      ? selectedSeats.reduce((total, seat) => total + getSeatAdjustment(seat, trip), 0)
      : 0;
  const totalPaisa = selectedBaseFarePaisa + selectedAdjustmentPaisa;
  const visibleSeats = trip
    ? trip.seats.filter((seat) => (seat.position.level ?? 1) === activeLevel)
    : [];

  function toggleSeat(seat: PassengerSeat) {
    if (!seat.available) return;
    setSelectedSeatIds((current) =>
      current.includes(seat.seatId)
        ? current.filter((id) => id !== seat.seatId)
        : [...current, seat.seatId],
    );
  }

  function continueToPassengerDetails() {
    if (!trip || selectedSeats.length === 0) return;

    const query = new URLSearchParams({
      tripId: trip.tripId,
      originLocationId: trip.originLocationId,
      destinationLocationId: trip.destinationLocationId,
      serviceDate: trip.serviceDate,
      seatIds: selectedSeats.map((seat) => seat.seatId).join(","),
    });

    router.push("/booking/passenger-details?" + query.toString());
  }

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-[#172b4d]">
      <main className="mx-auto max-w-[1160px] px-4 pb-10 pt-5 sm:px-6 lg:px-7">
        <div className="mb-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-[11px]">
            <Link href="/" className="text-[#7b8999] transition hover:text-[#16324f]">
              Find Trips
            </Link>
            <span className="text-[#aab4bf]">›</span>
            <span className="font-semibold text-[#213c55]">Select Seats</span>
          </div>
          <button
            type="button"
            onClick={() => router.back()}
            className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-medium text-[#52677b] transition hover:text-[#16324f]"
          >
            <ArrowLeft className="size-3.5" />
            Back to Results
          </button>
        </div>

        {loading ? (
          <>
            <TripSummarySkeleton />
            <div className="mt-4 grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.85fr)]">
              <SeatCardSkeleton />
              <SeatCardSkeleton />
            </div>
          </>
        ) : error || !trip ? (
          <div className="rounded-xl border border-[#e7ebf0] bg-white px-6 py-14 text-center">
            <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-[#fff1ed] text-[#b54736]">
              <BusFront className="size-5" />
            </span>
            <h1 className="mt-4 text-base font-semibold text-[#193650]">
              Seat availability could not be loaded
            </h1>
            <p className="mx-auto mt-2 max-w-lg text-xs leading-5 text-[#7b8999]">
              {error ?? "This trip may no longer be available for booking."}
            </p>
            <div className="mt-5 flex justify-center gap-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex h-9 items-center gap-2 rounded-md bg-[#16324f] px-4 text-xs font-semibold text-white transition hover:bg-[#214665]"
              >
                <RotateCcw className="size-3.5" />
                Try Again
              </button>
              <Link
                href="/"
                className="inline-flex h-9 items-center rounded-md border border-[#dce3ea] bg-white px-4 text-xs font-semibold text-[#3f566c] transition hover:bg-[#f8fafc]"
              >
                Find another trip
              </Link>
            </div>
          </div>
        ) : (
          <>
            <section className="rounded-xl border border-[#e6ebf0] bg-white px-4 py-4 shadow-[0_2px_8px_rgba(22,50,79,0.035)] sm:px-5">
              <div className="grid grid-cols-1 items-center gap-4 md:grid-cols-[minmax(190px,1.15fr)_minmax(115px,0.8fr)_minmax(130px,0.9fr)_minmax(115px,0.8fr)_minmax(150px,1fr)] md:gap-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#edf4ff] text-[#16324f]">
                    <BusFront className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <h1 className="truncate text-sm font-semibold text-[#193650]">
                      {trip.operatorName}
                    </h1>
                    <p className="mt-1 truncate text-[10px] text-[#53677b]">
                      Route: {trip.routeName}
                    </p>
                    <p className="mt-0.5 text-[10px] text-[#8592a1]">
                      {trip.busRegistration}
                    </p>
                  </div>
                </div>

                <div>
                  <p className="text-lg font-semibold tabular-nums text-[#1c3650]">
                    {formatTime(trip.boarding.departureAt)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#647588]">
                    {trip.boarding.locationName}
                  </p>
                </div>

                <div className="min-w-0">
                  <p className="text-center text-[10px] font-medium text-[#53677b]">
                    {formatDuration(trip.boarding.departureAt, trip.dropping.arrivalAt)}
                  </p>
                  <div className="my-1.5 flex items-center gap-1.5">
                    <span className="size-2 shrink-0 rounded-full border-2 border-[#0d9488] bg-white" />
                    <span className="h-px flex-1 bg-[#cbd5df]" />
                    <span className="size-2 shrink-0 rounded-full bg-[#0d9488]" />
                  </div>
                  <p className="text-center text-[10px] text-[#7b8999]">
                    Direct • {formatDate(trip.serviceDate)}
                  </p>
                </div>

                <div>
                  <p className="text-lg font-semibold tabular-nums text-[#1c3650]">
                    {formatTime(trip.dropping.arrivalAt)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#647588]">
                    {trip.dropping.locationName}
                  </p>
                </div>

                <div className="border-t border-[#edf0f4] pt-3 md:border-l md:border-t-0 md:py-1 md:pl-4 md:pt-1">
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-[#24455e]">
                    <BusFront className="size-4 text-[#0d9488]" />
                    {trip.availableSeatCount} of {trip.seatCapacity} seats available
                  </p>
                  <p className="mt-1 text-right text-[10px] text-[#8592a1]">
                    Journey Date: {formatDate(trip.serviceDate)}
                  </p>
                </div>
              </div>
            </section>

            <div className="mt-4 grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.85fr)]">
              <section className="rounded-xl border border-[#e6ebf0] bg-white p-4 shadow-[0_2px_8px_rgba(22,50,79,0.035)] sm:p-5">
                <div className="border-b border-[#edf0f4] pb-4">
                  <h2 className="text-sm font-semibold text-[#193650]">Select Your Seats</h2>
                  <p className="mt-1 text-[10px] leading-4 text-[#7b8999]">
                    Choose one or more available seats. Seat prices include the category adjustment shown below.
                  </p>
                  <div className="mt-4">
                    <SeatStateLegend />
                  </div>
                  <div className="mt-3">
                    <CategoryLegend trip={trip} seats={trip.seats} />
                  </div>
                </div>

                <div className="pt-4">
                  {levels.length > 1 ? (
                    <div className="mb-3 flex items-center justify-center gap-2">
                      {levels.map((level) => (
                        <button
                          key={level}
                          type="button"
                          onClick={() => setActiveLevel(level)}
                          aria-pressed={activeLevel === level}
                          className={[
                            "rounded-md px-3 py-1.5 text-[11px] font-semibold transition",
                            activeLevel === level
                              ? "bg-[#16324f] text-white"
                              : "border border-[#dce4ec] bg-white text-[#5d7083] hover:bg-[#f8fafc]",
                          ].join(" ")}
                        >
                          {level === 1 ? "Lower Deck" : level === 2 ? "Upper Deck" : "Level " + level}
                        </button>
                      ))}
                    </div>
                  ) : null}

                  <div className="mx-auto w-full max-w-[390px] rounded-2xl border border-[#e6ebf0] bg-[#f8fafc] p-4 sm:p-5">
                    <div className="mb-3 flex items-center justify-between border-b border-[#dce4ec] pb-3">
                      <span className="inline-flex items-center gap-1.5 text-[9px] font-medium uppercase tracking-[0.08em] text-[#718194]">
                        <ArrowRight className="size-3" />
                        Front Entry
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-[#e1e7ed] bg-white px-2.5 py-1.5 text-[9px] text-[#6c7b8c]">
                        Driver
                        <CircleDot className="size-3.5 text-[#314f69]" />
                      </span>
                    </div>

                    {visibleSeats.length > 0 ? (
                      <div
                        className="relative mx-auto w-full overflow-hidden rounded-lg bg-white"
                        style={{
                          aspectRatio: String(trip.seatLayout.canvasWidth) + " / " + String(trip.seatLayout.canvasHeight),
                        }}
                        aria-label={levels.length > 1 ? "Seat layout level " + activeLevel : "Bus seat layout"}
                      >
                        {visibleSeats.map((seat) => (
                          <SeatButton
                            key={seat.seatId}
                            seat={seat}
                            trip={trip}
                            selected={selectedSeatIds.includes(seat.seatId)}
                            onToggle={toggleSeat}
                          />
                        ))}
                      </div>
                    ) : (
                      <div className="rounded-lg bg-white px-4 py-10 text-center text-xs text-[#8290a0]">
                        No seats are configured for this level.
                      </div>
                    )}
                  </div>
                  <p className="mt-3 text-center text-[10px] text-[#8b98a7]">
                    {visibleSeats.length} seats on this level
                    {trip.seats.length !== visibleSeats.length
                      ? " · " + trip.seats.length + " total across all levels"
                      : ""}
                  </p>
                </div>
              </section>

              <aside className="lg:sticky lg:top-5">
                <section className="rounded-xl border border-[#e6ebf0] bg-white p-4 shadow-[0_2px_8px_rgba(22,50,79,0.035)] sm:p-5">
                  <div className="flex items-center justify-between border-b border-[#edf0f4] pb-3">
                    <h2 className="text-sm font-semibold text-[#193650]">Booking Summary</h2>
                    <span className="rounded-full bg-[#edf4ff] px-2.5 py-1 text-[10px] font-semibold text-[#355a78]">
                      {selectedSeats.length} {selectedSeats.length === 1 ? "seat" : "seats"}
                    </span>
                  </div>

                  <div className="space-y-3 border-b border-[#edf0f4] py-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-2">
                        <span className="mt-1 size-2 shrink-0 rounded-full border-2 border-[#0d9488] bg-white" />
                        <div className="min-w-0">
                          <p className="text-[10px] text-[#8794a3]">Boarding Point</p>
                          <p className="text-[11px] font-medium text-[#354b60]">
                            {trip.boarding.locationName}
                          </p>
                        </div>
                      </div>
                      <p className="shrink-0 pt-1 text-[10px] font-semibold tabular-nums text-[#40566b]">
                        {formatTime(trip.boarding.departureAt)}
                      </p>
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-2">
                        <MapPin className="mt-0.5 size-3 shrink-0 text-[#516b82]" />
                        <div className="min-w-0">
                          <p className="text-[10px] text-[#8794a3]">Dropping Point</p>
                          <p className="text-[11px] font-medium text-[#354b60]">
                            {trip.dropping.locationName}
                          </p>
                        </div>
                      </div>
                      <p className="shrink-0 pt-1 text-[10px] font-semibold tabular-nums text-[#40566b]">
                        {formatTime(trip.dropping.arrivalAt)}
                      </p>
                    </div>
                  </div>

                  <div className="border-b border-[#edf0f4] py-4">
                    <div className="mb-2 flex items-center justify-between">
                      <h3 className="text-[11px] font-medium text-[#334a60]">Selected Seats</h3>
                      {selectedSeats.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setSelectedSeatIds([])}
                          className="text-[10px] font-medium text-[#718194] transition hover:text-[#16324f]"
                        >
                          Clear all
                        </button>
                      ) : null}
                    </div>

                    {selectedSeats.length === 0 ? (
                      <EmptyBookingSummary />
                    ) : (
                      <div className="space-y-2">
                        {selectedSeats.map((seat) => (
                          <div
                            key={seat.seatId}
                            className="flex items-center justify-between gap-3 rounded-md border border-[#e9edf2] bg-[#f9fafc] px-2.5 py-2"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <span className="rounded bg-[#eaf1fb] px-1.5 py-1 text-[10px] font-semibold text-[#315675]">
                                {seat.label}
                              </span>
                              <span className="truncate text-[10px] text-[#627489]">
                                {CATEGORY_LABELS[seat.category]}
                              </span>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              <span className="text-[10px] font-medium tabular-nums text-[#40566b]">
                                {formatMoney(getSeatFare(seat, trip))}
                              </span>
                              <button
                                type="button"
                                onClick={() => toggleSeat(seat)}
                                aria-label={"Remove seat " + seat.label}
                                className="rounded p-0.5 text-[#8794a3] transition hover:bg-[#edf1f5] hover:text-[#334a60]"
                              >
                                <X className="size-3" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2 py-4 text-[11px]">
                    <div className="flex items-center justify-between gap-3 text-[#718194]">
                      <span>
                        Base fare ({selectedSeats.length} × {formatMoney(trip.baseFarePaisa)})
                      </span>
                      <span className="font-medium tabular-nums text-[#40566b]">
                        {formatMoney(selectedBaseFarePaisa)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 text-[#718194]">
                      <span>Category adjustment</span>
                      <span className="font-medium tabular-nums text-[#40566b]">
                        {formatMoney(selectedAdjustmentPaisa)}
                      </span>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-3 border-t border-[#edf0f4] pt-3">
                      <span className="font-semibold text-[#2d4359]">Total Payable</span>
                      <span className="text-xl font-bold tabular-nums text-[#16324f]">
                        {formatMoney(totalPaisa)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={selectedSeats.length === 0}
                    onClick={continueToPassengerDetails}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-md bg-[#16324f] px-4 text-xs font-semibold text-white transition hover:bg-[#214665] disabled:cursor-not-allowed disabled:bg-[#9baaba] disabled:text-white"
                  >
                    Continue <ArrowRight className="size-4" />
                  </button>
                </section>

                <div className="mt-3 flex items-start gap-2 rounded-lg border border-[#e7ebf0] bg-white px-3 py-2.5 text-[10px] leading-4 text-[#8290a0]">
                  <Info className="mt-0.5 size-3 shrink-0" />
                  Seat availability can change until your booking is submitted.
                </div>
              </aside>
            </div>
          </>
        )}
      </main>

      <footer className="border-t border-[#e8edf2] bg-white">
        <div className="mx-auto flex max-w-[1160px] flex-col gap-3 px-4 py-4 text-[10px] text-[#8592a1] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-7">
          <Link href="/" className="flex items-center gap-2 text-[#28435c]">
            <span className="flex size-7 items-center justify-center rounded-md bg-[#16324f] text-white">
              <BusFront className="size-4" />
            </span>
            <span className="font-semibold">TransitFlow</span>
          </Link>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <a href="#about" className="transition hover:text-[#16324f]">About</a>
            <a href="#help" className="transition hover:text-[#16324f]">Contact</a>
            <a href="#terms" className="transition hover:text-[#16324f]">Terms &amp; Conditions</a>
            <a href="#privacy" className="transition hover:text-[#16324f]">Privacy Policy</a>
          </div>
          <p>© {new Date().getFullYear()} TransitFlow. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
