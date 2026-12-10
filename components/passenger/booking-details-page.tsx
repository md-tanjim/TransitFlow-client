"use client";

import Link from "next/link";
import GlobalNavbar from "@/components/layout/global-navbar";
import GlobalFooter from "@/components/layout/global-footer";
import {
  AlertCircle,
  ArrowLeft,
  BusFront,
  CheckCircle2,
  Clock3,
  Copy,
  Info,
  LoaderCircle,
  ReceiptText,
  ShieldCheck,
  Ticket,
  UserRound,
  XCircle,
} from "lucide-react";
import { useEffect, useState } from "react";

import {
  getPassengerBooking,
  PassengerApiError,
  type PassengerBookingListItem,
  type PassengerBookingStatus,
  type PassengerSeatCategory,
} from "@/lib/passenger-api";
import { authClient } from "@/lib/auth-client";

interface BookingDetailsPageProps {
  bookingId: string;
}

const STATUS_LABELS: Record<PassengerBookingStatus, string> = {
  PENDING_PAYMENT: "Pending Payment",
  CONFIRMED: "Confirmed",
  EXPIRED: "Expired",
  CANCELLED: "Cancelled",
};

const CATEGORY_LABELS: Record<PassengerSeatCategory, string> = {
  STANDARD: "Regular",
  PREMIUM: "Premium",
  SLEEPER: "Sleeper",
};

const STATUS_STYLES: Record<PassengerBookingStatus, string> = {
  PENDING_PAYMENT: "border-status-warning bg-status-warning-soft text-status-warning",
  CONFIRMED: "border-status-success bg-status-success-soft text-status-success",
  EXPIRED: "border-border bg-muted text-muted-foreground",
  CANCELLED: "border-status-danger bg-status-danger-soft text-status-danger",
};

function formatMoney(amountPaisa: number): string {
  return "৳" + new Intl.NumberFormat("en-BD", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(amountPaisa / 100);
}

function formatDate(value: string): string {
  const parts = value.split("-").map(Number);
  if (parts.length !== 3 || parts.some((part) => !Number.isFinite(part))) return value;
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  }).format(new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], 6)));
}

function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Dhaka",
  }).format(new Date(value));
}

function formatTime(value: string): string {
  return new Intl.DateTimeFormat("en-BD", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Dhaka",
  }).format(new Date(value));
}

function StatusPill({ status }: { status: PassengerBookingStatus }) {
  return (
    <span className={"inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[10px] font-semibold " + STATUS_STYLES[status]}>
      {status === "CONFIRMED" ? <CheckCircle2 className="size-3.5" /> : null}
      {status === "PENDING_PAYMENT" ? <Clock3 className="size-3.5" /> : null}
      {status === "EXPIRED" ? <AlertCircle className="size-3.5" /> : null}
      {status === "CANCELLED" ? <XCircle className="size-3.5" /> : null}
      {STATUS_LABELS[status]}
    </span>
  );
}

function StatusMessage({ booking }: { booking: PassengerBookingListItem }) {
  const statusContent: Record<PassengerBookingStatus, { title: string; message: string }> = {
    PENDING_PAYMENT: {
      title: "Your booking is awaiting payment",
      message: booking.holdExpiresAt
        ? "The selected seats are held until " + formatDateTime(booking.holdExpiresAt) + ". Payment is not available in this stage."
        : "This booking is pending payment. Its hold-expiry time was not supplied by the server.",
    },
    CONFIRMED: {
      title: "Your booking is confirmed",
      message: booking.confirmedAt
        ? "Confirmation was recorded on " + formatDateTime(booking.confirmedAt) + "."
        : "The booking is marked as confirmed.",
    },
    EXPIRED: {
      title: "This booking hold has expired",
      message: "The temporary seat hold is no longer active. Start a new search to make another booking.",
    },
    CANCELLED: {
      title: "This booking was cancelled",
      message: "This booking is no longer active. Any further cancellation or refund information is not available here.",
    },
  };

  const content = statusContent[booking.status];
  const tones: Record<PassengerBookingStatus, string> = {
    PENDING_PAYMENT: "border-status-warning bg-status-warning-soft",
    CONFIRMED: "border-status-success bg-status-success-soft",
    EXPIRED: "border-border bg-muted",
    CANCELLED: "border-status-danger bg-status-danger-soft",
  };

  return (
    <section className={"rounded-xl border px-4 py-4 " + tones[booking.status]}>
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-card/80 text-muted-foreground">
          {booking.status === "PENDING_PAYMENT" ? <Clock3 className="size-4" /> : null}
          {booking.status === "CONFIRMED" ? <CheckCircle2 className="size-4 text-status-success" /> : null}
          {booking.status === "EXPIRED" ? <AlertCircle className="size-4" /> : null}
          {booking.status === "CANCELLED" ? <XCircle className="size-4 text-status-danger" /> : null}
        </span>
        <div className="min-w-0">
          <h2 className="text-xs font-semibold text-foreground">{content.title}</h2>
          <p className="mt-1 text-[11px] leading-5 text-muted-foreground">{content.message}</p>
        </div>
      </div>
    </section>
  );
}

