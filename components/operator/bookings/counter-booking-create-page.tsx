"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Info,
  LoaderCircle,
  RefreshCw,
  Ticket,
} from "lucide-react";

import { ApiError } from "@/lib/api-client";
import {
  createCounterBooking,
  hasOperatorPermission,
  listOperatorTrips,
  type OperatorTrip,
  type OperatorTripStopSnapshot,
} from "@/lib/operator-api";
import {
  getPassengerTripSeatAvailability,
  type PassengerTripSeatAvailability,
} from "@/lib/passenger-api";
import { useOperatorMembership } from "@/components/operator/workspace/operator-membership-context";

interface JourneyPair {
  key: string;
  originLocationId: string;
  destinationLocationId: string;
  fromSequence: number;
  toSequence: number;
  originName: string;
  originCity: string;
  destinationName: string;
  destinationCity: string;
  departureAt: string;
  arrivalAt: string;
}

interface TravellerForm {
  name: string;
  phone: string;
}

const inputClass =
  "mt-1.5 h-10 w-full rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none transition focus:border-brand-teal focus:ring-2 focus:ring-brand-teal/15 disabled:opacity-60";

function todayInDhaka() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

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

function stopAtSequence(trip: OperatorTrip, sequence: number): OperatorTripStopSnapshot | undefined {
  return trip.stops.find((stop) => stop.sequence === sequence);
}

function buildJourneyPairs(trip: OperatorTrip): JourneyPair[] {
  const now = Date.now();

  return trip.fareSnapshot.fares
    .filter((fare) => fare.enabled)
    .map((fare) => {
      const boarding = stopAtSequence(trip, fare.fromSequence);
      const dropping = stopAtSequence(trip, fare.toSequence);
      if (!boarding || !dropping || !boarding.boardingAllowed || !dropping.droppingAllowed) return null;
      if (boarding.sequence >= dropping.sequence || new Date(boarding.departureAt).getTime() <= now) return null;

      return {
        key: fare.fromLocationId + ":" + fare.toLocationId,
        originLocationId: fare.fromLocationId,
        destinationLocationId: fare.toLocationId,
        fromSequence: fare.fromSequence,
        toSequence: fare.toSequence,
        originName: boarding.locationName,
        originCity: boarding.city,
        destinationName: dropping.locationName,
        destinationCity: dropping.city,
        departureAt: boarding.departureAt,
        arrivalAt: dropping.arrivalAt,
      };
    })
    .filter((pair): pair is JourneyPair => pair !== null);
}

function seatFare(seat: PassengerTripSeatAvailability["seats"][number], inventory: PassengerTripSeatAvailability) {
  return inventory.baseFarePaisa + (inventory.seatCategoryAdjustmentsPaisa[seat.category] ?? 0);
}

