"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, LoaderCircle, Plus, Save, Trash2 } from "lucide-react";

import { ApiError } from "@/lib/api-client";
import { createOperatorRoute, updateOperatorRoute, type OperatorRouteSummary } from "@/lib/operator-api";
import { getAllActiveLocations, type LocationOption } from "@/lib/passenger-api";

type StopDraft = {
  locationId: string;
  arrivalOffsetMinutes: string;
  departureOffsetMinutes: string;
  boardingAllowed: boolean;
  droppingAllowed: boolean;
};

type FareDraft = { amount: string; enabled: boolean };
type FarePair = { fromLocationId: string; toLocationId: string; key: string };

const inputClass = "mt-1.5 h-10 w-full rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none transition placeholder:text-muted-foreground focus:border-brand-teal focus:ring-2 focus:ring-brand-teal/15 disabled:opacity-60";
const labelClass = "text-xs font-medium text-foreground";
const sectionClass = "rounded-xl border border-border bg-card p-4 sm:p-5";
const checkboxClass = "size-4 rounded border-input accent-[var(--brand-teal)]";

function formatTaka(amountPaisa?: number) {
  return amountPaisa === undefined ? "" : (amountPaisa / 100).toFixed(2);
}

function parseTaka(value: string, allowZero = false): number | null {
  const normalized = value.trim();
  if (!/^\d{1,12}(?:\.\d{1,2})?$/.test(normalized)) return null;
  const [whole = "0", fraction = ""] = normalized.split(".");
  const paisa = Number(whole) * 100 + Number((fraction + "00").slice(0, 2));
  if (!Number.isSafeInteger(paisa) || (allowZero ? paisa < 0 : paisa <= 0)) return null;
  return paisa;
}

function routeStopDraft(route: OperatorRouteSummary): StopDraft[] {
  return route.stops.map((stop) => ({
    locationId: stop.locationId,
    arrivalOffsetMinutes: String(stop.arrivalOffsetMinutes),
    departureOffsetMinutes: String(stop.departureOffsetMinutes),
    boardingAllowed: stop.boardingAllowed,
    droppingAllowed: stop.droppingAllowed,
  }));
}

function routeFareDrafts(route?: OperatorRouteSummary): Record<string, FareDraft> {
  const result: Record<string, FareDraft> = {};
  for (const fare of route?.fares ?? []) {
    result[fare.fromLocationId + ":" + fare.toLocationId] = {
      amount: formatTaka(fare.amountPaisa),
      enabled: fare.enabled,
    };
  }
  return result;
}

function expectedFarePairs(stops: StopDraft[]): FarePair[] {
  const pairs: FarePair[] = [];
  stops.forEach((from, fromIndex) => {
    if (!from.boardingAllowed || !from.locationId) return;
    stops.forEach((to, toIndex) => {
      if (toIndex <= fromIndex || !to.droppingAllowed || !to.locationId) return;
      pairs.push({ fromLocationId: from.locationId, toLocationId: to.locationId, key: from.locationId + ":" + to.locationId });
    });
  });
  return pairs;
}

function locationLabel(location: LocationOption) {
  return location.name + " · " + location.city;
}

