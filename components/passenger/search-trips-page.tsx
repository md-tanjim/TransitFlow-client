"use client";

import Link from "next/link";
import GlobalNavbar from "@/components/layout/global-navbar";
import GlobalFooter from "@/components/layout/global-footer";
import {
  Armchair,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  BusFront,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  LoaderCircle,
  MapPin,
  ReceiptText,
  Search,
  TicketCheck,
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

const HERO_IMAGE =
  "https://commons.wikimedia.org/wiki/Special:FilePath/Bangladeshi_Green_line_paribahan_MAN_branded_double_decker_bus_in_Dhaka-Chittagong_highway.jpg?width=1280";

const POPULAR_DESTINATIONS = [
  {
    city: "Chattogram",
    title: "Dhaka → Chattogram",
    alt: "Patenga sea beach in Chattogram",
    image:
      "https://commons.wikimedia.org/wiki/Special:FilePath/Patenga_sea_beach%2CChittagong.jpg?width=1280",
  },
  {
    city: "Cox's Bazar",
    title: "Dhaka → Cox's Bazar",
    alt: "Cox's Bazar sea beach in Bangladesh",
    image:
      "https://commons.wikimedia.org/wiki/Special:FilePath/Cox%27s_Bazar_sea_beach%2C_Bangladesh.jpg?width=1280",
  },
  {
    city: "Sylhet",
    title: "Dhaka → Sylhet",
    alt: "Tea garden in Sylhet",
    image:
      "https://commons.wikimedia.org/wiki/Special:FilePath/Sylhet_tea_garden.jpg?width=1280",
  },
  {
    city: "Rajshahi",
    title: "Dhaka → Rajshahi",
    alt: "The Padma River in Rajshahi",
    image:
      "https://commons.wikimedia.org/wiki/Special:FilePath/Padma_river_in_Rajshahi_Bangladesh.jpeg?width=1280",
  },
] as const;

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
  return hours > 0
    ? hours + "h " + String(remainder).padStart(2, "0") + "m"
    : remainder + "m";
}

function locationLabel(location: LocationOption | undefined): string {
  if (!location) return "your selected route";
  return location.city || location.name;
}

function normalizeCity(value: string): string {
  return value.normalize("NFKC").trim().toLocaleLowerCase("en");
}

