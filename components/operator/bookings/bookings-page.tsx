"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertCircle, ChevronLeft, ChevronRight, RotateCw, Ticket } from "lucide-react";

import { ApiError } from "@/lib/api-client";
import {
  hasOperatorPermission,
  listOperatorBookings,
  type OperatorBooking,
} from "@/lib/operator-api";
import { useOperatorMembership } from "@/components/operator/workspace/operator-membership-context";

const PAGE_SIZE = 10;
type BookingStatus = OperatorBooking["status"] | "ALL";
type SalesChannel = OperatorBooking["salesChannel"] | "ALL";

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

export default function BookingsPage() {
  const membership = useOperatorMembership();
  const operatorId = membership?.operatorId;
  const canCreate = membership
    ? hasOperatorPermission(membership.role, "booking:create")
    : false;

  const [status, setStatus] = useState<BookingStatus>("ALL");
  const [channel, setChannel] = useState<SalesChannel>("ALL");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{
    items: OperatorBooking[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    if (!operatorId) return;
    const controller = new AbortController();

    listOperatorBookings(
      operatorId,
      {
        page,
        limit: PAGE_SIZE,
        status: status === "ALL" ? undefined : status,
        salesChannel: channel === "ALL" ? undefined : channel,
      },
      controller.signal,
    )
      .then((result) => {
        if (controller.signal.aborted) return;
        setData(result);
        setError(null);
      })
      .catch((requestError: unknown) => {
        if (controller.signal.aborted || (requestError instanceof Error && requestError.name === "AbortError")) return;
        setError(
          requestError instanceof ApiError && requestError.status === 0
            ? "The TransitFlow API could not be reached. Check that the backend is running."
            : requestError instanceof Error
              ? requestError.message
              : "Bookings could not be loaded.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [operatorId, page, status, channel, retryKey]);

  const total = data?.pagination.total ?? 0;
  const totalPages = Math.max(1, data?.pagination.totalPages ?? 1);
  const basePath = operatorId ? "/operator/" + encodeURIComponent(operatorId) + "/bookings" : "/operator";

  function changeStatus(value: BookingStatus) {
    setStatus(value);
    setPage(1);
    setLoading(true);
    setError(null);
  }

  function changeChannel(value: SalesChannel) {
    setChannel(value);
    setPage(1);
    setLoading(true);
    setError(null);
  }

  function retry() {
    setLoading(true);
    setError(null);
    setRetryKey((value) => value + 1);
  }

  if (!membership) {
    return <p className="text-xs text-muted-foreground">Verifying operator access…</p>;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-teal">
            Sales and reservations
          </p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-foreground">Bookings</h1>
          <p className="mt-1.5 max-w-xl text-xs leading-5 text-muted-foreground">
            Review online reservations and counter booking holds for this operator.
          </p>
        </div>
        {canCreate ? (
          <Link
            href={basePath + "/new"}
            className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90"
          >
            <Ticket className="size-4" />
            Create counter booking
          </Link>
        ) : null}
      </div>

      <section className="rounded-xl border border-border bg-card p-3.5 sm:p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-[10px] font-semibold text-muted-foreground">Booking status</span>
            <select
              value={status}
              onChange={(event) => changeStatus(event.target.value as BookingStatus)}
              className="mt-1.5 h-10 w-full rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-brand-teal focus:ring-2 focus:ring-brand-teal/15"
            >
              <option value="ALL">All statuses</option>
              <option value="PENDING_PAYMENT">Pending payment</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="EXPIRED">Expired</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </label>
          <label className="block">
            <span className="text-[10px] font-semibold text-muted-foreground">Sales channel</span>
            <select
              value={channel}
              onChange={(event) => changeChannel(event.target.value as SalesChannel)}
              className="mt-1.5 h-10 w-full rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-brand-teal focus:ring-2 focus:ring-brand-teal/15"
            >
              <option value="ALL">Online and counter</option>
              <option value="ONLINE">Online</option>
              <option value="COUNTER">Counter</option>
            </select>
          </label>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <p>{loading ? "Loading bookings…" : error ? "Bookings unavailable" : total + " booking" + (total === 1 ? "" : "s") + " found"}</p>
        <p>Booking times are shown in Asia/Dhaka</p>
      </div>

      {loading ? (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="flex animate-pulse items-center gap-4 border-b border-border px-4 py-4 last:border-0">
              <div className="size-9 rounded-lg bg-muted" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-48 rounded bg-muted" />
                <div className="h-2.5 w-40 rounded bg-muted" />
              </div>
              <div className="h-6 w-20 rounded-full bg-muted" />
            </div>
          ))}
        </div>
      ) : error ? (
        <section className="rounded-xl border border-status-danger/40 bg-card px-5 py-12 text-center">
          <AlertCircle className="mx-auto size-7 text-status-danger" />
          <h2 className="mt-3 text-sm font-semibold text-foreground">We couldn’t load bookings</h2>
          <p className="mx-auto mt-1 max-w-lg text-xs leading-5 text-muted-foreground">{error}</p>
          <button
            type="button"
            onClick={retry}
            className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground"
          >
            <RotateCw className="size-3.5" />
            Retry
          </button>
        </section>
      ) : !data?.items.length ? (
        <section className="rounded-xl border border-dashed border-border bg-card px-5 py-14 text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-xl bg-brand-accent text-brand-accent-foreground">
            <Ticket className="size-5" />
          </span>
          <h2 className="mt-3 text-sm font-semibold text-foreground">No bookings found</h2>
          <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-muted-foreground">
            {status !== "ALL" || channel !== "ALL"
              ? "Try changing the filters to see other bookings."
              : "Online bookings and counter booking holds will appear here."}
          </p>
          {status !== "ALL" || channel !== "ALL" ? (
            <button
              type="button"
              onClick={() => { changeStatus("ALL"); changeChannel("ALL"); }}
              className="mt-4 text-xs font-semibold text-brand-teal hover:underline"
            >
              Clear filters
            </button>
          ) : null}
        </section>
      ) : (
        <section className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="hidden grid-cols-[minmax(220px,1.5fr)_minmax(160px,1fr)_90px_105px_125px_105px_24px] gap-3 border-b border-border bg-muted/60 px-4 py-3 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground md:grid">
            <span>Journey</span><span>Booking</span><span>Channel</span><span>Total</span><span>Created</span><span>Status</span><span />
          </div>
          <div className="divide-y divide-border">
            {data.items.map((booking) => {
              const snapshot = booking.tripSnapshot;
              return (
                <Link
                  key={booking.id}
                  href={basePath + "/" + booking.id}
                  className="grid gap-3 px-4 py-4 transition hover:bg-muted/40 md:grid-cols-[minmax(220px,1.5fr)_minmax(160px,1fr)_90px_105px_125px_105px_24px] md:items-center md:gap-3"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-accent text-brand-accent-foreground">
                      <Ticket className="size-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-semibold text-foreground">
                        {snapshot ? snapshot.routeName : "Trip " + booking.tripId.slice(-8)}
                      </span>
                      <span className="mt-0.5 block truncate text-[10px] text-muted-foreground">
                        {snapshot
                          ? snapshot.boarding.locationName + " → " + snapshot.dropping.locationName
                          : booking.seats.length + " seat(s)"}
                      </span>
                    </span>
                  </span>
                  <span className="pl-12 md:pl-0">
                    <span className="block truncate text-[11px] font-medium text-foreground">#{booking.id.slice(-10).toUpperCase()}</span>
                    <span className="mt-0.5 block truncate text-[10px] text-muted-foreground">{booking.seats.map((seat) => seat.seatLabel).join(", ")}</span>
                  </span>
                  <span className="pl-12 text-[10px] font-medium text-muted-foreground md:pl-0">{booking.salesChannel === "ONLINE" ? "Online" : "Counter"}</span>
                  <span className="hidden text-[10px] font-semibold tabular-nums text-foreground md:block">{formatMoney(booking.totalAmountPaisa)}</span>
                  <span className="pl-12 text-[10px] text-muted-foreground md:pl-0">{formatDateTime(booking.createdAt)}</span>
                  <span className="pl-12 md:pl-0"><StatusPill status={booking.status} /></span>
                  <span className="hidden justify-end text-sm text-muted-foreground md:flex">›</span>
                  <span className="pl-12 text-[11px] font-semibold text-foreground md:hidden">{formatMoney(booking.totalAmountPaisa)}</span>
                </Link>
              );
            })}
          </div>
          <div className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[10px] text-muted-foreground">
              Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {total}
            </p>
            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => { setLoading(true); setPage((value) => Math.max(1, value - 1)); }}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-border px-3 text-[10px] font-medium text-muted-foreground disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="size-3.5" />Previous
              </button>
              <span className="min-w-16 text-center text-[10px] font-medium text-foreground">Page {page} / {totalPages}</span>
              <button
                type="button"
                disabled={page >= totalPages || loading}
                onClick={() => { setLoading(true); setPage((value) => Math.min(totalPages, value + 1)); }}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-border px-3 text-[10px] font-medium text-muted-foreground disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next<ChevronRight className="size-3.5" />
              </button>
            </div>
          </div>
        </section>
      )}

      <p className="text-[10px] leading-5 text-muted-foreground">
        Pending payment bookings are temporary holds. This workspace does not record cash settlement or confirm payment.
      </p>
    </div>
  );
}