function DetailSkeleton() {
  return (
    <div className="min-h-screen bg-background">
      <GlobalNavbar />
      <main className="mx-auto max-w-[1120px] animate-pulse px-4 py-7 sm:px-6 lg:px-7">
      <div className="h-4 w-44 rounded bg-muted" />
      <div className="mt-5 h-24 rounded-xl bg-card" />
      <div className="mt-4 h-24 rounded-xl bg-card" />
      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(300px,0.8fr)]">
        <div className="h-[420px] rounded-xl bg-card" />
        <div className="h-[360px] rounded-xl bg-card" />
      </div>
      </main>
    </div>
  );
}

function BookingReference({ bookingId }: { bookingId: string }) {
  const displayReference = "TF-" + bookingId.slice(-8).toUpperCase();

  async function copyReference() {
    try {
      await navigator.clipboard.writeText(bookingId);
    } catch {
      // Clipboard permissions are browser-controlled; the full ID remains visible in the title.
    }
  }

  return (
    <button
      type="button"
      onClick={copyReference}
      title={"Copy full booking ID: " + bookingId}
      className="inline-flex items-center gap-1.5 rounded-md border border-border bg-brand-accent px-2.5 py-1.5 font-mono text-[10px] font-semibold text-brand-accent-foreground transition hover:bg-brand-accent"
    >
      {displayReference}
      <Copy className="size-3" />
    </button>
  );
}