function findCityTerminal(locations: LocationOption[], city: string): LocationOption | undefined {
  const matches = locations.filter(
    (location) => normalizeCity(location.city) === normalizeCity(city),
  );

  return (
    matches.find((location) => location.type === "BUS_TERMINAL") ??
    matches.find((location) => location.type === "BUS_STOP") ??
    locations.find((location) => normalizeCity(location.name) === normalizeCity(city))
  );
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
    <article className="rounded-xl border border-border bg-card p-4 shadow-[0_2px_8px_rgba(22,50,79,0.035)] transition hover:border-input hover:shadow-[0_8px_24px_rgba(22,50,79,0.07)] sm:p-5">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(180px,1.15fr)_minmax(120px,0.85fr)_minmax(140px,1fr)_minmax(120px,0.85fr)_minmax(112px,0.72fr)_128px] lg:items-center lg:gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-brand-accent text-foreground">
            <BusFront className="size-5" strokeWidth={1.9} />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold text-foreground">{trip.operatorName}</h3>
            <p className="mt-1 truncate text-xs text-muted-foreground">{trip.routeName}</p>
            <p className="mt-1 text-[11px] text-muted-foreground">Bus {trip.busRegistration}</p>
          </div>
        </div>

        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.07em] text-muted-foreground">Departure</p>
          <p className="mt-1 text-lg font-semibold tabular-nums text-foreground">{formatTime(trip.boarding.departureAt)}</p>
          <p className="truncate text-xs text-muted-foreground">{trip.boarding.locationName}</p>
        </div>

        <div className="flex min-w-0 flex-col items-start gap-1 lg:items-center">
          <span className="text-xs font-medium text-muted-foreground">
            {formatDuration(trip.boarding.departureAt, trip.dropping.arrivalAt)}
          </span>
          <div className="flex w-full max-w-[150px] items-center gap-1.5">
            <span className="size-2 shrink-0 rounded-full border-2 border-brand-teal bg-card" />
            <span className="h-px flex-1 bg-border" />
            <span className="size-2 shrink-0 rounded-full bg-brand-teal" />
          </div>
          <span className="text-[11px] text-muted-foreground">Journey duration</span>
        </div>

        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.07em] text-muted-foreground">Arrival</p>
          <p className="mt-1 text-lg font-semibold tabular-nums text-foreground">{formatTime(trip.dropping.arrivalAt)}</p>
          <p className="truncate text-xs text-muted-foreground">{trip.dropping.locationName}</p>
        </div>

        <div className="border-t border-border pt-3 lg:border-t-0 lg:border-l lg:py-1 lg:pl-4 lg:pt-0">
          <p className="text-xl font-bold tabular-nums text-foreground">{formatFare(trip.baseFarePaisa)}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">per seat</p>
          <p className="mt-1 text-[11px] text-muted-foreground">{trip.seatCapacity}-seat capacity</p>
        </div>

        <div className="flex items-center lg:justify-end">
          <Link
            href={"/trips/" + trip.id + "?" + query}
            className="inline-flex h-10 w-full items-center justify-center gap-1 rounded-md bg-primary px-4 text-xs font-semibold text-white transition hover:bg-primary/90 lg:w-auto"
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
    <div className="animate-pulse rounded-xl border border-border bg-card p-5">
      <div className="grid grid-cols-1 gap-5 md:grid-cols-4">
        <div className="h-12 rounded-md bg-muted" />
        <div className="h-12 rounded-md bg-muted" />
        <div className="h-12 rounded-md bg-muted" />
        <div className="h-12 rounded-md bg-muted" />
      </div>
    </div>
  );
}

