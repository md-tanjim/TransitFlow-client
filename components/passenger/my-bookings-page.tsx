"use client";

import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  BusFront,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  History,
  RotateCcw,
  Search,
  Ticket,
  UserRound,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import {
  getPassengerBookings,
  type PassengerBookingListItem,
  type PassengerBookingStatus,
  type Pagination,
} from "@/lib/passenger-api";
import { authClient } from "@/lib/auth-client";

type BookingFilter = "ALL" | PassengerBookingStatus;

interface BookingStats {
  total: number;
  pending: number;
  confirmed: number;
  expired: number;
}

const FILTERS: Array<{ value: BookingFilter; label: string }> = [
  { value: "ALL", label: "All Bookings" },
  { value: "PENDING_PAYMENT", label: "Pending Payment" },
  { value: "CONFIRMED", label: "Confirmed" },
  { value: "EXPIRED", label: "Expired" },
  { value: "CANCELLED", label: "Cancelled" },
];

const STATUS_LABELS: Record<PassengerBookingStatus, string> = {
  PENDING_PAYMENT: "Pending Payment",
  CONFIRMED: "Confirmed",
  EXPIRED: "Expired",
  CANCELLED: "Cancelled",
};

function formatMoney(amountPaisa: number): string {
  return "৳" + new Intl.NumberFormat("en-BD", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(amountPaisa / 100);
}

function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat("en-BD", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Dhaka",
  }).format(new Date(value));
}

function formatDate(value: string): string {
  const parts = value.split("-").map(Number);
  if (parts.length !== 3 || parts.some((part) => !Number.isFinite(part))) return value;
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  }).format(new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], 6)));
}

function BookingStatusBadge({ status }: { status: PassengerBookingStatus }) {
  const styles: Record<PassengerBookingStatus, string> = {
    PENDING_PAYMENT: "bg-[#fff3df] text-[#855b16]",
    CONFIRMED: "bg-[#e8f7f2] text-[#13745f]",
    EXPIRED: "bg-[#f0f3f6] text-[#64748b]",
    CANCELLED: "bg-[#fff0ed] text-[#a74336]",
  };

  return (
    <span className={"inline-flex items-center rounded-md px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.035em] " + styles[status]}>
      {STATUS_LABELS[status]}
    </span>
  );
}

