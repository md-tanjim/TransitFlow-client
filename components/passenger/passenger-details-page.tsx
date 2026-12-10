"use client";

import Link from "next/link";
import GlobalNavbar from "@/components/layout/global-navbar";
import GlobalFooter from "@/components/layout/global-footer";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BusFront,
  Check,
  CheckCircle2,
  Clock3,
  Info,
  LoaderCircle,
  MapPin,
  Phone,
  UserRound,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";

import {
  createPassengerBooking,
  getPassengerTripSeatAvailability,
  PassengerApiError,
  type PassengerBooking,
  type PassengerSeat,
  type PassengerSeatCategory,
  type PassengerTripSeatAvailability,
} from "@/lib/passenger-api";
import { authClient } from "@/lib/auth-client";

interface PassengerDetailsPageProps {
  tripId: string;
  originLocationId: string;
  destinationLocationId: string;
  serviceDate: string;
  seatIds: string[];
}

interface TravellerDetails {
  travellerName: string;
  travellerPhone: string;
}

type TravellerField = keyof TravellerDetails;

const CATEGORY_LABELS: Record<PassengerSeatCategory, string> = {
  STANDARD: "Regular",
  PREMIUM: "Premium",
  SLEEPER: "Sleeper",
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
  const parts = value.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  }).format(new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], 6)));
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

function normalizeBangladeshPhone(value: string): string {
  const compact = value.trim().replace(/[\s()-]/g, "");
  if (compact.startsWith("+880")) return compact;
  if (compact.startsWith("880")) return "+" + compact;
  if (compact.startsWith("01")) return "+88" + compact;
  return compact;
}