export default function RouteForm({
  operatorId,
  initialRoute,
  onSaved,
}: {
  operatorId: string;
  initialRoute?: OperatorRouteSummary;
  onSaved?: (route: OperatorRouteSummary) => void;
}) {
  const router = useRouter();
  const isEditing = Boolean(initialRoute);
  const [locations, setLocations] = useState<LocationOption[]>([]);
  const [loadingLocations, setLoadingLocations] = useState(true);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [name, setName] = useState(initialRoute?.name ?? "");
  const [stops, setStops] = useState<StopDraft[]>(() => initialRoute ? routeStopDraft(initialRoute) : []);
  const [fareDrafts, setFareDrafts] = useState<Record<string, FareDraft>>(() => routeFareDrafts(initialRoute));
  const [durationMinutes, setDurationMinutes] = useState(String(initialRoute?.estimatedDurationMinutes ?? 360));
  const [distanceKm, setDistanceKm] = useState(initialRoute?.distanceKm === undefined ? "" : String(initialRoute.distanceKm));
  const [standardAdjustment, setStandardAdjustment] = useState(formatTaka(initialRoute?.seatCategoryAdjustmentsPaisa.STANDARD));
  const [premiumAdjustment, setPremiumAdjustment] = useState(formatTaka(initialRoute?.seatCategoryAdjustmentsPaisa.PREMIUM));
  const [sleeperAdjustment, setSleeperAdjustment] = useState(formatTaka(initialRoute?.seatCategoryAdjustmentsPaisa.SLEEPER));
  const [newStopLocationId, setNewStopLocationId] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    getAllActiveLocations(controller.signal)
      .then((items) => {
        if (controller.signal.aborted) return;
        setLocations(items);
        setLocationError(null);
        if (!initialRoute && items.length >= 2) {
          setStops([
            { locationId: "", arrivalOffsetMinutes: "0", departureOffsetMinutes: "0", boardingAllowed: true, droppingAllowed: false },
            { locationId: "", arrivalOffsetMinutes: "360", departureOffsetMinutes: "360", boardingAllowed: true, droppingAllowed: true },
          ]);
        }
      })
      .catch((requestError: unknown) => {
        if (controller.signal.aborted) return;
        setLocationError(requestError instanceof Error ? requestError.message : "The active location catalogue could not be loaded.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingLocations(false);
      });
    return () => controller.abort();
  }, [initialRoute]);

  const farePairs = useMemo(() => expectedFarePairs(stops), [stops]);
  const listHref = "/operator/" + encodeURIComponent(operatorId) + "/routes";
  const detailHref = initialRoute ? listHref + "/" + initialRoute.id : listHref;
  const usedLocationIds = new Set(stops.map((stop) => stop.locationId));
  const addableLocations = locations.filter((location) => !usedLocationIds.has(location.id));
  const locationById = new Map(locations.map((location) => [location.id, location]));

  function updateStop(index: number, patch: Partial<StopDraft>) {
    setStops((current) => current.map((stop, stopIndex) => stopIndex === index ? { ...stop, ...patch } : stop));
  }

  function moveStop(index: number, direction: -1 | 1) {
    setStops((current) => {
      const next = [...current];
      const target = index + direction;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target]!, next[index]!];
      return next.map((stop, stopIndex) => ({
        ...stop,
        ...(stopIndex === 0 ? { boardingAllowed: true } : {}),
        ...(stopIndex === next.length - 1 ? { droppingAllowed: true } : {}),
      }));
    });
  }

  function removeStop(index: number) {
    setStops((current) => {
      const next = current.filter((_, stopIndex) => stopIndex !== index);
      return next.map((stop, stopIndex) => ({
        ...stop,
        ...(stopIndex === 0 ? { boardingAllowed: true } : {}),
        ...(stopIndex === next.length - 1 ? { droppingAllowed: true } : {}),
      }));
    });
  }

  function addStop() {
    if (!newStopLocationId) return;
    const previousDeparture = stops.at(-1) ? Number(stops.at(-1)!.departureOffsetMinutes) : 0;
    const arrival = Math.min(2880, Math.max(60, previousDeparture + 60));
    const departure = Math.min(2880, arrival + 5);
    setStops((current) => [
      ...current,
      { locationId: newStopLocationId, arrivalOffsetMinutes: String(arrival), departureOffsetMinutes: String(departure), boardingAllowed: true, droppingAllowed: true },
    ]);
    setDurationMinutes((current) => String(Math.max(Number(current) || 1, arrival + 30)));
    setNewStopLocationId("");
  }

  function updateFare(key: string, patch: Partial<FareDraft>) {
    setFareDrafts((current) => ({
      ...current,
      [key]: { amount: current[key]?.amount ?? "", enabled: current[key]?.enabled ?? true, ...patch },
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const cleanName = name.trim();
    if (cleanName.length < 2 || cleanName.length > 100) {
      setError("Route name must contain 2–100 characters.");
      return;
    }
    if (locations.length < 2 || stops.length < 2) {
      setError("A route needs at least two distinct active locations.");
      return;
    }

    const normalizedStops: Array<{
      locationId: string;
      sequence: number;
      arrivalOffsetMinutes: number;
      departureOffsetMinutes: number;
      boardingAllowed: boolean;
      droppingAllowed: boolean;
    }> = [];

    for (const [index, stop] of stops.entries()) {
      const arrival = Number(stop.arrivalOffsetMinutes);
      const departure = Number(stop.departureOffsetMinutes);
      if (!stop.locationId || !locations.some((location) => location.id === stop.locationId)) {
        setError("Every route stop must use a location from the active catalogue.");
        return;
      }
      if (!/^\d+$/.test(stop.arrivalOffsetMinutes.trim()) || !/^\d+$/.test(stop.departureOffsetMinutes.trim()) || !Number.isInteger(arrival) || arrival < 0 || arrival > 2880 || !Number.isInteger(departure) || departure < 0 || departure > 2880 || departure < arrival) {
        setError("Stop " + (index + 1) + ": arrival and departure offsets must be whole minutes from 0 to 2,880, and departure cannot precede arrival.");
        return;
      }
      if (index === 0 && (!stop.boardingAllowed || arrival !== 0)) {
        setError("The origin must allow boarding and its arrival offset must be 0.");
        return;
      }
      if (index > 0 && arrival < normalizedStops[index - 1]!.departureOffsetMinutes) {
        setError("A stop cannot arrive before the previous stop departs.");
        return;
      }
      normalizedStops.push({
        locationId: stop.locationId,
        sequence: index + 1,
        arrivalOffsetMinutes: arrival,
        departureOffsetMinutes: departure,
        boardingAllowed: stop.boardingAllowed,
        droppingAllowed: stop.droppingAllowed,
      });
    }

    if (!normalizedStops.at(-1)?.droppingAllowed) {
      setError("The destination must allow passenger drop-off.");
      return;
    }

    const duration = Number(durationMinutes);
    if (!Number.isInteger(duration) || duration < 1 || duration > 2880 || duration < normalizedStops.at(-1)!.arrivalOffsetMinutes) {
      setError("Estimated duration must be a whole number of minutes (1–2,880) and cover the destination arrival.");
      return;
    }

    const fares = farePairs.map((pair) => {
      const draft = fareDrafts[pair.key];
      return { pair, amountPaisa: parseTaka(draft?.amount ?? ""), enabled: draft?.enabled ?? true };
    });
    if (fares.length === 0 || fares.some((fare) => fare.amountPaisa === null)) {
      setError("Enter a positive fare in BDT for every permitted forward boarding-to-drop-off pair. Disabled fares still require a valid amount.");
      return;
    }

    const adjustmentPaisa = [
      { key: "STANDARD" as const, value: standardAdjustment },
      { key: "PREMIUM" as const, value: premiumAdjustment },
      { key: "SLEEPER" as const, value: sleeperAdjustment },
    ];
    const seatCategoryAdjustmentsPaisa: Record<string, number> = {};
    for (const adjustment of adjustmentPaisa) {
      if (!adjustment.value.trim()) continue;
      const amount = parseTaka(adjustment.value, true);
      if (amount === null) {
        setError("Seat-category adjustments must be valid non-negative BDT amounts with up to two decimal places.");
        return;
      }
      seatCategoryAdjustmentsPaisa[adjustment.key] = amount;
    }

    const cleanDistance = distanceKm.trim();
    const parsedDistance = cleanDistance ? Number(cleanDistance) : undefined;
    if (cleanDistance && (parsedDistance === undefined || !Number.isFinite(parsedDistance) || parsedDistance <= 0 || parsedDistance > 5000)) {
      setError("Distance must be greater than 0 and no more than 5,000 km.");
      return;
    }
    if (initialRoute?.distanceKm !== undefined && parsedDistance === undefined) {
      setError("The current API cannot clear a saved route distance. Restore the existing value or enter a replacement.");
      return;
    }

    const payload = {
      name: cleanName,
      stops: normalizedStops,
      fares: fares.map((fare) => ({
        fromLocationId: fare.pair.fromLocationId,
        toLocationId: fare.pair.toLocationId,
        amountPaisa: fare.amountPaisa!,
        enabled: fare.enabled,
      })),
      seatCategoryAdjustmentsPaisa,
      ...(parsedDistance !== undefined ? { distanceKm: parsedDistance } : {}),
      estimatedDurationMinutes: duration,
    };

    setIsSaving(true);
    try {
      const saved = initialRoute
        ? await updateOperatorRoute(operatorId, initialRoute.id, payload)
        : await createOperatorRoute(operatorId, payload);
      if (onSaved) {
        onSaved(saved);
      } else {
        router.push(listHref + "/" + saved.id);
      }
      router.refresh();
    } catch (requestError) {
      setError(
        requestError instanceof ApiError && requestError.status === 409
          ? requestError.message
          : requestError instanceof Error
            ? requestError.message
            : "The route could not be saved. Please try again.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <Link href={detailHref} className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground transition hover:text-foreground">
          <ArrowLeft className="size-3.5" />{initialRoute ? "Back to route details" : "All routes"}
        </Link>
        <p className="mt-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-teal">Route management</p>
        <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-foreground">{isEditing ? "Edit route" : "Create a route"}</h1>
        <p className="mt-1.5 max-w-2xl text-xs leading-5 text-muted-foreground">
          Define the ordered stops, travel-time offsets and directional fares used for passenger journey selection. Locations are shared across operators.
        </p>
      </div>

      <section className={sectionClass}>
        <div className="mb-4">
          <h2 className="text-sm font-semibold text-foreground">Route information</h2>
          <p className="mt-1 text-[11px] text-muted-foreground">The first and last stops determine the route origin and destination.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass + " sm:col-span-2"}>Route name <span className="text-status-danger">*</span>
            <input required minLength={2} maxLength={100} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Dhaka – Chattogram via Cumilla" className={inputClass} disabled={isSaving} />
          </label>
          <label className={labelClass}>Estimated duration (minutes) <span className="text-status-danger">*</span>
            <input required type="number" min={1} max={2880} step={1} value={durationMinutes} onChange={(event) => setDurationMinutes(event.target.value)} className={inputClass} disabled={isSaving} />
          </label>
          <label className={labelClass}>Distance (km)
            <input type="number" min={0.01} max={5000} step="0.01" value={distanceKm} onChange={(event) => setDistanceKm(event.target.value)} placeholder="Optional" className={inputClass} disabled={isSaving} />
          </label>
        </div>
      </section>

      <section className={sectionClass}>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Ordered route stops</h2>
            <p className="mt-1 text-[11px] leading-5 text-muted-foreground">Offsets are minutes after the route’s scheduled departure. Stop order is the sequence used by the backend.</p>
          </div>
          <span className="w-fit rounded-full bg-muted px-2.5 py-1 text-[10px] font-semibold text-muted-foreground">{stops.length} / 100 stops</span>
        </div>

        {loadingLocations ? (
          <p className="mt-4 text-xs text-muted-foreground">Loading active shared locations…</p>
        ) : locationError ? (
          <div role="alert" className="mt-4 rounded-lg border border-status-danger/40 bg-status-danger-soft px-3 py-2 text-xs text-status-danger">{locationError}</div>
        ) : locations.length < 2 ? (
          <div className="mt-4 rounded-lg border border-status-warning/40 bg-status-warning-soft/30 px-3 py-3 text-xs leading-5 text-muted-foreground">
            At least two active shared locations are required before a route can be created. Ask a platform administrator to add or activate locations.
          </div>
        ) : (
          <>
            <div className="mt-4 space-y-3">
              {stops.map((stop, index) => {
                const selectedLocation = locationById.get(stop.locationId);
                const options = locations.filter((location) => location.id === stop.locationId || !usedLocationIds.has(location.id));
                return (
                  <article key={index} className="rounded-lg border border-border bg-background p-3 sm:p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex size-7 items-center justify-center rounded-full bg-brand-accent text-[10px] font-bold text-foreground">{index + 1}</span>
                        <div>
                          <p className="text-xs font-semibold text-foreground">{index === 0 ? "Origin" : index === stops.length - 1 ? "Destination" : "Stop " + (index + 1)}</p>
                          <p className="text-[10px] text-muted-foreground">{selectedLocation ? locationLabel(selectedLocation) : initialRoute?.stops[index]?.location.name ?? "Select an active location"}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button type="button" onClick={() => moveStop(index, -1)} disabled={index === 0 || isSaving} aria-label="Move stop up" className="inline-flex size-8 items-center justify-center rounded-md border border-border text-muted-foreground hover:bg-muted disabled:opacity-30"><ArrowUp className="size-3.5" /></button>
                        <button type="button" onClick={() => moveStop(index, 1)} disabled={index === stops.length - 1 || isSaving} aria-label="Move stop down" className="inline-flex size-8 items-center justify-center rounded-md border border-border text-muted-foreground hover:bg-muted disabled:opacity-30"><ArrowDown className="size-3.5" /></button>
                        <button type="button" onClick={() => removeStop(index)} disabled={stops.length <= 2 || isSaving} aria-label="Remove stop" className="inline-flex size-8 items-center justify-center rounded-md border border-border text-status-danger hover:bg-status-danger-soft disabled:opacity-30"><Trash2 className="size-3.5" /></button>
                      </div>
                    </div>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                      <label className={labelClass + " sm:col-span-2 xl:col-span-1"}>Shared location <span className="text-status-danger">*</span>
                        <select value={stop.locationId} onChange={(event) => updateStop(index, { locationId: event.target.value })} className={inputClass} disabled={isSaving}>
                          {selectedLocation ? null : <option value={stop.locationId}>{stop.locationId ? initialRoute?.stops[index]?.location.name ?? "Unavailable location" : "Select an active location"}</option>}
                          {options.map((location) => <option key={location.id} value={location.id}>{locationLabel(location)}</option>)}
                        </select>
                      </label>
                      <label className={labelClass}>Arrival offset (min)
                        <input type="number" min={0} max={2880} step={1} value={stop.arrivalOffsetMinutes} onChange={(event) => updateStop(index, { arrivalOffsetMinutes: event.target.value })} className={inputClass} disabled={isSaving || index === 0} />
                      </label>
                      <label className={labelClass}>Departure offset (min)
                        <input type="number" min={0} max={2880} step={1} value={stop.departureOffsetMinutes} onChange={(event) => updateStop(index, { departureOffsetMinutes: event.target.value })} className={inputClass} disabled={isSaving} />
                      </label>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
                      <label className="inline-flex items-center gap-2 text-[11px] text-muted-foreground">
                        <input type="checkbox" checked={stop.boardingAllowed} onChange={(event) => updateStop(index, { boardingAllowed: event.target.checked })} disabled={isSaving || index === 0} className={checkboxClass} />
                        Boarding allowed
                      </label>
                      <label className="inline-flex items-center gap-2 text-[11px] text-muted-foreground">
                        <input type="checkbox" checked={stop.droppingAllowed} onChange={(event) => updateStop(index, { droppingAllowed: event.target.checked })} disabled={isSaving || index === stops.length - 1} className={checkboxClass} />
                        Drop-off allowed
                      </label>
                      {index === 0 ? <span className="text-[10px] text-muted-foreground">Origin must allow boarding.</span> : null}
                      {index === stops.length - 1 ? <span className="text-[10px] text-muted-foreground">Destination must allow drop-off.</span> : null}
                    </div>
                  </article>
                );
              })}
            </div>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <select aria-label="Location to add" value={newStopLocationId} onChange={(event) => setNewStopLocationId(event.target.value)} className={inputClass + " sm:max-w-md"} disabled={isSaving || addableLocations.length === 0}>
                <option value="">Choose another active location…</option>
                {addableLocations.map((location) => <option key={location.id} value={location.id}>{locationLabel(location)}</option>)}
              </select>
              <button type="button" onClick={addStop} disabled={!newStopLocationId || isSaving || stops.length >= 100} className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-border px-4 text-xs font-semibold text-foreground transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"><Plus className="size-3.5" />Add stop</button>
            </div>
          </>
        )}
      </section>

      <section className={sectionClass}>
        <div>
          <h2 className="text-sm font-semibold text-foreground">Directional fare matrix</h2>
          <p className="mt-1 text-[11px] leading-5 text-muted-foreground">Each allowed boarding-to-drop-off journey has its own fare in BDT. Reverse journeys are not inferred. Disabled pairs remain stored but cannot be booked.</p>
        </div>
        {farePairs.length === 0 ? (
          <p className="mt-4 rounded-lg border border-dashed border-border px-3 py-4 text-xs text-muted-foreground">Add at least two stops and enable a boarding-to-drop-off combination to configure fares.</p>
        ) : (
          <div className="mt-4 max-h-[560px] overflow-auto rounded-lg border border-border">
            <div className="hidden grid-cols-[minmax(180px,1fr)_minmax(180px,1fr)_150px_105px] gap-3 border-b border-border bg-muted/60 px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground sm:grid">
              <span>From</span><span>To</span><span>Fare (BDT)</span><span>Availability</span>
            </div>
            <div className="divide-y divide-border">
              {farePairs.map((pair) => {
                const fromStop = stops.find((stop) => stop.locationId === pair.fromLocationId);
                const toStop = stops.find((stop) => stop.locationId === pair.toLocationId);
                const fromLocation = locationById.get(pair.fromLocationId);
                const toLocation = locationById.get(pair.toLocationId);
                const draft = fareDrafts[pair.key] ?? { amount: "", enabled: true };
                return (
                  <div key={pair.key} className="grid gap-2 px-3 py-3 sm:grid-cols-[minmax(180px,1fr)_minmax(180px,1fr)_150px_105px] sm:items-center sm:gap-3">
                    <div className="min-w-0">
                      <span className="block text-[9px] font-semibold uppercase text-muted-foreground sm:hidden">From</span>
                      <span className="block truncate text-[11px] font-medium text-foreground">{fromLocation?.name ?? "Stop " + ((fromStop ? stops.indexOf(fromStop) : 0) + 1)}</span>
                      <span className="block truncate text-[10px] text-muted-foreground">{fromLocation?.city ?? ""}</span>
                    </div>
                    <div className="min-w-0">
                      <span className="block text-[9px] font-semibold uppercase text-muted-foreground sm:hidden">To</span>
                      <span className="block truncate text-[11px] font-medium text-foreground">{toLocation?.name ?? "Stop " + ((toStop ? stops.indexOf(toStop) : 0) + 1)}</span>
                      <span className="block truncate text-[10px] text-muted-foreground">{toLocation?.city ?? ""}</span>
                    </div>
                    <label className="block">
                      <span className="text-[9px] font-semibold text-muted-foreground sm:hidden">Fare (BDT)</span>
                      <input type="number" inputMode="decimal" min="0.01" step="0.01" value={draft.amount} onChange={(event) => updateFare(pair.key, { amount: event.target.value })} placeholder="e.g. 350.00" className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground outline-none focus:border-brand-teal" disabled={isSaving} />
                    </label>
                    <label className="inline-flex items-center gap-2 text-[11px] text-muted-foreground">
                      <input type="checkbox" checked={draft.enabled} onChange={(event) => updateFare(pair.key, { enabled: event.target.checked })} className={checkboxClass} disabled={isSaving} />
                      {draft.enabled ? "Enabled" : "Disabled"}
                    </label>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      <section className={sectionClass}>
        <div className="mb-4">
          <h2 className="text-sm font-semibold text-foreground">Seat-category adjustments</h2>
          <p className="mt-1 text-[11px] leading-5 text-muted-foreground">Optional additional amounts applied to fares for each seat category. Use 0.00 for no adjustment or leave blank when not configured.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className={labelClass}>Standard adjustment (BDT)
            <input type="number" min="0" step="0.01" value={standardAdjustment} onChange={(event) => setStandardAdjustment(event.target.value)} placeholder="Not configured" className={inputClass} disabled={isSaving} />
          </label>
          <label className={labelClass}>Premium adjustment (BDT)
            <input type="number" min="0" step="0.01" value={premiumAdjustment} onChange={(event) => setPremiumAdjustment(event.target.value)} placeholder="Not configured" className={inputClass} disabled={isSaving} />
          </label>
          <label className={labelClass}>Sleeper adjustment (BDT)
            <input type="number" min="0" step="0.01" value={sleeperAdjustment} onChange={(event) => setSleeperAdjustment(event.target.value)} placeholder="Not configured" className={inputClass} disabled={isSaving} />
          </label>
        </div>
      </section>

      {initialRoute?.distanceKm !== undefined ? (
        <p className="text-[10px] leading-5 text-muted-foreground">The current route update API does not support clearing an existing distance value. Keep the current distance or enter a replacement.</p>
      ) : null}
      {error ? <div role="alert" className="rounded-lg border border-status-danger/40 bg-status-danger-soft px-3.5 py-3 text-xs leading-5 text-status-danger">{error}</div> : null}

      <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
        <Link href={detailHref} className="inline-flex h-10 items-center justify-center rounded-lg border border-border px-4 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground">Cancel</Link>
        <button type="submit" disabled={isSaving || loadingLocations || Boolean(locationError) || locations.length < 2} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60">
          {isSaving ? <LoaderCircle className="size-3.5 animate-spin" /> : isEditing ? <Save className="size-3.5" /> : <Plus className="size-3.5" />}
          {isSaving ? "Saving…" : isEditing ? "Save route changes" : "Create route"}
        </button>
      </div>
    </form>
  );
}