export default function CounterBookingCreatePage() {
  const membership = useOperatorMembership();
  const router = useRouter();
  const operatorId = membership?.operatorId;
  const canCreate = membership ? hasOperatorPermission(membership.role, "booking:create") : false;

  const [trips, setTrips] = useState<OperatorTrip[]>([]);
  const [tripId, setTripId] = useState("");
  const [pairKey, setPairKey] = useState("");
  const [inventory, setInventory] = useState<PassengerTripSeatAvailability | null>(null);
  const [selectedSeatIds, setSelectedSeatIds] = useState<string[]>([]);
  const [travellers, setTravellers] = useState<Record<string, TravellerForm>>({});
  const [loadingTrips, setLoadingTrips] = useState(true);
  const [inventoryRetryKey, setInventoryRetryKey] = useState(0);
  const [tripError, setTripError] = useState<string | null>(null);
  const [inventoryError, setInventoryError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!operatorId) return;
    const controller = new AbortController();

    async function loadUpcomingTrips() {
      const first = await listOperatorTrips(
        operatorId!,
        { fromDate: todayInDhaka(), status: "SCHEDULED", page: 1, limit: 100 },
        controller.signal,
      );
      const allTrips = [...first.items];
      for (let page = 2; page <= first.pagination.totalPages; page += 1) {
        const next = await listOperatorTrips(
          operatorId!,
          { fromDate: todayInDhaka(), status: "SCHEDULED", page, limit: 100 },
          controller.signal,
        );
        allTrips.push(...next.items);
      }

      const now = Date.now();
      return allTrips.filter(
        (trip) => trip.status === "SCHEDULED" && new Date(trip.departureAt).getTime() > now,
      );
    }

    loadUpcomingTrips()
      .then((result) => {
        if (controller.signal.aborted) return;
        setTrips(result);
        setTripError(null);
        if (result.length === 1) setTripId(result[0].id);
      })
      .catch((requestError: unknown) => {
        if (!controller.signal.aborted) {
          setTripError(requestError instanceof Error ? requestError.message : "Upcoming trips could not be loaded.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingTrips(false);
      });

    return () => controller.abort();
  }, [operatorId]);

  const selectedTrip = trips.find((trip) => trip.id === tripId) ?? null;
  const journeyPairs = useMemo(
    () => (selectedTrip ? buildJourneyPairs(selectedTrip) : []),
    [selectedTrip],
  );
  const selectedPair = journeyPairs.find((pair) => pair.key === pairKey) ?? null;
  const loadingInventory = Boolean(selectedPair && !inventory && !inventoryError);
  const selectedSeats = (inventory?.seats ?? []).filter((seat) => selectedSeatIds.includes(seat.seatId));
  const subtotalPaisa = selectedSeats.reduce((sum, seat) => sum + (inventory ? seatFare(seat, inventory) : 0), 0);
  const basePath = operatorId ? "/operator/" + encodeURIComponent(operatorId) + "/bookings" : "/operator";

  useEffect(() => {
    if (!selectedTrip || !selectedPair) return;

    const controller = new AbortController();
    getPassengerTripSeatAvailability(
      {
        tripId: selectedTrip.id,
        originLocationId: selectedPair.originLocationId,
        destinationLocationId: selectedPair.destinationLocationId,
      },
      controller.signal,
    )
      .then((result) => {
        if (controller.signal.aborted) return;
        setInventory(result);
        setInventoryError(null);
      })
      .catch((requestError: unknown) => {
        if (controller.signal.aborted || (requestError instanceof Error && requestError.name === "AbortError")) return;
        setInventoryError(requestError instanceof Error ? requestError.message : "Seat availability could not be loaded.");
      });

    return () => controller.abort();
  }, [selectedTrip, selectedPair, inventoryRetryKey]);

  function selectTrip(value: string) {
    setTripId(value);
    setPairKey("");
    setInventory(null);
    setSelectedSeatIds([]);
    setTravellers({});
    setInventoryError(null);
    setSubmitError(null);
  }

  function toggleSeat(seatId: string) {
    setSelectedSeatIds((current) =>
      current.includes(seatId)
        ? current.filter((id) => id !== seatId)
        : current.length >= 120
          ? current
          : [...current, seatId],
    );
    setTravellers((current) => ({
      ...current,
      [seatId]: current[seatId] ?? { name: "", phone: "" },
    }));
    setSubmitError(null);
  }

  function updateTraveller(seatId: string, field: keyof TravellerForm, value: string) {
    setTravellers((current) => {
      const existing = current[seatId];
      return {
        ...current,
        [seatId]: {
          name: existing?.name ?? "",
          phone: existing?.phone ?? "",
          [field]: value,
        },
      };
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);

    if (!operatorId || !selectedTrip || !selectedPair || !inventory) {
      setSubmitError("Select a trip and journey before creating a booking.");
      return;
    }
    if (selectedSeatIds.length === 0) {
      setSubmitError("Select at least one available seat.");
      return;
    }

    const selectedSeatsAreAvailable = selectedSeatIds.every((seatId) =>
      inventory.seats.some((seat) => seat.seatId === seatId && seat.available),
    );
    if (!selectedSeatsAreAvailable) {
      setSubmitError("One or more selected seats are no longer available. Refresh seat availability.");
      return;
    }

    const seatInputs = selectedSeatIds.map((seatId) => {
      const traveller = travellers[seatId] ?? { name: "", phone: "" };
      return {
        seatId,
        travellerName: traveller.name.trim(),
        travellerPhone: traveller.phone.trim(),
      };
    });
    const invalidTraveller = seatInputs.find(
      (traveller) =>
        traveller.travellerName.length < 2 ||
        traveller.travellerName.length > 100 ||
        traveller.travellerPhone.length < 7 ||
        traveller.travellerPhone.length > 24,
    );
    if (invalidTraveller) {
      setSubmitError("Each traveller needs a name (2–100 characters) and phone number (7–24 characters).");
      return;
    }

    setSubmitting(true);
    try {
      const created = await createCounterBooking(operatorId, {
        tripId: selectedTrip.id,
        originLocationId: selectedPair.originLocationId,
        destinationLocationId: selectedPair.destinationLocationId,
        seats: seatInputs,
      });
      router.push(basePath + "/" + created.id);
      router.refresh();
    } catch (requestError) {
      setSubmitError(
        requestError instanceof ApiError &&
          requestError.status === 409 &&
          requestError.code === "SEAT_UNAVAILABLE"
          ? "One or more seats are no longer available. Review the refreshed seat inventory and try again."
          : requestError instanceof Error
            ? requestError.message
            : "The counter booking could not be created.",
      );
      if (
        requestError instanceof ApiError &&
        requestError.status === 409 &&
        requestError.code === "SEAT_UNAVAILABLE"
      ) {
        setInventory(null);
        setSelectedSeatIds([]);
        setTravellers({});
        setInventoryError(null);
        setInventoryRetryKey((value) => value + 1);
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (!membership) {
    return <p className="text-xs text-muted-foreground">Verifying operator access…</p>;
  }

  if (!canCreate) {
    return (
      <section className="rounded-xl border border-border bg-card px-5 py-12 text-center">
        <h1 className="text-sm font-semibold text-foreground">Counter booking is restricted</h1>
        <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-muted-foreground">
          Your membership can view bookings but cannot create counter booking holds.
        </p>
        <Link href={basePath} className="mt-4 inline-flex h-9 items-center rounded-lg border border-border px-4 text-xs font-semibold text-foreground">
          Back to bookings
        </Link>
      </section>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <Link href={basePath} className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-3.5" />Back to bookings
        </Link>
        <p className="mt-4 text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-teal">Walk-in passenger</p>
        <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-foreground">Create counter booking</h1>
        <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
          Select a scheduled departure, reserve seats for the journey and enter each traveller’s details.
        </p>
      </div>

      <section className="flex items-start gap-2 rounded-xl border border-status-warning/30 bg-status-warning-soft/20 p-3.5">
        <Info className="mt-0.5 size-4 shrink-0 text-status-warning" />
        <div>
          <p className="text-xs font-semibold text-foreground">This creates a temporary seat hold</p>
          <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
            A successful counter booking is saved as PENDING_PAYMENT for a limited time. It does not record cash collection or confirm payment.
            The fare is recalculated by the backend from the trip snapshot.
          </p>
        </div>
      </section>

      <form onSubmit={handleSubmit} className="space-y-4">
        <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
          <h2 className="text-sm font-semibold text-foreground">1. Select a departure</h2>
          <p className="mt-1 text-[11px] text-muted-foreground">Only upcoming scheduled trips belonging to this operator are available.</p>
          {loadingTrips ? (
            <div className="mt-4 h-12 animate-pulse rounded-lg bg-muted" />
          ) : (
            <label className="mt-3 block text-xs font-medium text-foreground">
              Scheduled trip
              <select
                required
                value={tripId}
                onChange={(event) => selectTrip(event.target.value)}
                disabled={submitting || trips.length === 0}
                className={inputClass}
              >
                <option value="">Choose a trip</option>
                {trips.map((trip) => (
                  <option key={trip.id} value={trip.id}>
                    {trip.serviceDate} · {new Intl.DateTimeFormat("en-BD", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Dhaka" }).format(new Date(trip.departureAt))} · {trip.routeNameSnapshot} · {trip.busRegistrationSnapshot}
                  </option>
                ))}
              </select>
            </label>
          )}
          {tripError ? <p className="mt-2 text-[11px] text-status-danger">{tripError}</p> : null}
          {!loadingTrips && !tripError && trips.length === 0 ? (
            <p className="mt-3 rounded-lg bg-muted/50 px-3 py-3 text-[11px] text-muted-foreground">
              There are no upcoming scheduled trips available for counter booking.
            </p>
          ) : null}
          {selectedTrip ? (
            <div className="mt-3 grid gap-2 rounded-lg border border-border bg-background p-3 text-[10px] sm:grid-cols-3">
              <div><p className="text-muted-foreground">Route</p><p className="mt-1 font-semibold text-foreground">{selectedTrip.routeNameSnapshot}</p></div>
              <div><p className="text-muted-foreground">Bus</p><p className="mt-1 font-semibold text-foreground">{selectedTrip.busRegistrationSnapshot}</p></div>
              <div><p className="text-muted-foreground">Departure</p><p className="mt-1 font-semibold text-foreground">{formatDateTime(selectedTrip.departureAt)}</p></div>
            </div>
          ) : null}
        </section>

        <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
          <h2 className="text-sm font-semibold text-foreground">2. Choose the journey</h2>
          <p className="mt-1 text-[11px] text-muted-foreground">Only enabled directional fare pairs with a future boarding time are shown.</p>
          <label className="mt-3 block text-xs font-medium text-foreground">
            Boarding → dropping
            <select
              required
              value={pairKey}
              onChange={(event) => {
                setPairKey(event.target.value);
                setInventory(null);
                setSelectedSeatIds([]);
                setTravellers({});
                setInventoryError(null);
                setSubmitError(null);
              }}
              disabled={!selectedTrip || journeyPairs.length === 0 || submitting}
              className={inputClass}
            >
              <option value="">Choose boarding and dropping stops</option>
              {journeyPairs.map((pair) => (
                <option key={pair.key} value={pair.key}>
                  {pair.originName}, {pair.originCity} → {pair.destinationName}, {pair.destinationCity}
                </option>
              ))}
            </select>
          </label>
          {selectedTrip && journeyPairs.length === 0 ? (
            <p className="mt-3 text-[11px] text-status-warning">This trip has no enabled future fare segments available for boarding.</p>
          ) : null}
          {selectedPair ? (
            <div className="mt-3 flex flex-wrap justify-between gap-2 rounded-lg bg-muted/40 p-3 text-[10px]">
              <span className="text-muted-foreground">Boarding: {formatDateTime(selectedPair.departureAt)}</span>
              <span className="text-muted-foreground">Dropping: {formatDateTime(selectedPair.arrivalAt)}</span>
            </div>
          ) : null}
        </section>

        <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-foreground">3. Select seats</h2>
              <p className="mt-1 text-[11px] text-muted-foreground">Seat availability is specific to the selected trip and journey segment.</p>
            </div>
            {inventory ? (
              <span className="rounded-full bg-status-success-soft px-2.5 py-1 text-[10px] font-semibold text-status-success">
                {inventory.availableSeatCount} available
              </span>
            ) : null}
          </div>

          {loadingInventory ? (
            <div className="mt-4 h-48 animate-pulse rounded-lg bg-muted" />
          ) : inventoryError ? (
            <div className="mt-4 rounded-lg border border-status-danger/30 bg-status-danger-soft/20 p-3">
              <p className="text-xs text-status-danger">{inventoryError}</p>
              <button
                type="button"
                onClick={() => {
                  setInventory(null);
                  setSelectedSeatIds([]);
                  setTravellers({});
                  setInventoryError(null);
                  setInventoryRetryKey((value) => value + 1);
                }}
                className="mt-2 inline-flex items-center gap-1.5 text-[10px] font-semibold text-status-danger"
              >
                <RefreshCw className="size-3" />Retry seat availability
              </button>
            </div>
          ) : !selectedPair ? (
            <p className="mt-4 rounded-lg bg-muted/40 px-3 py-4 text-[11px] text-muted-foreground">Choose a trip and journey to load seat availability.</p>
          ) : inventory ? (
            <>
              <div className="mt-4 flex flex-wrap gap-3 text-[10px] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5"><span className="size-3 rounded border border-border bg-background" />Available</span>
                <span className="inline-flex items-center gap-1.5"><span className="size-3 rounded border border-primary bg-primary" />Selected</span>
                <span className="inline-flex items-center gap-1.5"><span className="size-3 rounded border border-border bg-muted" />Unavailable</span>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {inventory.seats.map((seat) => {
                  const selected = selectedSeatIds.includes(seat.seatId);
                  const fare = seatFare(seat, inventory);
                  return (
                    <button
                      key={seat.seatId}
                      type="button"
                      disabled={!seat.available || submitting}
                      aria-pressed={selected}
                      onClick={() => toggleSeat(seat.seatId)}
                      className={[
                        "flex min-h-16 items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition",
                        !seat.available
                          ? "cursor-not-allowed border-border bg-muted/70 text-muted-foreground opacity-70"
                          : selected
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-background text-foreground hover:border-brand-teal hover:bg-brand-teal-soft/30",
                      ].join(" ")}
                    >
                      <span>
                        <span className="block text-xs font-semibold">{seat.label}</span>
                        <span className={"mt-1 block text-[9px] " + (selected ? "text-primary-foreground/75" : "text-muted-foreground")}>{seat.category}</span>
                        <span className={"mt-1 block text-[10px] font-medium tabular-nums " + (selected ? "text-primary-foreground" : "text-foreground")}>{formatMoney(fare)}</span>
                      </span>
                      {selected ? <Check className="size-4 shrink-0" /> : null}
                    </button>
                  );
                })}
              </div>
              {inventory.availableSeatCount === 0 ? (
                <p className="mt-3 text-[11px] text-status-warning">No seats are currently available for this journey.</p>
              ) : null}
            </>
          ) : null}
          {inventory && selectedSeatIds.length > 0 ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/40 p-3 text-[11px]">
              <span className="font-medium text-foreground">{selectedSeatIds.length} seat(s) selected</span>
              <span className="font-semibold tabular-nums text-foreground">Estimated total: {formatMoney(subtotalPaisa)}</span>
            </div>
          ) : null}
        </section>

        {selectedSeatIds.length > 0 ? (
          <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
            <h2 className="text-sm font-semibold text-foreground">4. Traveller information</h2>
            <p className="mt-1 text-[11px] text-muted-foreground">Enter the traveller details for each selected seat.</p>
            <div className="mt-3 space-y-3">
              {selectedSeatIds.map((seatId) => {
                const seat = inventory?.seats.find((item) => item.seatId === seatId);
                const traveller = travellers[seatId] ?? { name: "", phone: "" };
                return (
                  <div key={seatId} className="rounded-lg border border-border bg-background p-3">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-foreground">Seat {seat?.label ?? seatId}</p>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => toggleSeat(seatId)}
                        className="text-[10px] font-medium text-status-danger hover:underline"
                      >
                        Remove seat
                      </button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block text-[10px] font-semibold text-muted-foreground">
                        Traveller name
                        <input
                          required
                          minLength={2}
                          maxLength={100}
                          value={traveller.name}
                          onChange={(event) => updateTraveller(seatId, "name", event.target.value)}
                          disabled={submitting}
                          placeholder="Full name"
                          className={inputClass}
                        />
                      </label>
                      <label className="block text-[10px] font-semibold text-muted-foreground">
                        Phone number
                        <input
                          required
                          minLength={7}
                          maxLength={24}
                          value={traveller.phone}
                          onChange={(event) => updateTraveller(seatId, "phone", event.target.value)}
                          disabled={submitting}
                          placeholder="Contact number"
                          className={inputClass}
                        />
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ) : null}

        {submitError ? (
          <p role="alert" className="flex items-start gap-2 rounded-lg border border-status-danger/30 bg-status-danger-soft/30 px-3 py-2.5 text-xs text-status-danger">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />{submitError}
          </p>
        ) : null}

        <div className="flex flex-wrap justify-end gap-2">
          <Link href={basePath} className="inline-flex h-10 items-center rounded-lg border border-border px-4 text-xs font-semibold text-muted-foreground hover:bg-muted">
            Cancel
          </Link>
          <button
            type="submit"
            disabled={submitting || loadingTrips || loadingInventory || !selectedTrip || !selectedPair || !inventory || selectedSeatIds.length === 0}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? <LoaderCircle className="size-4 animate-spin" /> : <Ticket className="size-4" />}
            {submitting ? "Creating hold…" : "Create booking hold"}
          </button>
        </div>
      </form>
    </div>
  );
}