function TripSummary({ booking }: { booking: PassengerBookingListItem }) {
  const snapshot = booking.tripSnapshot;

  if (!snapshot) {
    return (
      <section className="rounded-xl border border-border bg-card p-5">
        <div className="flex items-start gap-3">
          <BusFront className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
          <div>
            <h2 className="text-sm font-semibold text-foreground">Journey information unavailable</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              The saved Trip record or its stop details could not be found. Your booking and fare snapshots are still shown below.
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-border bg-card p-4 shadow-[0_2px_8px_rgba(22,50,79,0.025)] sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-accent text-foreground">
            <BusFront className="size-5" />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-foreground">
              {snapshot.operatorName || "Bus Operator"}
            </h2>
            <p className="mt-1 truncate text-[10px] text-muted-foreground">{snapshot.routeName}</p>
            <p className="mt-0.5 text-[10px] text-muted-foreground">{snapshot.busRegistration}</p>
          </div>
        </div>
        <div className="rounded-md bg-muted px-2.5 py-1.5 text-[10px] font-medium text-muted-foreground">
          Journey: {formatDate(snapshot.serviceDate)}
        </div>
      </div>

      <div className="grid grid-cols-1 items-center gap-4 pt-4 sm:grid-cols-[1fr_minmax(90px,0.55fr)_1fr]">
        <div className="min-w-0">
          <p className="text-lg font-semibold tabular-nums text-foreground">
            {formatTime(snapshot.boarding.departureAt)}
          </p>
          <p className="mt-1 text-xs font-semibold text-foreground">{snapshot.boarding.city}</p>
          <p className="mt-0.5 text-[10px] leading-4 text-muted-foreground">{snapshot.boarding.locationName}</p>
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="size-2 shrink-0 rounded-full border-2 border-brand-teal bg-card" />
            <span className="h-px flex-1 bg-border" />
            <span className="size-2 shrink-0 rounded-full bg-brand-teal" />
          </div>
          <p className="mt-1.5 text-center text-[9px] font-medium text-muted-foreground">
            Stop {snapshot.boarding.sequence} → {snapshot.dropping.sequence}
          </p>
        </div>
        <div className="min-w-0 sm:text-right">
          <p className="text-lg font-semibold tabular-nums text-foreground">
            {formatTime(snapshot.dropping.arrivalAt)}
          </p>
          <p className="mt-1 text-xs font-semibold text-foreground">{snapshot.dropping.city}</p>
          <p className="mt-0.5 text-[10px] leading-4 text-muted-foreground">{snapshot.dropping.locationName}</p>
        </div>
      </div>
    </section>
  );
}

function PassengerSeatCard({
  seat,
  index,
}: {
  seat: PassengerBookingListItem["seats"][number];
  index: number;
}) {
  const categoryStyles =
    seat.seatCategory === "PREMIUM"
      ? "bg-status-warning-soft text-status-warning"
      : seat.seatCategory === "SLEEPER"
        ? "bg-brand-purple-soft text-brand-purple"
        : "bg-muted text-brand-accent-foreground";

  return (
    <article className="rounded-lg border border-border bg-card p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <span className="flex size-7 items-center justify-center rounded-full bg-brand-accent text-[10px] font-semibold text-brand-accent-foreground">
            {index + 1}
          </span>
          <div>
            <p className="text-[11px] font-semibold text-foreground">{seat.travellerName}</p>
            <p className="mt-0.5 text-[10px] text-muted-foreground">{seat.travellerPhone}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="rounded-md bg-brand-accent px-2 py-1 text-[10px] font-semibold text-brand-accent-foreground">
            Seat {seat.seatLabel}
          </span>
          <span className={"rounded-full px-2 py-1 text-[9px] font-medium " + categoryStyles}>
            {CATEGORY_LABELS[seat.seatCategory]}
          </span>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 pt-3 text-[10px]">
        <div>
          <p className="text-muted-foreground">Base fare</p>
          <p className="mt-1 font-medium tabular-nums text-foreground">{formatMoney(seat.baseFarePaisa)}</p>
        </div>
        <div>
          <p className="text-muted-foreground">Category adjustment</p>
          <p className="mt-1 font-medium tabular-nums text-foreground">
            {seat.categoryAdjustmentPaisa > 0
              ? "+" + formatMoney(seat.categoryAdjustmentPaisa)
              : formatMoney(0)}
          </p>
        </div>
        <div className="text-right">
          <p className="text-muted-foreground">Seat total</p>
          <p className="mt-1 font-semibold tabular-nums text-foreground">{formatMoney(seat.totalFarePaisa)}</p>
        </div>
      </div>
    </article>
  );
}

function BookingMetaCard({ booking }: { booking: PassengerBookingListItem }) {
  return (
    <section className="rounded-xl border border-border bg-card p-4 shadow-[0_2px_8px_rgba(22,50,79,0.025)] sm:p-5">
      <div className="flex items-center gap-2 border-b border-border pb-3">
        <ReceiptText className="size-4 text-muted-foreground" />
        <h2 className="text-xs font-semibold text-foreground">Booking Information</h2>
      </div>
      <dl className="mt-3 grid grid-cols-1 gap-x-5 gap-y-3 sm:grid-cols-2">
        <div>
          <dt className="text-[10px] text-muted-foreground">Booking Reference</dt>
          <dd className="mt-1"><BookingReference bookingId={booking.id} /></dd>
        </div>
        <div>
          <dt className="text-[10px] text-muted-foreground">Booking Status</dt>
          <dd className="mt-1"><StatusPill status={booking.status} /></dd>
        </div>
        <div>
          <dt className="text-[10px] text-muted-foreground">Booked On</dt>
          <dd className="mt-1 text-[11px] font-medium text-foreground">{formatDateTime(booking.createdAt)}</dd>
        </div>
        <div>
          <dt className="text-[10px] text-muted-foreground">Last Updated</dt>
          <dd className="mt-1 text-[11px] font-medium text-foreground">{formatDateTime(booking.updatedAt)}</dd>
        </div>
        {booking.confirmedAt ? (
          <div>
            <dt className="text-[10px] text-muted-foreground">Confirmed On</dt>
            <dd className="mt-1 text-[11px] font-medium text-foreground">{formatDateTime(booking.confirmedAt)}</dd>
          </div>
        ) : null}
        <div>
          <dt className="text-[10px] text-muted-foreground">Sales Channel</dt>
          <dd className="mt-1 text-[11px] font-medium text-foreground">Online</dd>
        </div>
      </dl>
    </section>
  );
}

function FareSummary({ booking }: { booking: PassengerBookingListItem }) {
  return (
    <aside className="lg:sticky lg:top-5">
      <section className="rounded-xl border border-border bg-card p-4 shadow-[0_2px_8px_rgba(22,50,79,0.035)] sm:p-5">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h2 className="text-sm font-semibold text-foreground">Fare Summary</h2>
          <span className="rounded-full bg-brand-accent px-2.5 py-1 text-[10px] font-semibold text-brand-accent-foreground">
            {booking.seats.length} {booking.seats.length === 1 ? "seat" : "seats"}
          </span>
        </div>

        <div className="space-y-3 border-b border-border py-4">
          {booking.seats.map((seat) => (
            <div key={seat.seatId} className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-foreground">
                  {seat.seatLabel} · {CATEGORY_LABELS[seat.seatCategory]}
                </p>
                <p className="mt-0.5 truncate text-[10px] text-muted-foreground">{seat.travellerName}</p>
              </div>
              <p className="shrink-0 text-[11px] font-semibold tabular-nums text-foreground">
                {formatMoney(seat.totalFarePaisa)}
              </p>
            </div>
          ))}
        </div>

        <div className="space-y-2 py-4 text-[11px]">
          <div className="flex items-center justify-between gap-3 text-muted-foreground">
            <span>Base fare</span>
            <span className="font-medium tabular-nums text-foreground">
              {formatMoney(booking.seats.reduce((sum, seat) => sum + seat.baseFarePaisa, 0))}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3 text-muted-foreground">
            <span>Category adjustments</span>
            <span className="font-medium tabular-nums text-foreground">
              {formatMoney(booking.seats.reduce((sum, seat) => sum + seat.categoryAdjustmentPaisa, 0))}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
            <span className="font-semibold text-foreground">Total Payable</span>
            <span className="text-xl font-bold tabular-nums text-foreground">
              {formatMoney(booking.totalAmountPaisa)}
            </span>
          </div>
        </div>

        <p className="flex items-start gap-2 rounded-md bg-background px-3 py-2.5 text-[10px] leading-4 text-muted-foreground">
          <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-brand-teal-strong" />
          Fares shown are the amounts saved with this booking.
        </p>
      </section>
    </aside>
  );
}

export default function BookingDetailsPage({ bookingId }: BookingDetailsPageProps) {
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const role = (session?.user as { role?: string } | undefined)?.role;
  const sessionUserId = session?.user?.id;
  const [booking, setBooking] = useState<PassengerBookingListItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    if (!sessionUserId || role !== "PASSENGER") return;

    const controller = new AbortController();
    getPassengerBooking(bookingId, controller.signal)
      .then((result) => {
        setBooking(result);
        setNotFound(false);
        setError(null);
      })
      .catch((requestError: unknown) => {
        if (requestError instanceof Error && requestError.name === "AbortError") return;
        if (requestError instanceof PassengerApiError && requestError.status === 404) {
          setNotFound(true);
          setError(null);
        } else {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "We could not load this booking.",
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [bookingId, sessionUserId, role, retryKey]);


  if (sessionPending || (session?.user && role === "PASSENGER" && loading)) {
    return <DetailSkeleton />;
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <GlobalNavbar />

      <main className="mx-auto max-w-[1120px] px-4 pb-10 pt-5 sm:px-6 lg:px-7">
        <div className="mb-5 flex items-center justify-between gap-3 text-[11px]">
          <div className="flex min-w-0 items-center gap-2">
            <Link href="/" className="text-muted-foreground transition hover:text-foreground">Find Trips</Link>
            <span className="text-muted-foreground">›</span>
            <Link href="/bookings" className="text-muted-foreground transition hover:text-foreground">My Bookings</Link>
            <span className="text-muted-foreground">›</span>
            <span className="truncate font-semibold text-foreground">Booking Details</span>
          </div>
          <Link href="/bookings" className="inline-flex shrink-0 items-center gap-1.5 text-[10px] font-medium text-muted-foreground transition hover:text-foreground">
            <ArrowLeft className="size-3.5" />
            <span className="hidden sm:inline">Back to My Bookings</span>
            <span className="sm:hidden">Back</span>
          </Link>
        </div>

        {!session?.user ? (
          <section className="rounded-xl border border-border bg-card px-5 py-12 text-center">
            <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-brand-accent text-brand-accent-foreground">
              <UserRound className="size-5" />
            </span>
            <h1 className="mt-3 text-sm font-semibold text-foreground">Sign in to view this booking</h1>
            <p className="mt-1 text-xs text-muted-foreground">Booking details are private and available only to the passenger who created the booking.</p>
            <Link
              href={"/sign-in?callbackURL=" + encodeURIComponent("/bookings/" + bookingId)}
              className="mt-5 inline-flex h-10 items-center justify-center rounded-md bg-primary px-5 text-xs font-semibold text-white transition hover:bg-primary/90"
            >
              Sign In
            </Link>
          </section>
        ) : role !== "PASSENGER" ? (
          <section className="rounded-xl border border-border bg-card px-5 py-12 text-center">
            <AlertCircle className="mx-auto size-7 text-status-warning" />
            <h1 className="mt-3 text-sm font-semibold text-foreground">Passenger account required</h1>
            <p className="mt-1 text-xs text-muted-foreground">Only the passenger account associated with an online booking can view its details.</p>
            <Link href="/bookings" className="mt-5 inline-flex h-9 items-center rounded-md border border-input px-4 text-xs font-medium text-muted-foreground">
              Return to My Bookings
            </Link>
          </section>
        ) : error || notFound || !booking ? (
          <section className="rounded-xl border border-border bg-card px-5 py-12 text-center">
            <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-status-danger-soft text-status-danger">
              {notFound ? <Ticket className="size-5" /> : <AlertCircle className="size-5" />}
            </span>
            <h1 className="mt-3 text-sm font-semibold text-foreground">
              {notFound ? "Booking not found" : "Booking details could not be loaded"}
            </h1>
            <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-muted-foreground">
              {notFound
                ? "This booking does not exist or is not available to your passenger account."
                : error || "We could not retrieve this booking right now."}
            </p>
            <div className="mt-5 flex justify-center gap-2">
              {!notFound ? (
                <button
                  type="button"
                  onClick={() => {
                    setLoading(true);
                    setError(null);
                    setRetryKey((current) => current + 1);
                  }}
                  className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-4 text-xs font-semibold text-white transition hover:bg-primary/90"
                >
                  <LoaderCircle className="size-3.5" />
                  Retry
                </button>
              ) : null}
              <Link href="/bookings" className="inline-flex h-9 items-center rounded-md border border-input bg-card px-4 text-xs font-semibold text-foreground transition hover:bg-muted">
                My Bookings
              </Link>
            </div>
          </section>
        ) : (
          <>
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="text-[25px] font-bold tracking-[-0.035em] text-foreground sm:text-[28px]">
                  Booking Details
                </h1>
                <p className="mt-1 text-xs text-muted-foreground">Review your booking, traveller information and fare breakdown.</p>
              </div>
              <div className="flex items-center gap-2">
                <BookingReference bookingId={booking.id} />
                <StatusPill status={booking.status} />
              </div>
            </div>

            <StatusMessage booking={booking} />

            <div className="mt-4">
              <TripSummary booking={booking} />
            </div>

            <div className="mt-4 grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(300px,0.8fr)]">
              <div className="space-y-4">
                <section className="rounded-xl border border-border bg-card p-4 shadow-[0_2px_8px_rgba(22,50,79,0.025)] sm:p-5">
                  <div className="flex items-center justify-between border-b border-border pb-3">
                    <div className="flex items-center gap-2">
                      <UserRound className="size-4 text-muted-foreground" />
                      <h2 className="text-sm font-semibold text-foreground">Traveller & Seat Details</h2>
                    </div>
                    <span className="rounded-full bg-brand-accent px-2.5 py-1 text-[10px] font-semibold text-brand-accent-foreground">
                      {booking.seats.length} {booking.seats.length === 1 ? "traveller" : "travellers"}
                    </span>
                  </div>
                  <div className="mt-3 space-y-3">
                    {booking.seats.map((seat, index) => (
                      <PassengerSeatCard key={seat.seatId} seat={seat} index={index} />
                    ))}
                  </div>
                </section>
                <BookingMetaCard booking={booking} />
              </div>

              <FareSummary booking={booking} />
            </div>

            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-start gap-2 text-[10px] leading-4 text-muted-foreground">
                <Info className="mt-0.5 size-3.5 shrink-0" />
                Booking details are read-only. Payment, ticket download and cancellation actions are not available in this stage.
              </p>
              <Link href="/bookings" className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-md border border-input bg-card px-4 text-[10px] font-semibold text-foreground transition hover:bg-muted">
                <ArrowLeft className="size-3.5" />
                My Bookings
              </Link>
            </div>
          </>
        )}
      </main>
      <GlobalFooter />
    </div>
  );
}
