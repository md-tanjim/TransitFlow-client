"use client";

import Link from "next/link";
import {
  ArrowLeftRight,
  ArrowRight,
  BusFront,
  CalendarDays,
  ChevronDown,
  LoaderCircle,
  MapPin,
  Search,
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import {
  getActiveLocations,
  searchPassengerTrips,
  type LocationOption,
  type PassengerTrip,
  type Pagination,
} from "@/lib/passenger-api";

type SortOption = "departure" | "fare";

function getDhakaDate(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return values.year + "-" + values.month + "-" + values.day;
}

function formatJourneyDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  }).format(new Date(Date.UTC(year, month - 1, day, 6)));
}

function formatTime(value: string): string {
  return new Intl.DateTimeFormat("en-BD", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Dhaka",
  }).format(new Date(value));
}

function formatFare(amountPaisa: number): string {
  const amountTaka = amountPaisa / 100;
  return "৳" + new Intl.NumberFormat("en-BD", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(amountTaka);
}

function formatDuration(departureAt: string, arrivalAt: string): string {
  const minutes = Math.max(
    0,
    Math.round((new Date(arrivalAt).getTime() - new Date(departureAt).getTime()) / 60_000),
  );
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return hours > 0 ? hours + "h " + String(remainder).padStart(2, "0") + "m" : remainder + "m";
}

function locationLabel(location: LocationOption | undefined): string {
  if (!location) return "your selected route";
  return location.city || location.name;
}

function TripCard({
  trip,
  originLocationId,
  destinationLocationId,
}: {
  trip: PassengerTrip;
  originLocationId: string;
  destinationLocationId: string;
}) {
  const query = new URLSearchParams({
    originLocationId,
    destinationLocationId,
    serviceDate: trip.serviceDate,
  }).toString();

  return (
    <article className="rounded-xl border border-[#e5eaf0] bg-white p-4 shadow-[0_2px_8px_rgba(22,50,79,0.035)] transition hover:border-[#cbd7e3] hover:shadow-[0_8px_24px_rgba(22,50,79,0.07)] sm:p-5">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(180px,1.15fr)_minmax(120px,0.85fr)_minmax(140px,1fr)_minmax(120px,0.85fr)_minmax(112px,0.72fr)_128px] lg:items-center lg:gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-[#edf4ff] text-[#16324f]">
            <BusFront className="size-5" strokeWidth={1.9} />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold text-[#172b4d]">{trip.operatorName}</h3>
            <p className="mt-1 truncate text-xs text-[#64748b]">{trip.routeName}</p>
            <p className="mt-1 text-[11px] text-[#8b98a9]">Bus {trip.busRegistration}</p>
          </div>
        </div>

        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.07em] text-[#8995a5]">Departure</p>
          <p className="mt-1 text-lg font-semibold tabular-nums text-[#172b4d]">{formatTime(trip.boarding.departureAt)}</p>
          <p className="truncate text-xs text-[#64748b]">{trip.boarding.locationName}</p>
        </div>

        <div className="flex min-w-0 flex-col items-start gap-1 lg:items-center">
          <span className="text-xs font-medium text-[#64748b]">
            {formatDuration(trip.boarding.departureAt, trip.dropping.arrivalAt)}
          </span>
          <div className="flex w-full max-w-[150px] items-center gap-1.5">
            <span className="size-2 shrink-0 rounded-full border-2 border-[#0d9488] bg-white" />
            <span className="h-px flex-1 bg-[#b8c8d4]" />
            <span className="size-2 shrink-0 rounded-full bg-[#0d9488]" />
          </div>
          <span className="text-[11px] text-[#8995a5]">Journey duration</span>
        </div>

        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.07em] text-[#8995a5]">Arrival</p>
          <p className="mt-1 text-lg font-semibold tabular-nums text-[#172b4d]">{formatTime(trip.dropping.arrivalAt)}</p>
          <p className="truncate text-xs text-[#64748b]">{trip.dropping.locationName}</p>
        </div>

        <div className="border-t border-[#edf0f4] pt-3 lg:border-t-0 lg:border-l lg:py-1 lg:pl-4 lg:pt-0">
          <p className="text-xl font-bold tabular-nums text-[#16324f]">{formatFare(trip.baseFarePaisa)}</p>
          <p className="mt-0.5 text-xs text-[#8995a5]">per seat</p>
          <p className="mt-1 text-[11px] text-[#8995a5]">{trip.seatCapacity}-seat capacity</p>
        </div>

        <div className="flex items-center lg:justify-end">
          <Link
            href={"/trips/" + trip.id + "?" + query}
            className="inline-flex h-10 w-full items-center justify-center gap-1 rounded-md bg-[#16324f] px-4 text-xs font-semibold text-white transition hover:bg-[#214665] lg:w-auto"
          >
            View Seats <ArrowRight className="size-4" />
          </Link>
        </div>
      </div>
    </article>
  );
}

function TripCardSkeleton() {
  return (
    <div className="animate-pulse rounded-xl border border-[#e5eaf0] bg-white p-5">
      <div className="grid grid-cols-1 gap-5 md:grid-cols-4">
        <div className="h-12 rounded-md bg-[#edf1f5]" />
        <div className="h-12 rounded-md bg-[#edf1f5]" />
        <div className="h-12 rounded-md bg-[#edf1f5]" />
        <div className="h-12 rounded-md bg-[#edf1f5]" />
      </div>
    </div>
  );
}

export default function SearchTripsPage() {
  const [locations, setLocations] = useState<LocationOption[]>([]);
  const [locationsLoading, setLocationsLoading] = useState(true);
  const [locationsError, setLocationsError] = useState<string | null>(null);

  const [originLocationId, setOriginLocationId] = useState("");
  const [destinationLocationId, setDestinationLocationId] = useState("");
  const [serviceDate, setServiceDate] = useState(() => getDhakaDate());
  const [formError, setFormError] = useState<string | null>(null);

  const [trips, setTrips] = useState<PassengerTrip[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [sortOption, setSortOption] = useState<SortOption>("departure");

  useEffect(() => {
    const controller = new AbortController();
    getActiveLocations(controller.signal)
      .then((items) => {
        setLocations(items);
        setLocationsError(null);
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return;
        setLocationsError(
          error instanceof Error
            ? error.message
            : "Could not load departure and destination locations.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLocationsLoading(false);
      });

    return () => controller.abort();
  }, []);

  const sortedTrips = useMemo(() => {
    const next = [...trips];
    if (sortOption === "fare") {
      next.sort((a, b) => a.baseFarePaisa - b.baseFarePaisa);
    } else {
      next.sort(
        (a, b) =>
          new Date(a.boarding.departureAt).getTime() -
          new Date(b.boarding.departureAt).getTime(),
      );
    }
    return next;
  }, [sortOption, trips]);

  const selectedOrigin = locations.find((location) => location.id === originLocationId);
  const selectedDestination = locations.find((location) => location.id === destinationLocationId);

  async function runSearch(page: number) {
    setIsSearching(true);
    setSearchError(null);
    setHasSearched(true);

    try {
      const result = await searchPassengerTrips({
        originLocationId,
        destinationLocationId,
        serviceDate,
        page,
        limit: 20,
      });
      setTrips(result.items);
      setPagination(result.pagination);
    } catch (error) {
      setTrips([]);
      setPagination(null);
      setSearchError(
        error instanceof Error ? error.message : "We could not find trips right now. Please try again.",
      );
    } finally {
      setIsSearching(false);
    }
  }

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    if (!originLocationId || !destinationLocationId) {
      setFormError("Choose both a departure location and a destination.");
      return;
    }
    if (originLocationId === destinationLocationId) {
      setFormError("Departure and destination must be different locations.");
      return;
    }
    if (!serviceDate) {
      setFormError("Choose your journey date.");
      return;
    }
    if (serviceDate < getDhakaDate()) {
      setFormError("Journey date cannot be in the past.");
      return;
    }

    await runSearch(1);
  }

  function clearSearch() {
    setTrips([]);
    setPagination(null);
    setHasSearched(false);
    setSearchError(null);
    setFormError(null);
    setOriginLocationId("");
    setDestinationLocationId("");
    setSortOption("departure");
  }

  function resetResultsForNewRoute() {
    setTrips([]);
    setPagination(null);
    setHasSearched(false);
    setSearchError(null);
  }

  function swapLocations() {
    setOriginLocationId(destinationLocationId);
    setDestinationLocationId(originLocationId);
    setFormError(null);
    resetResultsForNewRoute();
  }

  const routeSummary =
    selectedOrigin && selectedDestination && serviceDate
      ? "Showing " +
        (pagination?.total ?? trips.length) +
        " trips from " +
        locationLabel(selectedOrigin) +
        " to " +
        locationLabel(selectedDestination) +
        " on " +
        formatJourneyDate(serviceDate)
      : "Search available trips across Bangladesh";

  return (
    <div className="flex min-h-screen flex-col bg-[#f7f9fc] text-[#172b4d]">
      <header className="border-b border-[#e8edf2] bg-white">
        <div className="mx-auto flex h-16 max-w-[1116px] items-center justify-between px-5 sm:px-7">
          <Link href="/" className="flex items-center gap-2.5" aria-label="TransitFlow home">
            <span className="flex size-8 items-center justify-center rounded-md bg-[#16324f] text-white">
              <BusFront className="size-[18px]" strokeWidth={2} />
            </span>
            <span className="text-[15px] font-semibold tracking-[-0.02em] text-[#18334f]">
              TransitFlow
            </span>
          </Link>

          <nav aria-label="Main navigation" className="hidden h-full items-center gap-7 sm:flex">
            <Link
              href="/"
              aria-current="page"
              className="relative flex h-full items-center text-xs font-semibold text-[#16324f] after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:bg-[#0d9488]"
            >
              Find Trips
            </Link>
            <Link
              href="/bookings"
              className="text-xs font-medium text-[#65758a] transition hover:text-[#16324f]"
            >
              My Bookings
            </Link>
            <a
              href="#help"
              className="text-xs font-medium text-[#65758a] transition hover:text-[#16324f]"
            >
              Help
            </a>
            <Link
              href="/sign-in"
              className="rounded-md border border-[#dce3ea] px-4 py-2 text-xs font-semibold text-[#16324f] transition hover:border-[#16324f] hover:bg-[#f8fafc]"
            >
              Sign In
            </Link>
          </nav>

          <Link
            href="/sign-in"
            className="rounded-md border border-[#dce3ea] px-3.5 py-2 text-xs font-semibold text-[#16324f] sm:hidden"
          >
            Sign In
          </Link>
        </div>
      </header>

      <main className="flex-1">
        <section className="bg-white">
          <div className="mx-auto max-w-[1116px] px-5 pb-9 pt-7 sm:px-7 sm:pb-10 sm:pt-8">
            <div className="mb-6">
              <h1 className="text-[29px] leading-tight font-bold tracking-[-0.04em] text-[#193650] sm:text-[32px]">
                Where would you like to go?
              </h1>
              <p className="mt-2 text-sm text-[#718096]">
                Find your route, compare available trips, and book your next journey with ease.
              </p>
            </div>

            <form
              onSubmit={handleSearch}
              className="rounded-xl border border-[#e3e9ef] bg-white p-4 shadow-[0_5px_18px_rgba(22,50,79,0.055)] sm:p-5"
            >
              <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-[minmax(0,1fr)_40px_minmax(0,1fr)_minmax(0,1fr)_auto] md:gap-3">
                <div className="min-w-0">
                  <label htmlFor="origin-location" className="mb-2 block text-[11px] font-semibold text-[#273c52]">
                    From
                  </label>
                  <div className="relative">
                    <MapPin className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#718096]" />
                    <select
                      id="origin-location"
                      value={originLocationId}
                      onChange={(event) => {
                        setOriginLocationId(event.target.value);
                        setFormError(null);
                        resetResultsForNewRoute();
                      }}
                      disabled={locationsLoading || locations.length === 0}
                      className="h-11 w-full appearance-none rounded-md border border-[#dce3ea] bg-white py-2 pr-9 pl-9 text-sm text-[#33475b] outline-none transition focus:border-[#0d9488] focus:ring-3 focus:ring-[#0d9488]/10 disabled:cursor-not-allowed disabled:bg-[#f8fafc] disabled:text-[#9aa6b2]"
                    >
                      <option value="">
                        {locationsLoading ? "Loading locations..." : "Select departure location"}
                      </option>
                      {locations.map((location) => (
                        <option key={location.id} value={location.id}>
                          {location.name} · {location.city}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-[#8290a0]" />
                  </div>
                </div>

                <div className="flex justify-center md:pb-0.5">
                  <button
                    type="button"
                    onClick={swapLocations}
                    disabled={!originLocationId && !destinationLocationId}
                    aria-label="Swap departure and destination"
                    className="flex size-9 items-center justify-center rounded-full border border-[#e2e8ef] bg-white text-[#36516b] transition hover:border-[#0d9488] hover:bg-[#f0fdfa] hover:text-[#0d9488] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ArrowLeftRight className="size-4" />
                  </button>
                </div>

                <div className="min-w-0">
                  <label htmlFor="destination-location" className="mb-2 block text-[11px] font-semibold text-[#273c52]">
                    To
                  </label>
                  <div className="relative">
                    <MapPin className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#718096]" />
                    <select
                      id="destination-location"
                      value={destinationLocationId}
                      onChange={(event) => {
                        setDestinationLocationId(event.target.value);
                        setFormError(null);
                        resetResultsForNewRoute();
                      }}
                      disabled={locationsLoading || locations.length === 0}
                      className="h-11 w-full appearance-none rounded-md border border-[#dce3ea] bg-white py-2 pr-9 pl-9 text-sm text-[#33475b] outline-none transition focus:border-[#0d9488] focus:ring-3 focus:ring-[#0d9488]/10 disabled:cursor-not-allowed disabled:bg-[#f8fafc] disabled:text-[#9aa6b2]"
                    >
                      <option value="">
                        {locationsLoading ? "Loading locations..." : "Select destination"}
                      </option>
                      {locations.map((location) => (
                        <option key={location.id} value={location.id}>
                          {location.name} · {location.city}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-[#8290a0]" />
                  </div>
                </div>

                <div className="min-w-0">
                  <label htmlFor="journey-date" className="mb-2 block text-[11px] font-semibold text-[#273c52]">
                    Journey Date
                  </label>
                  <div className="relative">
                    <CalendarDays className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#718096]" />
                    <input
                      id="journey-date"
                      type="date"
                      value={serviceDate}
                      min={getDhakaDate()}
                      onChange={(event) => {
                        setServiceDate(event.target.value);
                        setFormError(null);
                        resetResultsForNewRoute();
                      }}
                      className="h-11 w-full rounded-md border border-[#dce3ea] bg-white py-2 pr-3 pl-9 text-sm text-[#33475b] outline-none transition focus:border-[#0d9488] focus:ring-3 focus:ring-[#0d9488]/10"
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={locationsLoading || locations.length === 0 || isSearching}
                  className="h-11 rounded-md bg-[#16324f] px-5 text-xs font-semibold text-white shadow-none transition hover:bg-[#214665] disabled:opacity-60 md:min-w-[128px]"
                >
                  {isSearching ? (
                    <LoaderCircle className="size-4 animate-spin" />
                  ) : (
                    <Search className="size-4 md:hidden" />
                  )}
                  Search Buses
                </Button>
              </div>

              {locationsError ? (
                <div className="mt-3 flex flex-col gap-2 rounded-md bg-[#fff7ed] px-3 py-2.5 text-xs text-[#9a3412] sm:flex-row sm:items-center sm:justify-between">
                  <span>{locationsError} Check that the TransitFlow API is running.</span>
                  <button
                    type="button"
                    onClick={() => window.location.reload()}
                    className="font-semibold underline underline-offset-2"
                  >
                    Retry
                  </button>
                </div>
              ) : null}
              {formError ? <p role="alert" className="mt-3 text-xs font-medium text-[#b42318]">{formError}</p> : null}
              {locations.length > 0 && !locationsLoading ? (
                <p className="mt-3 text-[11px] text-[#8a97a7]">
                  Choose the exact boarding and dropping locations for your journey.
                </p>
              ) : null}
            </form>
          </div>
        </section>

        <section className="min-h-[390px] bg-[#f7f9fc]">
          <div className="mx-auto max-w-[1116px] px-5 py-7 sm:px-7 sm:py-8">
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-[19px] font-semibold tracking-[-0.025em] text-[#193650]">
                  Available Trips
                </h2>
                <p className="mt-1 text-xs text-[#7b8999]">
                  {hasSearched ? routeSummary : "Compare departure times and fares for your journey."}
                </p>
              </div>

              {hasSearched && !isSearching && trips.length > 0 ? (
                <div className="flex items-center gap-3 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={clearSearch}
                    className="text-xs font-medium text-[#64748b] transition hover:text-[#16324f]"
                  >
                    Clear Search
                  </button>
                  <label className="flex items-center gap-2 text-xs text-[#64748b]">
                    Sort by:
                    <span className="relative">
                      <select
                        value={sortOption}
                        onChange={(event) => setSortOption(event.target.value as SortOption)}
                        className="h-9 appearance-none rounded-md border border-[#dce3ea] bg-white py-1.5 pr-8 pl-3 text-xs font-medium text-[#33475b] outline-none focus:border-[#0d9488]"
                      >
                        <option value="departure">Earliest Departure</option>
                        <option value="fare">Lowest Fare</option>
                      </select>
                      <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-[#8290a0]" />
                    </span>
                  </label>
                </div>
              ) : hasSearched ? (
                <button
                  type="button"
                  onClick={clearSearch}
                  className="self-start text-xs font-medium text-[#64748b] transition hover:text-[#16324f]"
                >
                  Clear Search
                </button>
              ) : null}
            </div>

            <div className="space-y-3">
              {isSearching ? (
                <>
                  <TripCardSkeleton />
                  <TripCardSkeleton />
                  <TripCardSkeleton />
                </>
              ) : searchError ? (
                <div className="rounded-xl border border-[#f0d6d3] bg-white px-5 py-10 text-center">
                  <p className="text-sm font-semibold text-[#8f3028]">We couldn&apos;t load available trips.</p>
                  <p className="mt-1 text-xs text-[#7b8999]">{searchError}</p>
                  <Button
                    type="button"
                    onClick={() => void runSearch(1)}
                    className="mt-4 h-9 rounded-md bg-[#16324f] px-4 text-xs text-white hover:bg-[#214665]"
                  >
                    Try Again
                  </Button>
                </div>
              ) : hasSearched && trips.length > 0 ? (
                <>
                  {sortedTrips.map((trip) => (
                    <TripCard
                      key={trip.id}
                      trip={trip}
                      originLocationId={originLocationId}
                      destinationLocationId={destinationLocationId}
                    />
                  ))}
                  {pagination && pagination.totalPages > 1 ? (
                    <div className="flex items-center justify-between border-t border-[#e7edf3] pt-4">
                      <p className="text-xs text-[#7b8999]">
                        Page {pagination.page} of {pagination.totalPages} · {pagination.total} trips
                      </p>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          disabled={pagination.page <= 1}
                          onClick={() => void runSearch(pagination.page - 1)}
                          className="h-9 rounded-md border-[#dce3ea] bg-white px-3 text-xs text-[#33475b]"
                        >
                          Previous
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          disabled={pagination.page >= pagination.totalPages}
                          onClick={() => void runSearch(pagination.page + 1)}
                          className="h-9 rounded-md border-[#dce3ea] bg-white px-3 text-xs text-[#33475b]"
                        >
                          Next
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </>
              ) : hasSearched ? (
                <div className="rounded-xl border border-dashed border-[#dbe3eb] bg-white px-5 py-12 text-center">
                  <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-[#edf4ff] text-[#315675]">
                    <BusFront className="size-5" />
                  </span>
                  <h3 className="mt-3 text-sm font-semibold text-[#193650]">No trips found for this route</h3>
                  <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-[#7b8999]">
                    Try another date or choose a different boarding or dropping location.
                  </p>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-[#dbe3eb] bg-white px-5 py-10 text-center">
                  <span className="mx-auto flex size-11 items-center justify-center rounded-full bg-[#edf4ff] text-[#315675]">
                    <Search className="size-5" />
                  </span>
                  <h3 className="mt-3 text-sm font-semibold text-[#193650]">Your next journey starts here</h3>
                  <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-[#7b8999]">
                    Select your departure, destination, and travel date to see available buses.
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer id="help" className="border-t border-[#e8edf2] bg-white">
        <div className="mx-auto flex max-w-[1116px] flex-col gap-4 px-5 py-5 text-xs text-[#8491a0] sm:flex-row sm:items-center sm:justify-between sm:px-7">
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
