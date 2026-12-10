"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AlertCircle, ArrowLeft, Clock3, Info, Ticket } from "lucide-react";

import { ApiError } from "@/lib/api-client";
import {
  getOperatorBooking,
  getOperatorTrip,
  type OperatorBooking,
  type OperatorTrip,
} from "@/lib/operator-api";
import { useOperatorMembership } from "@/components/operator/workspace/operator-membership-context";

function formatMoney(paisa: number) {
  return new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: "BDT",
    maximumFractionDigits: 2,
  }).format(paisa / 100);
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Dhaka",
  }).format(new Date(value));
}

function StatusPill({ status }: { status: OperatorBooking["status"] }) {
  const style =
    status === "CONFIRMED"
      ? "bg-status-success-soft text-status-success"
      : status === "PENDING_PAYMENT"
        ? "bg-status-warning-soft text-status-warning"
        : status === "EXPIRED"
          ? "bg-muted text-muted-foreground"
          : "bg-status-danger-soft text-status-danger";
  const label = status.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());

  return (
    <span className={"inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold " + style}>
      {label}
    </span>
  );
}

export default function BookingDetailPage() {
  const params = useParams<{ bookingId: string }>();
  const bookingId = params.bookingId;
  const membership = useOperatorMembership();
  const operatorId = membership?.operatorId;
  const [booking, setBooking] = useState<OperatorBooking | null>(null);
  const [trip, setTrip] = useState<OperatorTrip | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    if (!operatorId || !bookingId) return;
    const controller = new AbortController();

    async function loadBooking() {
      const result = await getOperatorBooking(operatorId!, bookingId, controller.signal);
      if (controller.signal.aborted) return;
      setBooking(result);

      // The current operator detail endpoint returns the booking record only.
      // Fetch the associated immutable Trip snapshot separately for display.
      const tripResult = await getOperatorTrip(operatorId!, result.tripId, controller.signal);
      if (controller.signal.aborted) return;
      setTrip(tripResult);
    }

    loadBooking()
      .then(() => setError(null))
      .catch((requestError: unknown) => {
        if (controller.signal.aborted || (requestError instanceof Error && requestError.name === "AbortError")) return;
        setError(
          requestError instanceof ApiError && requestError.status === 404
            ? "This booking or its trip was not found in the selected operator workspace."
            : requestError instanceof Error
              ? requestError.message
              : "Booking details could not be loaded.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [operatorId, bookingId, retryKey]);

  const basePath = operatorId ? "/operator/" + encodeURIComponent(operatorId) + "/bookings" : "/operator";
  const boardingStop = useMemo(
    () => trip?.stops.find((stop) => stop.sequence === booking?.fromSequence),
    [trip, booking],
  );
  const droppingStop = useMemo(
    () => trip?.stops.find((stop) => stop.sequence === booking?.toSequence),
    [trip, booking],
  );

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl animate-pulse space-y-4">
        <div className="h-4 w-28 rounded bg-muted" />
        <div className="h-32 rounded-xl bg-muted" />
        <div className="h-64 rounded-xl bg-muted" />
      </div>
    );
  }

  if (error || !booking || !trip) {
    return (
      <section className="rounded-xl border border-status-danger/30 bg-card px-5 py-12 text-center">
        <AlertCircle className="mx-auto size-7 text-status-danger" />
        <h1 className="mt-3 text-sm font-semibold text-foreground">Booking unavailable</h1>
        <p className="mx-auto mt-1 max-w-lg text-xs leading-5 text-muted-foreground">
          {error ?? "Booking details are unavailable."}
        </p>
        <div className="mt-4 flex justify-center gap-2">
          <button
            type="button"
            onClick={() => { setLoading(true); setError(null); setRetryKey((value) => value + 1); }}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground"
          >
            Retry
          </button>
          <Link href={basePath} className="inline-flex h-9 items-center rounded-lg border border-border px-4 text-xs font-semibold text-foreground">
            Back to bookings
          </Link>
        </div>
      </section>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <Link href={basePath} className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-3.5" />Back to bookings
        </Link>
      </div>

      <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-teal">Booking record</p>
            <h1 className="mt-1.5 text-xl font-bold tracking-tight text-foreground">
              #{booking.id.slice(-10).toUpperCase()}
            </h1>
            <p className="mt-1 text-xs text-muted-foreground">
              {booking.salesChannel === "ONLINE" ? "Passenger online booking" : "Operator counter booking"}
            </p>
          </div>
          <StatusPill status={booking.status} />
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-border bg-background p-3">
            <p className="text-[10px] font-medium text-muted-foreground">Total amount</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-foreground">{formatMoney(booking.totalAmountPaisa)}</p>
          </div>
          <div className="rounded-lg border border-border bg-background p-3">
            <p className="text-[10px] font-medium text-muted-foreground">Seats</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-foreground">{booking.seats.length}</p>
          </div>
          <div className="rounded-lg border border-border bg-background p-3">
            <p className="text-[10px] font-medium text-muted-foreground">Sales channel</p>
            <p className="mt-1 text-sm font-semibold text-foreground">{booking.salesChannel === "ONLINE" ? "Online" : "Counter"}</p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-muted-foreground">
          <span>Created {formatDateTime(booking.createdAt)}</span>
          <span>·</span>
          <span>Updated {formatDateTime(booking.updatedAt)}</span>
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <Ticket className="size-4 text-muted-foreground" />
          <h2 className="text-sm font-semibold text-foreground">Journey details</h2>
        </div>
        <p className="mt-1 text-[11px] text-muted-foreground">{trip.routeNameSnapshot} · {trip.busRegistrationSnapshot} · {trip.serviceDate}</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
          <div>
            <p className="text-lg font-semibold tabular-nums text-foreground">{boardingStop ? formatDateTime(boardingStop.departureAt) : "—"}</p>
            <p className="mt-1 text-xs font-semibold text-foreground">{boardingStop?.locationName ?? "Boarding stop unavailable"}</p>
            <p className="mt-0.5 text-[10px] text-muted-foreground">{boardingStop?.city ?? ""}</p>
          </div>
          <div className="hidden h-px w-16 bg-border sm:block" />
          <div className="sm:text-right">
            <p className="text-lg font-semibold tabular-nums text-foreground">{droppingStop ? formatDateTime(droppingStop.arrivalAt) : "—"}</p>
            <p className="mt-1 text-xs font-semibold text-foreground">{droppingStop?.locationName ?? "Dropping stop unavailable"}</p>
            <p className="mt-0.5 text-[10px] text-muted-foreground">{droppingStop?.city ?? ""}</p>
          </div>
        </div>
        <p className="mt-4 text-[10px] text-muted-foreground">Trip ID: {booking.tripId}</p>
      </section>

      <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-foreground">Travellers and seats</h2>
        <div className="mt-3 space-y-3">
          {booking.seats.map((seat) => (
            <article key={seat.seatId} className="rounded-lg border border-border bg-background p-3.5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-foreground">{seat.travellerName}</p>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">{seat.travellerPhone}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-brand-accent px-2.5 py-1 text-[10px] font-semibold text-brand-accent-foreground">
                    Seat {seat.seatLabel}
                  </span>
                  <span className="rounded-full bg-muted px-2 py-1 text-[9px] font-medium text-muted-foreground">
                    {seat.seatCategory}
                  </span>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap justify-between gap-2 border-t border-border pt-3 text-[10px]">
                <span className="text-muted-foreground">Fare (base + category adjustment)</span>
                <span className="font-semibold tabular-nums text-foreground">{formatMoney(seat.totalFarePaisa)}</span>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-foreground">Booking and hold information</h2>
        <dl className="mt-3 grid gap-3 text-[10px] sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">Booking reference</dt>
            <dd className="mt-1 break-all font-medium text-foreground">{booking.id}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Created by user</dt>
            <dd className="mt-1 break-all font-medium text-foreground">{booking.createdByUserId}</dd>
          </div>
          {booking.holdExpiresAt ? (
            <div>
              <dt className="text-muted-foreground">Hold expires</dt>
              <dd className="mt-1 inline-flex items-center gap-1.5 font-semibold text-foreground">
                <Clock3 className="size-3.5" />{formatDateTime(booking.holdExpiresAt)}
              </dd>
            </div>
          ) : null}
          {booking.confirmedAt ? (
            <div>
              <dt className="text-muted-foreground">Confirmed at</dt>
              <dd className="mt-1 font-medium text-foreground">{formatDateTime(booking.confirmedAt)}</dd>
            </div>
          ) : null}
        </dl>
      </section>

      {booking.status === "PENDING_PAYMENT" ? (
        <section className="rounded-xl border border-status-warning/30 bg-status-warning-soft/20 p-4">
          <div className="flex items-start gap-2">
            <Clock3 className="mt-0.5 size-4 shrink-0 text-status-warning" />
            <div>
              <h2 className="text-xs font-semibold text-foreground">Temporary payment hold</h2>
              <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                These seats are held temporarily. This status does not mean the passenger has paid or that counter cash has been collected.
                Payment settlement and booking confirmation are not available in this stage.
              </p>
              {booking.holdExpiresAt ? (
                <p className="mt-2 text-[10px] font-semibold text-foreground">Scheduled expiry: {formatDateTime(booking.holdExpiresAt)}</p>
              ) : null}
            </div>
          </div>
        </section>
      ) : (
        <p className="flex items-start gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2.5 text-[10px] leading-5 text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0" />
          Booking status is read-only in FE-10. Payment, counter cash settlement, confirmation, cancellation and refund operations belong to later stages.
        </p>
      )}
    </div>
  );
}