function validateTravellerName(value: string): string | null {
  const name = value.trim();
  if (!name) return "Enter the traveller's full name.";
  if (name.length < 2) return "Name must contain at least 2 characters.";
  if (name.length > 100) return "Name cannot exceed 100 characters.";
  if (!/^[\p{L}][\p{L}\p{M}\s.'-]*$/u.test(name)) {
    return "Use letters, spaces, apostrophes, periods or hyphens only.";
  }
  return null;
}

function validateTravellerPhone(value: string): string | null {
  const phone = value.trim().replace(/[\s()-]/g, "");
  if (!phone) return "Enter a mobile number.";
  if (!/^(?:\+?88)?01[3-9]\d{8}$/.test(phone)) {
    return "Enter a valid Bangladesh mobile number.";
  }
  return null;
}

function formatCountdown(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0");
}

function ProgressSteps({ completed }: { completed?: boolean }) {
  return (
    <div className="mb-5 flex items-center rounded-xl border border-border bg-card px-4 py-3.5 shadow-[0_2px_8px_rgba(22,50,79,0.025)] sm:px-5">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-brand-teal bg-brand-teal-soft text-brand-teal-strong">
          <Check className="size-3.5" />
        </span>
        <span className="min-w-0">
          <span className="block text-[11px] font-medium text-foreground">Search Trip</span>
          <span className="block text-[10px] text-muted-foreground">Completed</span>
        </span>
      </div>
      <span className="mx-2 h-px flex-1 bg-brand-teal sm:mx-4" />
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-brand-teal bg-brand-teal-soft text-brand-teal-strong">
          <Check className="size-3.5" />
        </span>
        <span className="min-w-0">
          <span className="block text-[11px] font-medium text-foreground">Select Seats</span>
          <span className="block text-[10px] text-muted-foreground">Completed</span>
        </span>
      </div>
      <span className="mx-2 h-px flex-1 bg-muted sm:mx-4" />
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <span
          className={[
            "flex size-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold",
            completed ? "bg-brand-teal text-white" : "bg-primary text-white",
          ].join(" ")}
        >
          {completed ? <Check className="size-3.5" /> : "3"}
        </span>
        <span className="min-w-0">
          <span className="block text-[11px] font-medium text-foreground">Passenger Details</span>
          <span className="block text-[10px] text-muted-foreground">
            {completed ? "Completed" : "In progress"}
          </span>
        </span>
      </div>
    </div>
  );
}

function PassengerTripSummary({
  trip,
  seats,
}: {
  trip: PassengerTripSeatAvailability;
  seats: PassengerSeat[];
}) {
  return (
    <section className="mb-5 rounded-xl border border-border bg-card px-4 py-4 shadow-[0_2px_8px_rgba(22,50,79,0.025)] sm:px-5">
      <div className="grid grid-cols-1 items-center gap-4 md:grid-cols-[minmax(190px,1.1fr)_minmax(115px,0.8fr)_minmax(130px,0.85fr)_minmax(115px,0.8fr)_minmax(145px,0.95fr)] md:gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-accent text-foreground">
            <BusFront className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-foreground">{trip.operatorName}</p>
            <p className="mt-1 truncate text-[10px] text-muted-foreground">Route: {trip.routeName}</p>
            <p className="mt-0.5 truncate text-[10px] text-muted-foreground">{trip.busRegistration}</p>
          </div>
        </div>
        <div>
          <p className="text-lg font-semibold tabular-nums text-foreground">{formatTime(trip.boarding.departureAt)}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">{trip.boarding.locationName}</p>
        </div>
        <div className="min-w-0">
          <p className="text-center text-[10px] font-medium text-muted-foreground">
            {formatDuration(trip.boarding.departureAt, trip.dropping.arrivalAt)}
          </p>
          <div className="my-1.5 flex items-center gap-1.5">
            <span className="size-2 shrink-0 rounded-full border-2 border-brand-teal bg-card" />
            <span className="h-px flex-1 bg-border" />
            <span className="size-2 shrink-0 rounded-full bg-brand-teal" />
          </div>
          <p className="text-center text-[10px] text-muted-foreground">{formatDate(trip.serviceDate)}</p>
        </div>
        <div>
          <p className="text-lg font-semibold tabular-nums text-foreground">{formatTime(trip.dropping.arrivalAt)}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">{trip.dropping.locationName}</p>
        </div>
        <div className="border-t border-border pt-3 md:border-l md:border-t-0 md:py-1 md:pl-4 md:pt-1">
          <p className="mb-1 text-right text-[10px] text-muted-foreground">Selected Seats</p>
          <div className="flex flex-wrap justify-start gap-1.5 md:justify-end">
            {seats.map((seat) => (
              <span
                key={seat.seatId}
                className="rounded-md bg-brand-accent px-2 py-1 text-[10px] font-semibold text-brand-accent-foreground"
              >
                {seat.label} • {CATEGORY_LABELS[seat.category]}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function PassengerFormCard({
  index,
  seat,
  details,
  attempted,
  onChange,
}: {
  index: number;
  seat: PassengerSeat;
  details: TravellerDetails;
  attempted: boolean;
  onChange: (seatId: string, field: TravellerField, value: string) => void;
}) {
  const [touched, setTouched] = useState<Partial<Record<TravellerField, boolean>>>({});
  const nameError = validateTravellerName(details.travellerName);
  const phoneError = validateTravellerPhone(details.travellerPhone);
  const showNameError = Boolean(nameError && (attempted || touched.travellerName));
  const showPhoneError = Boolean(phoneError && (attempted || touched.travellerPhone));
  const categoryColor =
    seat.category === "PREMIUM"
      ? "bg-status-warning-soft text-status-warning"
      : seat.category === "SLEEPER"
        ? "bg-brand-purple-soft text-brand-purple"
        : "bg-muted text-brand-accent-foreground";

  return (
    <section className="rounded-xl border border-border bg-card p-4 shadow-[0_2px_8px_rgba(22,50,79,0.025)] sm:p-5">
      <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-accent text-[10px] font-semibold text-brand-accent-foreground">
            {index + 1}
          </span>
          <h3 className="truncate text-xs font-semibold text-foreground">Passenger {index + 1}</h3>
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
          <span className="rounded-full bg-muted px-2 py-1 text-[9px] font-medium text-muted-foreground">
            Seat {seat.label}
          </span>
          <span className={"rounded-full px-2 py-1 text-[9px] font-medium " + categoryColor}>
            {CATEGORY_LABELS[seat.category]}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 pt-3 sm:grid-cols-2">
        <div>
          <label
            htmlFor={"traveller-name-" + seat.seatId}
            className="mb-1.5 block text-[10px] font-medium text-foreground"
          >
            Traveller Full Name
          </label>
          <input
            id={"traveller-name-" + seat.seatId}
            type="text"
            autoComplete="off"
            maxLength={100}
            value={details.travellerName}
            onChange={(event) => onChange(seat.seatId, "travellerName", event.target.value)}
            onBlur={() => setTouched((current) => ({ ...current, travellerName: true }))}
            placeholder="e.g. Tariqul Islam"
            aria-invalid={showNameError}
            aria-describedby={showNameError ? "traveller-name-error-" + seat.seatId : undefined}
            className={[
              "h-10 w-full rounded-md border bg-card px-3 text-xs text-foreground outline-none transition placeholder:text-muted-foreground",
              showNameError
                ? "border-status-danger focus:border-status-danger focus:ring-3 focus:ring-status-danger/10"
                : "border-input focus:border-brand-teal focus:ring-3 focus:ring-brand-teal/10",
            ].join(" ")}
          />
          {showNameError ? (
            <p id={"traveller-name-error-" + seat.seatId} role="alert" className="mt-1 text-[10px] text-status-danger">
              {nameError}
            </p>
          ) : null}
        </div>
        <div>
          <label
            htmlFor={"traveller-phone-" + seat.seatId}
            className="mb-1.5 block text-[10px] font-medium text-foreground"
          >
            Mobile Number
          </label>
          <div className="relative">
            <Phone className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              id={"traveller-phone-" + seat.seatId}
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              maxLength={20}
              value={details.travellerPhone}
              onChange={(event) => onChange(seat.seatId, "travellerPhone", event.target.value)}
              onBlur={() => setTouched((current) => ({ ...current, travellerPhone: true }))}
              placeholder="01XXXXXXXXX"
              aria-invalid={showPhoneError}
              aria-describedby={showPhoneError ? "traveller-phone-error-" + seat.seatId : undefined}
              className={[
                "h-10 w-full rounded-md border bg-card py-2 pr-3 pl-9 text-xs text-foreground outline-none transition placeholder:text-muted-foreground",
                showPhoneError
                  ? "border-status-danger focus:border-status-danger focus:ring-3 focus:ring-status-danger/10"
                  : "border-input focus:border-brand-teal focus:ring-3 focus:ring-brand-teal/10",
              ].join(" ")}
            />
          </div>
          {showPhoneError ? (
            <p id={"traveller-phone-error-" + seat.seatId} role="alert" className="mt-1 text-[10px] text-status-danger">
              {phoneError}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function BookingSummary({
  trip,
  seats,
  busy,
  valid,
  onBack,
}: {
  trip: PassengerTripSeatAvailability;
  seats: PassengerSeat[];
  busy: boolean;
  valid: boolean;
  onBack: () => void;
}) {
  const adjustments = seats.reduce((total, seat) => total + getSeatAdjustment(seat, trip), 0);
  const base = seats.length * trip.baseFarePaisa;

  return (
    <aside className="lg:sticky lg:top-5">
      <section className="rounded-xl border border-border bg-card p-4 shadow-[0_2px_8px_rgba(22,50,79,0.035)] sm:p-5">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h2 className="text-sm font-semibold text-foreground">Booking Summary</h2>
          <span className="rounded-full bg-brand-accent px-2.5 py-1 text-[10px] font-semibold text-brand-accent-foreground">
            {seats.length} {seats.length === 1 ? "seat" : "seats"}
          </span>
        </div>

        <div className="space-y-3 border-b border-border py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-2">
              <span className="mt-1 size-2 shrink-0 rounded-full border-2 border-brand-teal bg-card" />
              <div className="min-w-0">
                <p className="text-[10px] text-muted-foreground">Boarding Point</p>
                <p className="text-[11px] font-medium text-foreground">{trip.boarding.locationName}</p>
              </div>
            </div>
            <p className="shrink-0 pt-1 text-[10px] font-semibold tabular-nums text-foreground">
              {formatTime(trip.boarding.departureAt)}
            </p>
          </div>
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-2">
              <MapPin className="mt-0.5 size-3 shrink-0 text-muted-foreground" />
              <div className="min-w-0">
                <p className="text-[10px] text-muted-foreground">Dropping Point</p>
                <p className="text-[11px] font-medium text-foreground">{trip.dropping.locationName}</p>
              </div>
            </div>
            <p className="shrink-0 pt-1 text-[10px] font-semibold tabular-nums text-foreground">
              {formatTime(trip.dropping.arrivalAt)}
            </p>
          </div>
          <div className="flex items-center justify-between gap-3 pt-0.5 text-[10px]">
            <span className="text-muted-foreground">Journey Date</span>
            <span className="font-medium text-foreground">{formatDate(trip.serviceDate)}</span>
          </div>
        </div>

        <div className="border-b border-border py-4">
          <h3 className="mb-2 text-[11px] font-medium text-foreground">Selected Seats</h3>
          <div className="space-y-2">
            {seats.map((seat) => (
              <div
                key={seat.seatId}
                className="flex items-center justify-between gap-3 rounded-md border border-border bg-muted px-2.5 py-2"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="rounded bg-brand-accent px-1.5 py-1 text-[10px] font-semibold text-brand-accent-foreground">
                    {seat.label}
                  </span>
                  <span className="truncate text-[10px] text-muted-foreground">{CATEGORY_LABELS[seat.category]}</span>
                </div>
                <span className="shrink-0 text-[10px] font-medium tabular-nums text-foreground">
                  {formatMoney(getSeatFare(seat, trip))}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2 py-4 text-[11px]">
          <div className="flex items-center justify-between gap-3 text-muted-foreground">
            <span>Base fare ({seats.length} × {formatMoney(trip.baseFarePaisa)})</span>
            <span className="font-medium tabular-nums text-foreground">{formatMoney(base)}</span>
          </div>
          {seats
            .filter((seat) => getSeatAdjustment(seat, trip) > 0)
            .reduce<Array<{ category: PassengerSeatCategory; labels: string[]; amount: number }>>(
              (items, seat) => {
                const existing = items.find((item) => item.category === seat.category);
                if (existing) {
                  existing.labels.push(seat.label);
                  existing.amount += getSeatAdjustment(seat, trip);
                } else {
                  items.push({
                    category: seat.category,
                    labels: [seat.label],
                    amount: getSeatAdjustment(seat, trip),
                  });
                }
                return items;
              },
              [],
            )
            .map((item) => (
              <div key={item.category} className="flex items-center justify-between gap-3 text-muted-foreground">
                <span className="min-w-0 truncate">
                  {CATEGORY_LABELS[item.category]} adjustment ({item.labels.join(", ")})
                </span>
                <span className="shrink-0 font-medium tabular-nums text-foreground">
                  +{formatMoney(item.amount)}
                </span>
              </div>
            ))}
          <div className="flex items-center justify-between gap-3 border-t border-border pt-2 text-muted-foreground">
            <span>Subtotal</span>
            <span className="font-medium tabular-nums text-foreground">{formatMoney(base + adjustments)}</span>
          </div>
          <div className="mt-2 flex items-center justify-between gap-3 border-t border-border pt-3">
            <span className="font-semibold text-foreground">Total Payable</span>
            <span className="text-xl font-bold tabular-nums text-foreground">
              {formatMoney(base + adjustments)}
            </span>
          </div>
        </div>

        <button
          type="submit"
          disabled={!valid || busy}
          className="flex h-10 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 text-xs font-semibold text-white transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
        >
          {busy ? <LoaderCircle className="size-4 animate-spin" /> : null}
          {busy ? "Submitting Booking..." : "Confirm Booking"}
          {!busy ? <ArrowRight className="size-3.5" /> : null}
        </button>
        <p className="mt-2 text-center text-[10px] leading-4 text-muted-foreground">
          Your seats will be held for 10 minutes after your booking is successfully submitted.
        </p>
      </section>
      <button
        type="button"
        onClick={onBack}
        className="mt-3 flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-border bg-card text-[10px] font-medium text-muted-foreground transition hover:bg-muted"
      >
        <ArrowLeft className="size-3" />
        Back to Seat Selection
      </button>
    </aside>
  );
}

function BookingSuccess({
  booking,
  secondsRemaining,
  onFindAnotherTrip,
}: {
  booking: PassengerBooking;
  secondsRemaining: number | null;
  onFindAnotherTrip: () => void;
}) {
  const isExpired = secondsRemaining === 0;

  return (
    <div className="mx-auto mt-5 max-w-2xl rounded-xl border border-border bg-card px-6 py-10 text-center shadow-[0_8px_28px_rgba(22,50,79,0.05)] sm:px-10">
      <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-status-success-soft text-brand-teal-strong">
        <CheckCircle2 className="size-7" />
      </span>
      <h1 className="mt-4 text-xl font-semibold tracking-tight text-foreground">
        Your booking hold has been created
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Your seats are temporarily reserved. Complete payment in the next step to confirm your journey.
      </p>

      <div className="mt-6 rounded-lg border border-border bg-muted p-4 text-left">
        <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
          <span className="text-xs text-muted-foreground">Booking reference</span>
          <span className="font-mono text-xs font-semibold text-foreground">{booking.id}</span>
        </div>
        <div className="flex items-center justify-between gap-3 border-b border-border py-3">
          <span className="text-xs text-muted-foreground">Booking status</span>
          <span className="rounded-full bg-status-warning-soft px-2.5 py-1 text-[10px] font-semibold text-status-warning">
            PENDING PAYMENT
          </span>
        </div>
        <div className="flex items-center justify-between gap-3 border-b border-border py-3">
          <span className="text-xs text-muted-foreground">Seats</span>
          <span className="text-xs font-semibold text-foreground">
            {booking.seats.map((seat) => seat.seatLabel).join(", ")}
          </span>
        </div>
        <div className="flex items-center justify-between gap-3 border-b border-border py-3">
          <span className="text-xs text-muted-foreground">Total payable</span>
          <span className="text-sm font-bold tabular-nums text-foreground">
            {formatMoney(booking.totalAmountPaisa)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-3 pt-3">
          <span className="text-xs text-muted-foreground">Hold expires in</span>
          <span className={["inline-flex items-center gap-1.5 text-sm font-bold tabular-nums", isExpired ? "text-status-danger" : "text-foreground"].join(" ")}>
            <Clock3 className="size-4" />
            {secondsRemaining === null ? "—" : isExpired ? "Expired" : formatCountdown(secondsRemaining)}
          </span>
        </div>
      </div>

      {isExpired ? (
        <p className="mt-4 rounded-md bg-status-danger-soft px-3 py-2 text-xs text-status-danger">
          This seat hold has expired. Start a new booking to select seats again.
        </p>
      ) : (
        <p className="mt-4 text-[11px] leading-5 text-muted-foreground">
          This is a pending booking, not a confirmed ticket. Payment and ticket issuance are not part of this step.
        </p>
      )}

      <div className="mt-6 flex justify-center">
        <button
          type="button"
          onClick={onFindAnotherTrip}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 text-xs font-semibold text-white transition hover:bg-primary/90"
        >
          Find Another Trip <ArrowRight className="size-3.5" />
        </button>
      </div>
    </div>
  );
}

function LoadingScreen() {
  return (
    <div className="min-h-screen bg-background">
      <GlobalNavbar />
      <div className="mx-auto max-w-[1160px] animate-pulse px-4 py-6 sm:px-6 lg:px-7">
      <div className="h-16 rounded-xl border border-border bg-card" />
      <div className="mt-5 h-28 rounded-xl border border-border bg-card" />
      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)]">
        <div className="h-[360px] rounded-xl border border-border bg-card" />
        <div className="h-[420px] rounded-xl border border-border bg-card" />
      </div>
      </div>
    </div>
  );
}

export default function PassengerDetailsPage({
  tripId,
  originLocationId,
  destinationLocationId,
  serviceDate,
  seatIds,
}: PassengerDetailsPageProps) {
  const router = useRouter();
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const [trip, setTrip] = useState<PassengerTripSeatAvailability | null>(null);
  const [loading, setLoading] = useState(true);
  const [tripError, setTripError] = useState<string | null>(null);
  const [travellers, setTravellers] = useState<Record<string, TravellerDetails>>({});
  const [attempted, setAttempted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [booking, setBooking] = useState<PassengerBooking | null>(null);
  const [secondsRemaining, setSecondsRemaining] = useState<number | null>(null);

  const returnTo = useMemo(() => {
    const query = new URLSearchParams({
      tripId,
      originLocationId,
      destinationLocationId,
      serviceDate,
      seatIds: seatIds.join(","),
    });
    return "/booking/passenger-details?" + query.toString();
  }, [tripId, originLocationId, destinationLocationId, serviceDate, seatIds]);

  useEffect(() => {
    const controller = new AbortController();
    getPassengerTripSeatAvailability(
      { tripId, originLocationId, destinationLocationId },
      controller.signal,
    )
      .then((result) => {
        if (result.serviceDate !== serviceDate) {
          throw new Error("The journey date does not match the selected trip.");
        }
        setTrip(result);
        const initial: Record<string, TravellerDetails> = {};
        for (const id of seatIds) {
          initial[id] = { travellerName: "", travellerPhone: "" };
        }
        setTravellers(initial);
        setTripError(null);
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return;
        setTripError(error instanceof Error ? error.message : "Could not load the selected trip.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [tripId, originLocationId, destinationLocationId, serviceDate, seatIds]);

  useEffect(() => {
    if (!booking?.holdExpiresAt) return;

    const updateCountdown = () => {
      const remaining = Math.max(
        0,
        Math.ceil((new Date(booking.holdExpiresAt!).getTime() - Date.now()) / 1000),
      );
      setSecondsRemaining(remaining);
    };

    updateCountdown();
    const timer = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(timer);
  }, [booking?.holdExpiresAt]);

  const selectedSeats = useMemo(() => {
    if (!trip) return [];
    return seatIds
      .map((id) => trip.seats.find((seat) => seat.seatId === id))
      .filter((seat): seat is PassengerSeat => Boolean(seat));
  }, [seatIds, trip]);

  const unavailableSeats = selectedSeats.filter((seat) => !seat.available);
  const missingSeatIds = seatIds.filter((id) => !trip?.seats.some((seat) => seat.seatId === id));
  const allSeatsAvailable =
    trip !== null &&
    selectedSeats.length === seatIds.length &&
    unavailableSeats.length === 0 &&
    missingSeatIds.length === 0;

  const role = (session?.user as { role?: string } | undefined)?.role;

  function handleTravellerChange(seatId: string, field: TravellerField, value: string) {
    setTravellers((current) => ({
      ...current,
      [seatId]: {
        travellerName: current[seatId]?.travellerName ?? "",
        travellerPhone: current[seatId]?.travellerPhone ?? "",
        [field]: value,
      },
    }));
    setSubmitError(null);
  }

  function hasValidTravellerDetails(): boolean {
    return selectedSeats.every((seat) => {
      const details = travellers[seat.seatId];
      return Boolean(
        details &&
        !validateTravellerName(details.travellerName) &&
        !validateTravellerPhone(details.travellerPhone),
      );
    });
  }

  async function refreshSeatAvailability() {
    setLoading(true);
    setTripError(null);
    try {
      const result = await getPassengerTripSeatAvailability({
        tripId,
        originLocationId,
        destinationLocationId,
      });
      setTrip(result);
    } catch (error) {
      setTripError(error instanceof Error ? error.message : "Could not refresh seat availability.");
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirmBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAttempted(true);
    setSubmitError(null);

    if (!trip || !allSeatsAvailable || !hasValidTravellerDetails()) return;
    if (!session?.user || role !== "PASSENGER") return;

    setSubmitting(true);
    try {
      const created = await createPassengerBooking({
        tripId,
        originLocationId,
        destinationLocationId,
        seats: selectedSeats.map((seat) => ({
          seatId: seat.seatId,
          travellerName: travellers[seat.seatId].travellerName.trim(),
          travellerPhone: normalizeBangladeshPhone(travellers[seat.seatId].travellerPhone),
        })),
      });

      if (created.status !== "PENDING_PAYMENT" || !created.holdExpiresAt) {
        throw new Error("The server returned an unexpected booking status.");
      }

      setBooking(created);
      setSecondsRemaining(
        Math.max(0, Math.ceil((new Date(created.holdExpiresAt).getTime() - Date.now()) / 1000)),
      );
    } catch (error) {
      if (error instanceof PassengerApiError && error.status === 401) {
        router.push("/sign-in?callbackURL=" + encodeURIComponent(returnTo));
      } else if (error instanceof PassengerApiError && error.code === "SEAT_UNAVAILABLE") {
        setSubmitError("One or more selected seats have just been taken. Refresh availability or go back and choose different seats.");
        await refreshSeatAvailability();
      } else {
        setSubmitError(
          error instanceof Error ? error.message : "Booking failed. Please try again.",
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  function handleFindAnotherTrip() {
    router.push("/");
  }

  const canConfirm =
    Boolean(session?.user) &&
    role === "PASSENGER" &&
    allSeatsAvailable &&
    hasValidTravellerDetails() &&
    !submitting &&
    !booking;

  if (loading || sessionPending) return <LoadingScreen />;

  const signInHref = "/sign-in?callbackURL=" + encodeURIComponent(returnTo);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <GlobalNavbar />

      <main className="mx-auto max-w-[1160px] px-4 pb-10 pt-5 sm:px-6 lg:px-7">
        <ProgressSteps completed={Boolean(booking)} />

        <div className="mb-4 flex items-center justify-between gap-3 text-[11px]">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <Link href="/" className="text-muted-foreground transition hover:text-foreground">Find Trips</Link>
            <span className="text-muted-foreground">›</span>
            <Link
              href={"/trips/" + tripId + "?" + new URLSearchParams({
                originLocationId,
                destinationLocationId,
                serviceDate,
              }).toString()}
              className="text-muted-foreground transition hover:text-foreground"
            >
              Select Seats
            </Link>
            <span className="text-muted-foreground">›</span>
            <span className="font-semibold text-foreground">Passenger Details</span>
          </div>
          {!booking ? (
            <Link
              href={"/trips/" + tripId + "?" + new URLSearchParams({
                originLocationId,
                destinationLocationId,
                serviceDate,
              }).toString()}
              className="inline-flex shrink-0 items-center gap-1.5 text-[10px] font-medium text-muted-foreground transition hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" />
              <span className="hidden sm:inline">Back to Seat Selection</span>
              <span className="sm:hidden">Back</span>
            </Link>
          ) : null}
        </div>

        {tripError || !trip ? (
          <div className="rounded-xl border border-border bg-card px-6 py-12 text-center">
            <XCircle className="mx-auto size-8 text-status-danger" />
            <h1 className="mt-3 text-base font-semibold text-foreground">Trip details unavailable</h1>
            <p className="mx-auto mt-2 max-w-lg text-xs leading-5 text-muted-foreground">
              {tripError ?? "The selected trip could not be found."}
            </p>
            <Link href="/" className="mt-5 inline-flex h-9 items-center rounded-md bg-primary px-4 text-xs font-semibold text-white">
              Find Another Trip
            </Link>
          </div>
        ) : (
          <>
            <PassengerTripSummary trip={trip} seats={selectedSeats} />

            {booking ? (
              <BookingSuccess
                booking={booking}
                secondsRemaining={secondsRemaining}
                onFindAnotherTrip={handleFindAnotherTrip}
              />
            ) : (
              <>
                {session?.user && role !== "PASSENGER" ? (
                  <div className="rounded-xl border border-status-danger bg-card p-6">
                    <h1 className="text-sm font-semibold text-foreground">Passenger account required</h1>
                    <p className="mt-2 text-xs leading-5 text-muted-foreground">
                      Online bookings require an account with the PASSENGER role. Sign in with a passenger account to continue.
                    </p>
                    <Link
                      href={signInHref}
                      className="mt-4 inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-xs font-semibold text-white transition hover:bg-primary/90"
                    >
                      Switch Account
                    </Link>
                  </div>
                ) : !session?.user ? (
                  <div className="rounded-xl border border-border bg-card px-6 py-10 text-center">
                    <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-brand-accent text-brand-accent-foreground">
                      <UserRound className="size-5" />
                    </span>
                    <h1 className="mt-3 text-base font-semibold text-foreground">Sign in to continue your booking</h1>
                    <p className="mx-auto mt-2 max-w-md text-xs leading-5 text-muted-foreground">
                      Your passenger account is used to securely create and manage this booking.
                    </p>
                    <Link
                      href={signInHref}
                      className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 text-xs font-semibold text-white transition hover:bg-primary/90"
                    >
                      Sign In / Create Account <ArrowRight className="size-3.5" />
                    </Link>
                  </div>
                ) : !allSeatsAvailable ? (
                  <div className="rounded-xl border border-status-danger bg-card p-5">
                    <div className="flex items-start gap-3">
                      <XCircle className="mt-0.5 size-5 shrink-0 text-status-danger" />
                      <div className="min-w-0">
                        <h1 className="text-sm font-semibold text-foreground">Your seat selection needs an update</h1>
                        <p className="mt-1 text-xs leading-5 text-muted-foreground">
                          {unavailableSeats.length > 0
                            ? "Seat " + unavailableSeats.map((seat) => seat.label).join(", ") + " is no longer available."
                            : "One or more selected seats could not be found on this trip."}
                        </p>
                        <button
                          type="button"
                          onClick={() => router.push("/trips/" + tripId + "?" + new URLSearchParams({
                            originLocationId,
                            destinationLocationId,
                            serviceDate,
                          }).toString())}
                          className="mt-3 inline-flex h-9 items-center gap-2 rounded-md bg-primary px-4 text-xs font-semibold text-white"
                        >
                          Choose Seats Again <ArrowRight className="size-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleConfirmBooking} noValidate>
                    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)]">
                      <section>
                        <h1 className="text-lg font-semibold tracking-[-0.025em] text-foreground">
                          Passenger Details
                        </h1>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Enter the details of each traveller travelling on this journey.
                        </p>

                        <div className="mt-3 space-y-3">
                          {selectedSeats.map((seat, index) => (
                            <PassengerFormCard
                              key={seat.seatId}
                              index={index}
                              seat={seat}
                              details={travellers[seat.seatId] ?? { travellerName: "", travellerPhone: "" }}
                              attempted={attempted}
                              onChange={handleTravellerChange}
                            />
                          ))}
                        </div>

                        <div className="mt-3 flex items-start gap-2 rounded-lg border border-border bg-card px-3 py-3 text-[10px] leading-4 text-muted-foreground">
                          <Info className="mt-0.5 size-3.5 shrink-0 text-brand-teal-strong" />
                          The mobile number entered for each traveller will be associated with that seat&apos;s booking details for boarding verification and schedule updates.
                        </div>

                        {submitError ? (
                          <div role="alert" className="mt-3 flex items-start gap-2 rounded-lg border border-status-danger bg-status-danger-soft px-3 py-2.5 text-[11px] leading-5 text-status-danger">
                            <XCircle className="mt-0.5 size-3.5 shrink-0" />
                            {submitError}
                          </div>
                        ) : null}

                        {attempted && !hasValidTravellerDetails() ? (
                          <p role="alert" className="mt-3 text-[10px] text-status-danger">
                            Complete all passenger names and valid mobile numbers before confirming.
                          </p>
                        ) : null}
                      </section>

                      <BookingSummary
                        trip={trip}
                        seats={selectedSeats}
                        busy={submitting}
                        valid={canConfirm}
                        onBack={() => router.push("/trips/" + tripId + "?" + new URLSearchParams({
                          originLocationId,
                          destinationLocationId,
                          serviceDate,
                        }).toString())}
                      />
                    </div>
                  </form>
                )}
              </>
            )}
          </>
        )}
      </main>
      <GlobalFooter />
    </div>
  );
}