function BookingCard({ booking }: { booking: PassengerBookingListItem }) {
  const snapshot = booking.tripSnapshot;
  const travellerNames = Array.from(
    new Set(booking.seats.map((seat) => seat.travellerName.trim()).filter(Boolean)),
  );
  const seatLabels = booking.seats.map((seat) => seat.seatLabel);
  const displayId = booking.id.slice(-8).toUpperCase();

  return (
    <article className="rounded-xl border border-[#e5eaf0] bg-white px-4 py-4 shadow-[0_2px_8px_rgba(22,50,79,0.025)] transition hover:border-[#d5dee7] hover:shadow-[0_5px_18px_rgba(22,50,79,0.045)] sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-[#edf0f4] pb-3">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
          <span
            title={booking.id}
            className="max-w-[140px] truncate rounded bg-[#edf4ff] px-2 py-1 font-mono text-[9px] font-medium text-[#315675]"
          >
            TF-{displayId}
          </span>
          <span className="text-[10px] text-[#8090a0]">
            Booked: {formatDateTime(booking.createdAt)}
          </span>
        </div>
        <BookingStatusBadge status={booking.status} />
      </div>

      <div className="grid grid-cols-1 items-center gap-4 pt-3 lg:grid-cols-[minmax(205px,1fr)_minmax(190px,1fr)_minmax(105px,0.55fr)_128px] lg:gap-5">
        <div className="min-w-0">
          {snapshot ? (
            <>
              <div className="flex min-w-0 items-center gap-2 text-xs font-semibold text-[#294258]">
                <span className="truncate">{snapshot.boarding.city || snapshot.boarding.locationName}</span>
                <span className="flex w-9 shrink-0 items-center gap-1">
                  <span className="size-1.5 rounded-full border border-[#0d9488] bg-white" />
                  <span className="h-px flex-1 bg-[#9eb6c4]" />
                  <span className="size-1.5 rounded-full bg-[#0d9488]" />
                </span>
                <span className="truncate">{snapshot.dropping.city || snapshot.dropping.locationName}</span>
              </div>
              <p className="mt-1.5 truncate text-[10px] text-[#7c8b9a]">
                {snapshot.boarding.locationName} → {snapshot.dropping.locationName}
              </p>
              <p className="mt-1 inline-flex items-center gap-1 text-[10px] text-[#7c8b9a]">
                <CalendarDays className="size-3" />
                Journey Date: {formatDate(snapshot.serviceDate)}
              </p>
            </>
          ) : (
            <>
              <p className="text-xs font-semibold text-[#40566b]">Trip details unavailable</p>
              <p className="mt-1 text-[10px] text-[#8b98a7]">Trip snapshot was not found.</p>
            </>
          )}
          {snapshot?.operatorName ? (
            <p className="mt-1 truncate text-[10px] text-[#8b98a7]">{snapshot.operatorName}</p>
          ) : null}
        </div>

        <div className="min-w-0">
          <p className="text-[10px] font-medium text-[#455c72]">
            {booking.seats.length} {booking.seats.length === 1 ? "seat" : "seats"}
            {seatLabels.length > 0 ? " (" + seatLabels.join(", ") + ")" : ""}
          </p>
          <p className="mt-1 truncate text-[10px] text-[#7c8b9a]" title={travellerNames.join(", ")}>
            Travellers: {travellerNames.length > 0 ? travellerNames.join(", ") : "Not available"}
          </p>
          {snapshot ? (
            <p className="mt-1 truncate text-[10px] text-[#9aa5b0]">
              {snapshot.routeName} · {snapshot.busRegistration}
            </p>
          ) : null}
        </div>

        <div className="border-t border-[#edf0f4] pt-3 lg:border-l lg:border-t-0 lg:py-1 lg:pl-4 lg:pt-1">
          <p className="text-lg font-bold tabular-nums text-[#16324f]">
            {formatMoney(booking.totalAmountPaisa)}
          </p>
          <p className="mt-0.5 text-[10px] text-[#8b98a7]">Total payable</p>
        </div>

        <div>
          <Link
            href={"/bookings/" + booking.id}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-[#16324f] px-4 text-[11px] font-semibold text-white transition hover:bg-[#214665]"
          >
            View Booking <ArrowRight className="size-3.5" />
          </Link>
        </div>
      </div>

      {booking.status === "PENDING_PAYMENT" && booking.holdExpiresAt ? (
        <div className="mt-3 flex items-center gap-2 rounded-md bg-[#fff7e9] px-3 py-2 text-[10px] font-medium text-[#74531b]">
          <Clock3 className="size-3.5 shrink-0" />
          Hold expires: {formatDateTime(booking.holdExpiresAt)}
        </div>
      ) : null}
    </article>
  );
}

function SummaryCard({
  label,
  value,
  icon,
  tone,
}: {
  label: string;
  value: number | null;
  icon: React.ReactNode;
  tone: "blue" | "amber" | "teal" | "slate";
}) {
  const tones = {
    blue: "bg-[#edf4ff] text-[#315675]",
    amber: "bg-[#fff1dc] text-[#946316]",
    teal: "bg-[#e8f7f2] text-[#13745f]",
    slate: "bg-[#f0f3f6] text-[#64748b]",
  };

  return (
    <div className="flex min-h-[76px] items-center justify-between rounded-xl border border-[#e5eaf0] bg-white px-4 py-3 shadow-[0_2px_8px_rgba(22,50,79,0.025)]">
      <div>
        <p className="text-[10px] text-[#8090a0]">{label}</p>
        <p className="mt-1 text-xl font-semibold tabular-nums text-[#1b3853]">
          {value === null ? <span className="inline-block h-6 w-7 animate-pulse rounded bg-[#edf1f5]" /> : value}
        </p>
      </div>
      <span className={"flex size-9 items-center justify-center rounded-lg " + tones[tone]}>
        {icon}
      </span>
    </div>
  );
}

function BookingListSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 3 }, (_, index) => (
        <div key={index} className="animate-pulse rounded-xl border border-[#e5eaf0] bg-white px-5 py-4">
          <div className="flex items-center justify-between border-b border-[#edf0f4] pb-3">
            <span className="h-4 w-36 rounded bg-[#edf1f5]" />
            <span className="h-5 w-24 rounded bg-[#edf1f5]" />
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-4">
            <span className="h-9 rounded bg-[#edf1f5]" />
            <span className="h-9 rounded bg-[#edf1f5]" />
            <span className="h-9 rounded bg-[#edf1f5]" />
            <span className="h-9 rounded bg-[#edf1f5]" />
          </div>
        </div>
      ))}
    </div>
  );
}