function HomeSearchResults({
  hasSearched,
  routeSummary,
  searchError,
  isSearching,
  trips,
  sortedTrips,
  pagination,
  sortOption,
  setSortOption,
  clearSearch,
  runSearch,
  originLocationId,
  destinationLocationId,
}: {
  hasSearched: boolean;
  routeSummary: string;
  searchError: string | null;
  isSearching: boolean;
  trips: PassengerTrip[];
  sortedTrips: PassengerTrip[];
  pagination: Pagination | null;
  sortOption: SortOption;
  setSortOption: (value: SortOption) => void;
  clearSearch: () => void;
  runSearch: (page: number) => Promise<void>;
  originLocationId: string;
  destinationLocationId: string;
}) {
  if (!hasSearched) return null;

  return (
    <section
      id="available-trips"
      className="scroll-mt-24 border-b border-border bg-background py-8"
    >
      <div className="mx-auto max-w-[1160px] px-5 sm:px-7">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-[19px] font-semibold tracking-[-0.025em] text-foreground">
              Available Trips
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">{routeSummary}</p>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-auto">
            <button
              type="button"
              onClick={clearSearch}
              className="text-xs font-medium text-muted-foreground transition hover:text-foreground"
            >
              Clear Search
            </button>
            {!isSearching && trips.length > 0 ? (
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                Sort by:
                <span className="relative">
                  <select
                    value={sortOption}
                    onChange={(event) => setSortOption(event.target.value as SortOption)}
                    className="h-9 appearance-none rounded-md border border-input bg-card py-1.5 pr-8 pl-3 text-xs font-medium text-foreground outline-none focus:border-brand-teal"
                  >
                    <option value="departure">Earliest Departure</option>
                    <option value="fare">Lowest Fare</option>
                  </select>
                  <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                </span>
              </label>
            ) : null}
          </div>
        </div>

        <div className="space-y-3">
          {isSearching ? (
            <>
              <TripCardSkeleton />
              <TripCardSkeleton />
              <TripCardSkeleton />
            </>
          ) : searchError ? (
            <div className="rounded-xl border border-status-danger bg-card px-5 py-10 text-center">
              <p className="text-sm font-semibold text-status-danger">We couldn&apos;t load available trips.</p>
              <p className="mt-1 text-xs text-muted-foreground">{searchError}</p>
              <Button
                type="button"
                onClick={() => void runSearch(1)}
                className="mt-4 h-9 rounded-md bg-primary px-4 text-xs text-white hover:bg-primary/90"
              >
                Try Again
              </Button>
            </div>
          ) : trips.length > 0 ? (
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
                <div className="flex items-center justify-between border-t border-border pt-4">
                  <p className="text-xs text-muted-foreground">
                    Page {pagination.page} of {pagination.totalPages} · {pagination.total} trips
                  </p>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={pagination.page <= 1}
                      onClick={() => void runSearch(pagination.page - 1)}
                      className="h-9 rounded-md border-input bg-card px-3 text-xs text-foreground"
                    >
                      Previous
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={pagination.page >= pagination.totalPages}
                      onClick={() => void runSearch(pagination.page + 1)}
                      className="h-9 rounded-md border-input bg-card px-3 text-xs text-foreground"
                    >
                      Next
                    </Button>
                  </div>
                </div>
              ) : null}
            </>
          ) : (
            <div className="rounded-xl border border-dashed border-border bg-card px-5 py-12 text-center">
              <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-brand-accent text-brand-accent-foreground">
                <BusFront className="size-5" />
              </span>
              <h3 className="mt-3 text-sm font-semibold text-foreground">No trips found for this route</h3>
              <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-muted-foreground">
                Try another date or choose a different boarding or dropping location.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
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
  const dhakaLocation = useMemo(() => findCityTerminal(locations, "Dhaka"), [locations]);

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

    window.setTimeout(() => {
      document.getElementById("available-trips")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 80);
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

  function choosePopularDestination(city: string) {
    const origin = dhakaLocation;
    const destination = findCityTerminal(locations, city);

    if (!origin || !destination) {
      setFormError(
        "An active terminal for this suggested route is not currently in the location catalogue. Please choose locations manually.",
      );
      document.getElementById("trip-search-panel")?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
      return;
    }

    setOriginLocationId(origin.id);
    setDestinationLocationId(destination.id);
    setFormError(null);
    resetResultsForNewRoute();
    document.getElementById("trip-search-panel")?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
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

  const features = [
    {
      icon: Search,
      title: "Easy Trip Search",
      description:
        "Find available journeys by selecting your departure, destination and travel date.",
      tone: "bg-brand-accent text-foreground",
    },
    {
      icon: Armchair,
      title: "Choose Your Seats",
      description:
        "View the bus seat layout and select available seats before submitting a booking.",
      tone: "bg-brand-teal-soft text-brand-teal-strong",
    },
    {
      icon: ReceiptText,
      title: "Transparent Fare Details",
      description:
        "See the fare and seat-category adjustments before submitting your booking.",
      tone: "bg-status-warning-soft text-status-warning",
    },
    {
      icon: TicketCheck,
      title: "Manage Your Bookings",
      description:
        "Access your booking history and view traveller, seat and journey information.",
      tone: "bg-brand-accent text-foreground",
    },
  ];

  const faqItems = [
    {
      question: "How do I search for available bus trips?",
      answer:
        "Use the trip search panel to choose your departure location, destination and journey date, then select Search Buses to view matching trips.",
    },
    {
      question: "Can I select my seats?",
      answer:
        "Yes. After choosing a trip from the search results, select View Seats to inspect the coach layout, compare seat categories and choose available seats.",
    },
    {
      question: "Where can I view my bookings?",
      answer:
        "Sign in and open My Bookings from the top navigation bar to view your booking records, selected seats and traveller details.",
    },
    {
      question: "How can I check my booking status?",
      answer:
        "Each record in My Bookings displays its current status, such as Pending Payment, Confirmed, Expired or Cancelled, along with any supplied hold-expiry timestamp.",
    },
  ];

  return (
    <div id="top" className="flex min-h-screen flex-col bg-background text-foreground">
      <GlobalNavbar />

      <main className="flex-1">
        <section className="border-b border-border bg-card">
          <div className="mx-auto flex max-w-[1160px] flex-col gap-7 px-5 pb-8 pt-8 sm:px-7 sm:pb-10 sm:pt-10 lg:gap-8 lg:pt-12">
            <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-[1.05fr_1fr] lg:gap-12">
              <div className="flex flex-col items-start gap-4">
                <span className="inline-flex items-center gap-2 rounded-full border border-border bg-brand-teal-soft px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-brand-teal-strong">
                  <span className="size-1.5 rounded-full bg-brand-teal" />
                  Intercity travel across Bangladesh
                </span>
                <h1 className="max-w-xl text-[34px] leading-[1.12] font-bold tracking-[-0.045em] text-foreground sm:text-[40px] sm:leading-[1.12]">
                  Your Journey Starts Here.
                </h1>
                <p className="max-w-lg text-[15px] leading-7 text-muted-foreground">
                  Discover bus routes across Bangladesh, compare available trips, and book your seats with ease.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <a
                    href="#trip-search-panel"
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-primary px-5 text-xs font-semibold text-white transition hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-teal"
                  >
                    Find Your Bus <ArrowRight className="size-4" />
                  </a>
                  <a
                    href="#destinations"
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-border bg-card px-5 text-xs font-semibold text-foreground transition hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-teal"
                  >
                    Explore Destinations
                  </a>
                </div>
              </div>

              <div
                role="img"
                aria-label="Green Line double-decker coach travelling on the Dhaka–Chattogram highway; illustrative photo, not an operator endorsement"
                className="relative min-h-[230px] overflow-hidden rounded-xl border border-border bg-muted shadow-[0_8px_28px_rgba(22,50,79,0.09)] sm:min-h-[300px] lg:min-h-[330px]"
                style={{
                  backgroundImage:
                    "linear-gradient(90deg, rgba(22,50,79,0.05), rgba(22,50,79,0.02)), url('" +
                    HERO_IMAGE +
                    "')",
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }}
              >
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-primary/55 to-transparent px-5 pb-4 pt-12">
                  <p className="text-xs font-medium text-white/95">
                    Discover more of Bangladesh, one journey at a time.
                  </p>
                </div>
              </div>
            </div>

            <div
              id="trip-search-panel"
              className="scroll-mt-24 rounded-xl border border-border bg-card p-4 shadow-[0_6px_24px_rgba(22,50,79,0.075)] sm:p-5"
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-foreground">Find Your Bus</h2>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    Choose your boarding point, destination and journey date.
                  </p>
                </div>
                <span className="hidden items-center gap-1.5 text-[10px] font-medium text-brand-teal-strong sm:inline-flex">
                  <CheckCircle2 className="size-3.5" />
                  Search available trips
                </span>
              </div>

              <form onSubmit={handleSearch} noValidate>
                <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-[minmax(0,1fr)_40px_minmax(0,1fr)_minmax(0,1fr)_auto] md:gap-3">
                  <div className="min-w-0">
                    <label
                      htmlFor="origin-location"
                      className="mb-2 block text-[11px] font-semibold text-foreground"
                    >
                      From
                    </label>
                    <div className="relative">
                      <MapPin className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                      <select
                        id="origin-location"
                        value={originLocationId}
                        onChange={(event) => {
                          setOriginLocationId(event.target.value);
                          setFormError(null);
                          resetResultsForNewRoute();
                        }}
                        disabled={locationsLoading || locations.length === 0}
                        className="h-12 w-full appearance-none rounded-md border border-input bg-card py-2 pr-9 pl-9 text-sm text-foreground outline-none transition focus:border-brand-teal focus:ring-3 focus:ring-brand-teal/10 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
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
                      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    </div>
                  </div>

                  <div className="flex justify-center md:pb-0.5">
                    <button
                      type="button"
                      onClick={swapLocations}
                      disabled={!originLocationId && !destinationLocationId}
                      aria-label="Swap departure and destination"
                      className="flex size-9 items-center justify-center rounded-full border border-border bg-card text-brand-accent-foreground transition hover:border-brand-teal hover:bg-brand-teal-soft hover:text-brand-teal-strong disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ArrowLeftRight className="size-4" />
                    </button>
                  </div>

                  <div className="min-w-0">
                    <label
                      htmlFor="destination-location"
                      className="mb-2 block text-[11px] font-semibold text-foreground"
                    >
                      To
                    </label>
                    <div className="relative">
                      <MapPin className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                      <select
                        id="destination-location"
                        value={destinationLocationId}
                        onChange={(event) => {
                          setDestinationLocationId(event.target.value);
                          setFormError(null);
                          resetResultsForNewRoute();
                        }}
                        disabled={locationsLoading || locations.length === 0}
                        className="h-12 w-full appearance-none rounded-md border border-input bg-card py-2 pr-9 pl-9 text-sm text-foreground outline-none transition focus:border-brand-teal focus:ring-3 focus:ring-brand-teal/10 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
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
                      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    </div>
                  </div>

                  <div className="min-w-0">
                    <label
                      htmlFor="journey-date"
                      className="mb-2 block text-[11px] font-semibold text-foreground"
                    >
                      Journey Date
                    </label>
                    <div className="relative">
                      <CalendarDays className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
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
                        className="h-12 w-full rounded-md border border-input bg-card py-2 pr-3 pl-9 text-sm text-foreground outline-none transition focus:border-brand-teal focus:ring-3 focus:ring-brand-teal/10"
                      />
                    </div>
                  </div>

                  <Button
                    type="submit"
                    disabled={locationsLoading || locations.length === 0 || isSearching}
                    className="h-12 rounded-md bg-primary px-5 text-xs font-semibold text-white shadow-none transition hover:bg-primary/90 disabled:opacity-60 md:min-w-[136px]"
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
                  <div className="mt-3 flex flex-col gap-2 rounded-md bg-status-warning-soft px-3 py-2.5 text-xs text-status-warning sm:flex-row sm:items-center sm:justify-between">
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
                {formError ? (
                  <p role="alert" className="mt-3 text-xs font-medium text-status-danger">
                    {formError}
                  </p>
                ) : null}
                {locations.length > 0 && !locationsLoading ? (
                  <p className="mt-3 text-[10px] text-muted-foreground">
                    Select the exact boarding and dropping points for your journey.
                  </p>
                ) : null}
              </form>
            </div>
          </div>
        </section>

        <HomeSearchResults
          hasSearched={hasSearched}
          routeSummary={routeSummary}
          searchError={searchError}
          isSearching={isSearching}
          trips={trips}
          sortedTrips={sortedTrips}
          pagination={pagination}
          sortOption={sortOption}
          setSortOption={setSortOption}
          clearSearch={clearSearch}
          runSearch={runSearch}
          originLocationId={originLocationId}
          destinationLocationId={destinationLocationId}
        />

        <section id="destinations" className="scroll-mt-20 bg-background py-10 sm:py-12">
          <div className="mx-auto flex max-w-[1160px] flex-col gap-6 px-5 sm:px-7">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-xl font-semibold tracking-[-0.03em] text-foreground sm:text-[22px]">
                  Where Would You Like to Go?
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Explore destinations and discover your next journey.
                </p>
              </div>
              <a
                href="#trip-search-panel"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground transition hover:text-brand-teal-strong"
              >
                Search all routes <ArrowUpRight className="size-3.5" />
              </a>
            </div>

            <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {POPULAR_DESTINATIONS.map((destination) => {
                const available =
                  Boolean(dhakaLocation) &&
                  Boolean(findCityTerminal(locations, destination.city));

                return (
                  <article
                    key={destination.city}
                    className="group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card shadow-[0_2px_8px_rgba(22,50,79,0.035)] transition hover:-translate-y-0.5 hover:border-brand-teal hover:shadow-[0_9px_24px_rgba(22,50,79,0.08)]"
                  >
                    <div
                      role="img"
                      aria-label={destination.alt}
                      className="h-44 w-full bg-muted bg-cover bg-center transition duration-300 group-hover:scale-[1.01]"
                      style={{
                        backgroundImage: "url('" + destination.image + "')",
                      }}
                    />
                    <div className="flex flex-1 flex-col justify-between gap-4 p-4">
                      <h3 className="text-[14px] font-semibold text-foreground">
                        {destination.title}
                      </h3>
                      <button
                        type="button"
                        onClick={() => choosePopularDestination(destination.city)}
                        className="inline-flex items-center gap-1.5 self-start text-xs font-semibold text-foreground transition hover:text-brand-teal-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-teal"
                      >
                        {available ? "Explore Trips" : locationsLoading ? "Loading locations..." : "Choose route"}
                        <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
            <p className="text-[9px] leading-4 text-muted-foreground">
              Photography credits: <a className="underline underline-offset-2 hover:text-foreground" href="https://commons.wikimedia.org/wiki/File:Bangladeshi_Green_line_paribahan_MAN_branded_double_decker_bus_in_Dhaka-Chittagong_highway.jpg" target="_blank" rel="noreferrer">Shahidul Hasan Roman</a>, <a className="underline underline-offset-2 hover:text-foreground" href="https://commons.wikimedia.org/wiki/File:Patenga_sea_beach,Chittagong.jpg" target="_blank" rel="noreferrer">Atanu.gupta 14</a>, <a className="underline underline-offset-2 hover:text-foreground" href="https://commons.wikimedia.org/wiki/File:Cox%27s_Bazar_sea_beach,_Bangladesh.jpg" target="_blank" rel="noreferrer">Tanvir Rahat</a>, <a className="underline underline-offset-2 hover:text-foreground" href="https://commons.wikimedia.org/wiki/File:Sylhet_tea_garden.jpg" target="_blank" rel="noreferrer">Kazi Asadullah Al Emran</a>, and <a className="underline underline-offset-2 hover:text-foreground" href="https://commons.wikimedia.org/wiki/File:Padma_river_in_Rajshahi_Bangladesh.jpeg" target="_blank" rel="noreferrer">Roshu Bangal</a>. Cropped for layout; <a className="underline underline-offset-2 hover:text-foreground" href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>.
            </p>
          </div>
        </section>

        <section id="about" className="border-y border-border bg-card py-10 sm:py-12">
          <div className="mx-auto flex max-w-[1160px] flex-col gap-6 px-5 sm:px-7">
            <div>
              <h2 className="text-xl font-semibold tracking-[-0.03em] text-foreground sm:text-[22px]">
                Travel Smarter with TransitFlow
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Useful tools for planning and managing your bus journey.
              </p>
            </div>

            <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {features.map((feature) => {
                const Icon = feature.icon;
                return (
                  <article
                    key={feature.title}
                    className="flex h-full flex-col gap-3 rounded-xl border border-border bg-card p-5 shadow-[0_2px_8px_rgba(22,50,79,0.025)]"
                  >
                    <span className={"flex size-10 items-center justify-center rounded-lg " + feature.tone}>
                      <Icon className="size-5" />
                    </span>
                    <h3 className="text-sm font-semibold text-foreground">{feature.title}</h3>
                    <p className="text-xs leading-5 text-muted-foreground">{feature.description}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section id="how-it-works" className="scroll-mt-20 bg-background py-10 sm:py-12">
          <div className="mx-auto flex max-w-[1160px] flex-col gap-7 px-5 sm:px-7">
            <div>
              <h2 className="text-xl font-semibold tracking-[-0.03em] text-foreground sm:text-[22px]">
                Book Your Journey in Three Simple Steps
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-7 md:grid-cols-3 md:gap-8">
              <article className="flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-white">
                    1
                  </span>
                  <span className="hidden h-px flex-1 bg-border md:block" />
                </div>
                <h3 className="text-sm font-semibold text-foreground">Search Your Trip</h3>
                <p className="max-w-sm text-xs leading-5 text-muted-foreground">
                  Choose where you want to travel and select your journey date.
                </p>
              </article>

              <article className="flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-white">
                    2
                  </span>
                  <span className="hidden h-px flex-1 bg-border md:block" />
                </div>
                <h3 className="text-sm font-semibold text-foreground">Choose Your Seats</h3>
                <p className="max-w-sm text-xs leading-5 text-muted-foreground">
                  Compare available buses and select your preferred seats.
                </p>
              </article>

              <article className="flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-brand-teal bg-brand-teal-soft text-xs font-semibold text-brand-teal-strong">
                    3
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-foreground">Enter Passenger Details</h3>
                <p className="max-w-sm text-xs leading-5 text-muted-foreground">
                  Provide traveller information and submit your booking.
                </p>
              </article>
            </div>
          </div>
        </section>

        <section className="bg-background pb-10 sm:pb-12">
          <div className="mx-auto max-w-[1160px] px-5 sm:px-7">
            <div className="flex flex-col items-start justify-between gap-5 rounded-xl bg-primary px-6 py-7 text-white sm:flex-row sm:items-center sm:px-8 sm:py-8">
              <div className="max-w-xl">
                <h2 className="text-xl font-semibold tracking-[-0.025em] text-white sm:text-[22px]">
                  Ready for Your Next Journey?
                </h2>
                <p className="mt-2 text-sm leading-6 text-white/80">
                  Find available bus trips and choose the journey that suits you.
                </p>
              </div>
              <a
                href="#trip-search-panel"
                className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-md bg-card px-5 text-xs font-semibold text-foreground transition hover:bg-brand-accent"
              >
                Search Buses <ArrowRight className="size-4" />
              </a>
            </div>
          </div>
        </section>

        <section id="help" className="scroll-mt-20 bg-card py-10 sm:py-12">
          <div className="mx-auto flex max-w-[900px] flex-col gap-6 px-5 sm:px-7">
            <div>
              <h2 className="text-xl font-semibold tracking-[-0.03em] text-foreground sm:text-[22px]">
                Frequently Asked Questions
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Quick answers about searching trips, selecting seats, and tracking your bookings.
              </p>
            </div>

            <div className="space-y-3">
              {faqItems.map((item, index) => (
                <details
                  key={item.question}
                  className="group rounded-lg border border-border bg-card p-4 open:border-brand-teal open:bg-muted sm:p-5"
                  open={index === 0}
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-sm font-semibold text-foreground [&::-webkit-details-marker]:hidden">
                    {item.question}
                    <ChevronDown className="size-4 shrink-0 text-muted-foreground transition group-open:rotate-180" />
                  </summary>
                  <p className="mt-3 border-t border-border pt-3 text-xs leading-6 text-muted-foreground">
                    {item.answer}
                  </p>
                </details>
              ))}
            </div>

            <div className="flex items-center gap-2 rounded-lg bg-background px-4 py-3 text-[11px] text-muted-foreground">
              <CircleHelp className="size-4 shrink-0 text-brand-teal-strong" />
              Need to review a booking? Open{" "}
              <Link href="/bookings" className="font-semibold text-foreground underline underline-offset-2">
                My Bookings
              </Link>
              .
            </div>
          </div>
        </section>
      </main>
      <GlobalFooter />
    </div>
  );
}