function EmptyBookings({ filtered }: { filtered: boolean }) {
  return (
    <div className="rounded-xl border border-dashed border-[#dbe3eb] bg-white px-5 py-12 text-center">
      <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-[#edf4ff] text-[#315675]">
        <Ticket className="size-5" />
      </span>
      <h2 className="mt-3 text-sm font-semibold text-[#193650]">
        {filtered ? "No bookings in this category" : "Your journeys will appear here."}
      </h2>
      <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-[#7b8999]">
        {filtered
          ? "Try another status filter to find a booking."
          : "When you book a trip with TransitFlow, you can track its status and view its details here."}
      </p>
      {!filtered ? (
        <Link
          href="/"
          className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-md bg-[#16324f] px-5 text-xs font-semibold text-white transition hover:bg-[#214665]"
        >
          Find Buses <Search className="size-3.5" />
        </Link>
      ) : null}
    </div>
  );
}

export default function MyBookingsPage() {
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const role = (session?.user as { role?: string } | undefined)?.role;

  const [filter, setFilter] = useState<BookingFilter>("ALL");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<PassengerBookingListItem[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [stats, setStats] = useState<BookingStats>({
    total: 0,
    pending: 0,
    confirmed: 0,
    expired: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statsError, setStatsError] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const selectedStatus = filter === "ALL" ? undefined : filter;
  const currentRange = useMemo(() => {
    const total = pagination?.total ?? 0;
    if (total === 0) return "Showing 0 bookings";
    const start = (page - 1) * (pagination?.limit ?? 4) + 1;
    const end = Math.min(page * (pagination?.limit ?? 4), total);
    return "Showing " + start + "–" + end + " of " + total + " bookings";
  }, [page, pagination]);

  useEffect(() => {
    if (!session?.user || role !== "PASSENGER") return;

    const controller = new AbortController();

    getPassengerBookings(
      { page, limit: 4, status: selectedStatus },
      controller.signal,
    )
      .then((result) => {
        setItems(result.items);
        setPagination(result.pagination);
      })
      .catch((requestError: unknown) => {
        if (requestError instanceof Error && requestError.name === "AbortError") return;
        setError(
          requestError instanceof Error
            ? requestError.message
            : "We could not load your bookings.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [session?.user, role, page, selectedStatus, refreshKey]);

  useEffect(() => {
    if (!session?.user || role !== "PASSENGER") return;

    const controller = new AbortController();

    Promise.all([
      getPassengerBookings({ page: 1, limit: 1 }, controller.signal),
      getPassengerBookings({ page: 1, limit: 1, status: "PENDING_PAYMENT" }, controller.signal),
      getPassengerBookings({ page: 1, limit: 1, status: "CONFIRMED" }, controller.signal),
      getPassengerBookings({ page: 1, limit: 1, status: "EXPIRED" }, controller.signal),
    ])
      .then(([all, pending, confirmed, expired]) => {
        setStats({
          total: all.pagination.total,
          pending: pending.pagination.total,
          confirmed: confirmed.pagination.total,
          expired: expired.pagination.total,
        });
      })
      .catch((requestError: unknown) => {
        if (requestError instanceof Error && requestError.name === "AbortError") return;
        setStatsError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setStatsLoading(false);
      });

    return () => controller.abort();
  }, [session?.user, role, refreshKey]);

  function selectFilter(next: BookingFilter) {
    setIsLoading(true);
    setError(null);
    setFilter(next);
    setPage(1);
  }

  function retry() {
    setIsLoading(true);
    setStatsLoading(true);
    setStatsError(false);
    setError(null);
    setRefreshKey((current) => current + 1);
  }

  function changePage(nextPage: number) {
    setIsLoading(true);
    setError(null);
    setPage(nextPage);
  }

  if (sessionPending) {
    return (
      <div className="min-h-screen bg-[#f7f9fc]">
        <div className="mx-auto max-w-[1160px] animate-pulse px-4 py-8 sm:px-6 lg:px-7">
          <div className="h-10 w-60 rounded bg-[#e7edf3]" />
          <div className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="h-20 rounded-xl bg-white" />
            ))}
          </div>
          <div className="mt-5 h-12 rounded-xl bg-white" />
          <div className="mt-4"><BookingListSkeleton /></div>
        </div>
      </div>
    );
  }

  const userName = session?.user?.name?.trim() || session?.user?.email || "Passenger";
  const userInitial = userName.charAt(0).toUpperCase();

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-[#172b4d]">
      <header className="border-b border-[#e8edf2] bg-white">
        <div className="mx-auto flex h-16 max-w-[1160px] items-center justify-between px-4 sm:px-6 lg:px-7">
          <Link href="/" className="flex items-center gap-2.5" aria-label="TransitFlow home">
            <span className="flex size-8 items-center justify-center rounded-md bg-[#16324f] text-white">
              <BusFront className="size-[18px]" />
            </span>
            <span className="text-[15px] font-semibold tracking-[-0.02em] text-[#18334f]">TransitFlow</span>
          </Link>
          <nav aria-label="Main navigation" className="hidden h-full items-center gap-7 sm:flex">
            <Link href="/" className="text-xs font-medium text-[#65758a] transition hover:text-[#16324f]">
              Find Trips
            </Link>
            <Link
              href="/bookings"
              aria-current="page"
              className="relative flex h-full items-center text-xs font-semibold text-[#16324f] after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:bg-[#0d9488]"
            >
              My Bookings
            </Link>
            <a href="#help" className="text-xs font-medium text-[#65758a] transition hover:text-[#16324f]">Help</a>
          </nav>
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-full bg-[#edf4ff] text-xs font-semibold text-[#315675]">
              {userInitial}
            </span>
            <span className="hidden max-w-[150px] truncate text-xs font-medium text-[#415970] sm:block">{userName}</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1160px] px-4 pb-10 pt-7 sm:px-6 lg:px-7">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-[27px] leading-tight font-bold tracking-[-0.04em] text-[#193650] sm:text-[30px]">
              My Bookings
            </h1>
            <p className="mt-1.5 text-xs text-[#718096]">
              Manage your journeys and keep track of your booking details.
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-md bg-[#16324f] px-4 text-[11px] font-semibold text-white transition hover:bg-[#214665] sm:self-auto"
          >
            <Search className="size-3.5" />
            Find New Trips
          </Link>
        </div>

        {session?.user && role !== "PASSENGER" ? (
          <section className="rounded-xl border border-[#e6ebf0] bg-white px-5 py-10 text-center">
            <AlertCircle className="mx-auto size-7 text-[#a36a19]" />
            <h2 className="mt-3 text-sm font-semibold text-[#193650]">Passenger account required</h2>
            <p className="mt-1 text-xs text-[#7b8999]">
              Online booking history is available to accounts with the PASSENGER role.
            </p>
            <Link href="/sign-in?callbackURL=%2Fbookings" className="mt-4 inline-flex h-9 items-center rounded-md bg-[#16324f] px-4 text-xs font-semibold text-white">
              Switch Account
            </Link>
          </section>
        ) : !session?.user ? (
          <section className="rounded-xl border border-[#e6ebf0] bg-white px-5 py-12 text-center">
            <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-[#edf4ff] text-[#315675]">
              <UserRound className="size-5" />
            </span>
            <h2 className="mt-3 text-sm font-semibold text-[#193650]">Sign in to view your bookings</h2>
            <p className="mt-1 text-xs text-[#7b8999]">Your bookings are private and linked to your passenger account.</p>
            <Link href="/sign-in?callbackURL=%2Fbookings" className="mt-5 inline-flex h-10 items-center rounded-md bg-[#16324f] px-5 text-xs font-semibold text-white">
              Sign In
            </Link>
          </section>
        ) : (
          <>
            <section className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <SummaryCard label="Total Bookings" value={statsLoading ? null : stats.total} icon={<Ticket className="size-4" />} tone="blue" />
              <SummaryCard label="Pending Payment" value={statsLoading ? null : stats.pending} icon={<Clock3 className="size-4" />} tone="amber" />
              <SummaryCard label="Confirmed" value={statsLoading ? null : stats.confirmed} icon={<CheckCircle2 className="size-4" />} tone="teal" />
              <SummaryCard label="Expired" value={statsLoading ? null : stats.expired} icon={<History className="size-4" />} tone="slate" />
            </section>

            {statsError ? (
              <div className="mb-3 flex items-center justify-between rounded-lg border border-[#f0d9d4] bg-white px-3 py-2 text-[10px] text-[#a33c31]">
                <span>Booking summary counts could not be loaded.</span>
                <button type="button" onClick={retry} className="font-semibold underline underline-offset-2">Retry</button>
              </div>
            ) : null}

            <section className="mb-4 flex flex-col gap-3 rounded-xl border border-[#e5eaf0] bg-white p-3 shadow-[0_2px_8px_rgba(22,50,79,0.025)] sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 gap-1 overflow-x-auto pb-1 sm:pb-0" role="tablist" aria-label="Filter bookings by status">
                {FILTERS.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    role="tab"
                    aria-selected={filter === item.value}
                    onClick={() => selectFilter(item.value)}
                    className={[
                      "shrink-0 rounded-md px-3 py-2 text-[10px] font-medium transition",
                      filter === item.value
                        ? "bg-[#16324f] text-white"
                        : "text-[#607286] hover:bg-[#f2f5f8] hover:text-[#16324f]",
                    ].join(" ")}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <div className="flex shrink-0 items-center justify-between gap-2 text-[10px] text-[#718194] sm:justify-end">
                <span>Sort:</span>
                <span className="inline-flex h-8 items-center rounded-md border border-[#dce3ea] bg-[#fbfcfd] px-3 font-medium text-[#40566b]">
                  Newest First <ChevronRight className="ml-2 size-3 rotate-90" />
                </span>
              </div>
            </section>

            {isLoading ? (
              <BookingListSkeleton />
            ) : error ? (
              <div className="rounded-xl border border-[#f0d9d4] bg-white px-5 py-12 text-center">
                <AlertCircle className="mx-auto size-7 text-[#b54736]" />
                <h2 className="mt-3 text-sm font-semibold text-[#193650]">Your bookings could not be loaded</h2>
                <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-[#7b8999]">{error}</p>
                <button
                  type="button"
                  onClick={retry}
                  className="mt-4 inline-flex h-9 items-center gap-2 rounded-md bg-[#16324f] px-4 text-xs font-semibold text-white transition hover:bg-[#214665]"
                >
                  <RotateCcw className="size-3.5" />
                  Retry
                </button>
              </div>
            ) : items.length === 0 ? (
              <EmptyBookings filtered={filter !== "ALL"} />
            ) : (
              <>
                <div className="space-y-3">
                  {items.map((booking) => <BookingCard key={booking.id} booking={booking} />)}
                </div>

                <div className="mt-5 flex flex-col gap-3 border-t border-[#e7edf3] pt-4 text-[10px] text-[#7b8999] sm:flex-row sm:items-center sm:justify-between">
                  <p>{currentRange} · Page {pagination?.page ?? page} of {Math.max(1, pagination?.totalPages ?? 1)}</p>
                  <div className="flex items-center gap-2 self-end sm:self-auto">
                    <button
                      type="button"
                      disabled={!pagination || pagination.page <= 1 || isLoading}
                      onClick={() => changePage(Math.max(1, page - 1))}
                      className="inline-flex h-8 items-center gap-1 rounded-md border border-[#dce3ea] bg-white px-3 text-[10px] font-medium text-[#52677b] transition hover:bg-[#f8fafc] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronLeft className="size-3" />
                      Previous
                    </button>
                    <span className="flex size-8 items-center justify-center rounded-md bg-[#16324f] text-[10px] font-semibold text-white">
                      {pagination?.page ?? 1}
                    </span>
                    <button
                      type="button"
                      disabled={!pagination || pagination.page >= pagination.totalPages || isLoading}
                      onClick={() => changePage(page + 1)}
                      className="inline-flex h-8 items-center gap-1 rounded-md border border-[#dce3ea] bg-white px-3 text-[10px] font-medium text-[#52677b] transition hover:bg-[#f8fafc] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Next
                      <ChevronRight className="size-3" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </>
        )}
      </main>

      <footer id="help" className="border-t border-[#e8edf2] bg-white">
        <div className="mx-auto flex max-w-[1160px] flex-col gap-3 px-4 py-4 text-[10px] text-[#8592a1] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-7">
          <Link href="/" className="flex items-center gap-2 text-[#28435c]">
            <span className="flex size-7 items-center justify-center rounded-md bg-[#16324f] text-white">
              <BusFront className="size-4" />
            </span>
            <span className="font-semibold">TransitFlow</span>
          </Link>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <Link href="/#about" className="transition hover:text-[#16324f]">About</Link>
            <Link href="/#help" className="transition hover:text-[#16324f]">Contact</Link>
            <Link href="/#terms" className="transition hover:text-[#16324f]">Terms &amp; Conditions</Link>
            <Link href="/#privacy" className="transition hover:text-[#16324f]">Privacy Policy</Link>
          </div>
          <p>© {new Date().getFullYear()} TransitFlow. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
