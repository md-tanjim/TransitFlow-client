"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, ArrowRight, CalendarRange, ChevronLeft, ChevronRight, ClipboardList, Plus, RotateCw, SlidersHorizontal } from "lucide-react";

import { ApiError } from "@/lib/api-client";
import { hasOperatorPermission, listOperatorTrips, type OperatorTrip } from "@/lib/operator-api";
import { useOperatorMembership } from "@/components/operator/workspace/operator-membership-context";
import { loadScheduleReferences, busOptionLabel, routeOptionLabel } from "@/components/operator/schedules/schedule-data";
import type { OperatorBusSummary, OperatorRouteSummary } from "@/lib/operator-api";

const PAGE_SIZE = 10;
type StatusFilter = "ALL" | OperatorTrip["status"];
const inputClass = "mt-1.5 h-10 w-full rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none transition focus:border-brand-teal focus:ring-2 focus:ring-brand-teal/15";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-BD", { dateStyle: "medium", timeZone: "Asia/Dhaka" }).format(new Date(value + "T12:00:00+06:00"));
}
function formatTime(value: string) {
  return new Intl.DateTimeFormat("en-BD", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Dhaka" }).format(new Date(value));
}
function StatusPill({ status }: { status: OperatorTrip["status"] }) {
  const style = status === "SCHEDULED" ? "bg-status-info-soft text-status-info" : status === "COMPLETED" ? "bg-status-success-soft text-status-success" : "bg-status-danger-soft text-status-danger";
  return <span className={"inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold " + style}>{status === "SCHEDULED" ? "Scheduled" : status === "COMPLETED" ? "Completed" : "Cancelled"}</span>;
}

export default function TripsPage() {
  const membership = useOperatorMembership();
  const operatorId = membership?.operatorId;
  const canCreate = membership ? hasOperatorPermission(membership.role, "trip:create") : false;
  const [references, setReferences] = useState<{ routes: OperatorRouteSummary[]; buses: OperatorBusSummary[] }>({ routes: [], buses: [] });
  const [referenceError, setReferenceError] = useState<string | null>(null);
  const [fromDraft, setFromDraft] = useState("");
  const [toDraft, setToDraft] = useState("");
  const [statusDraft, setStatusDraft] = useState<StatusFilter>("ALL");
  const [routeDraft, setRouteDraft] = useState("");
  const [busDraft, setBusDraft] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [status, setStatus] = useState<StatusFilter>("ALL");
  const [routeId, setRouteId] = useState("");
  const [busId, setBusId] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ items: OperatorTrip[]; pagination: { page: number; limit: number; total: number; totalPages: number } } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!operatorId) return;
    const controller = new AbortController();
    loadScheduleReferences(operatorId, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      setReferences(result);
      setReferenceError(null);
    }).catch((requestError: unknown) => {
      if (!controller.signal.aborted) setReferenceError(requestError instanceof Error ? requestError.message : "Reference labels are unavailable.");
    });
    return () => controller.abort();
  }, [operatorId]);

  useEffect(() => {
    if (!operatorId) return;
    const controller = new AbortController();
    listOperatorTrips(operatorId, {
      fromDate: fromDate || undefined,
      toDate: toDate || undefined,
      status: status === "ALL" ? undefined : status,
      routeId: routeId || undefined,
      busId: busId || undefined,
      page,
      limit: PAGE_SIZE,
    }, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      setData(result);
      setError(null);
    }).catch((requestError: unknown) => {
      if (controller.signal.aborted || requestError instanceof Error && requestError.name === "AbortError") return;
      setError(requestError instanceof ApiError && requestError.status === 0
        ? "The TransitFlow API could not be reached. Check that the backend is running."
        : requestError instanceof Error ? requestError.message : "Trips could not be loaded.");
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [operatorId, fromDate, toDate, status, routeId, busId, page, refreshKey]);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (fromDraft && toDraft && toDraft < fromDraft) {
      setError("End date cannot be earlier than start date.");
      return;
    }
    setLoading(true);
    setError(null);
    setFromDate(fromDraft);
    setToDate(toDraft);
    setStatus(statusDraft);
    setRouteId(routeDraft);
    setBusId(busDraft);
    setPage(1);
    setRefreshKey((value) => value + 1);
  }

  function clearFilters() {
    setFromDraft(""); setToDraft(""); setStatusDraft("ALL"); setRouteDraft(""); setBusDraft("");
    setFromDate(""); setToDate(""); setStatus("ALL"); setRouteId(""); setBusId("");
    setPage(1); setLoading(true); setError(null); setRefreshKey((value) => value + 1);
  }

  const total = data?.pagination.total ?? 0;
  const totalPages = Math.max(1, data?.pagination.totalPages ?? 1);
  const hasFilters = Boolean(fromDate || toDate || routeId || busId) || status !== "ALL";
  const basePath = operatorId ? "/operator/" + encodeURIComponent(operatorId) + "/trips" : "/operator";

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-teal">Dated departures</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-foreground">Trips</h1>
          <p className="mt-1.5 max-w-xl text-xs leading-5 text-muted-foreground">Review generated and manually created departures. Trip details remain fixed to the snapshots captured at creation.</p>
        </div>
        {canCreate ? <Link href={basePath + "/new"} className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90"><Plus className="size-4" />Create trip</Link> : null}
      </div>

      <section className="rounded-xl border border-border bg-card p-3.5 sm:p-4">
        <form onSubmit={applyFilters} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <label className="block"><span className="text-[10px] font-semibold text-muted-foreground">From service date</span><input type="date" value={fromDraft} onChange={(event) => setFromDraft(event.target.value)} className={inputClass} /></label>
            <label className="block"><span className="text-[10px] font-semibold text-muted-foreground">To service date</span><input type="date" value={toDraft} onChange={(event) => setToDraft(event.target.value)} min={fromDraft || undefined} className={inputClass} /></label>
            <label className="block"><span className="text-[10px] font-semibold text-muted-foreground">Status</span><select value={statusDraft} onChange={(event) => setStatusDraft(event.target.value as StatusFilter)} className={inputClass}><option value="ALL">All statuses</option><option value="SCHEDULED">Scheduled</option><option value="COMPLETED">Completed</option><option value="CANCELLED">Cancelled</option></select></label>
            <label className="block"><span className="text-[10px] font-semibold text-muted-foreground">Route</span><select value={routeDraft} onChange={(event) => setRouteDraft(event.target.value)} className={inputClass}><option value="">All routes</option>{references.routes.map((route) => <option key={route.id} value={route.id}>{routeOptionLabel(route)}</option>)}</select></label>
            <label className="block"><span className="text-[10px] font-semibold text-muted-foreground">Bus</span><select value={busDraft} onChange={(event) => setBusDraft(event.target.value)} className={inputClass}><option value="">All buses</option>{references.buses.map((bus) => <option key={bus.id} value={bus.id}>{busOptionLabel(bus)}</option>)}</select></label>
          </div>
          {referenceError ? <p className="text-[10px] text-status-warning">Current route and bus options could not be loaded, but trips remain available. {referenceError}</p> : null}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="submit" className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground"><SlidersHorizontal className="size-3.5" />Apply filters</button>
            <button type="button" onClick={clearFilters} className="inline-flex h-9 items-center justify-center rounded-lg border border-border px-3 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground">Clear</button>
          </div>
        </form>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <p>{loading ? "Loading trips…" : error ? "Trips unavailable" : total + " trip" + (total === 1 ? "" : "s") + " found"}</p>
        <p>Service dates and times use Asia/Dhaka</p>
      </div>

      {loading ? (
        <div className="overflow-hidden rounded-xl border border-border bg-card">{Array.from({ length: 5 }, (_, index) => <div key={index} className="flex animate-pulse items-center gap-4 border-b border-border px-4 py-4 last:border-0"><div className="size-9 rounded-lg bg-muted" /><div className="flex-1 space-y-2"><div className="h-3 w-48 rounded bg-muted" /><div className="h-2.5 w-40 rounded bg-muted" /></div><div className="h-6 w-20 rounded-full bg-muted" /></div>)}</div>
      ) : error ? (
        <section className="rounded-xl border border-status-danger/40 bg-card px-5 py-12 text-center"><AlertCircle className="mx-auto size-7 text-status-danger" /><h2 className="mt-3 text-sm font-semibold text-foreground">We couldn’t load trips</h2><p className="mx-auto mt-1 max-w-lg text-xs leading-5 text-muted-foreground">{error}</p><button type="button" onClick={() => { setLoading(true); setError(null); setRefreshKey((value) => value + 1); }} className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground"><RotateCw className="size-3.5" />Retry</button></section>
      ) : !data?.items.length ? (
        <section className="rounded-xl border border-dashed border-border bg-card px-5 py-14 text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-xl bg-brand-accent text-brand-accent-foreground"><ClipboardList className="size-5" /></span>
          <h2 className="mt-3 text-sm font-semibold text-foreground">{hasFilters ? "No matching trips" : "No trips yet"}</h2>
          <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-muted-foreground">{hasFilters ? "Try another date range or clear your filters." : "Trips appear here after schedule generation or manual creation. A schedule template itself is not a dated trip."}</p>
          {hasFilters ? <button type="button" onClick={clearFilters} className="mt-4 text-xs font-semibold text-brand-teal hover:underline">Clear filters</button> : canCreate ? <Link href={basePath + "/new"} className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground"><Plus className="size-3.5" />Create trip</Link> : null}
        </section>
      ) : (
        <section className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="hidden grid-cols-[minmax(220px,1.5fr)_minmax(170px,1fr)_130px_110px_100px_24px] gap-3 border-b border-border bg-muted/60 px-4 py-3 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground md:grid"><span>Departure</span><span>Route and bus snapshot</span><span>Service date</span><span>Source</span><span>Status</span><span /></div>
          <div className="divide-y divide-border">
            {data.items.map((trip) => (
              <Link key={trip.id} href={basePath + "/" + trip.id} className="grid gap-3 px-4 py-4 transition hover:bg-muted/40 md:grid-cols-[minmax(220px,1.5fr)_minmax(170px,1fr)_130px_110px_100px_24px] md:items-center md:gap-3">
                <span className="flex min-w-0 items-center gap-3"><span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-accent text-brand-accent-foreground"><CalendarRange className="size-4" /></span><span className="min-w-0"><span className="block truncate text-xs font-semibold text-foreground">{formatTime(trip.departureAt)} · {trip.routeNameSnapshot}</span><span className="mt-0.5 block truncate text-[10px] text-muted-foreground">{trip.busRegistrationSnapshot} · Arrives {formatTime(trip.arrivalAt)}</span></span></span>
                <span className="pl-12 md:pl-0"><span className="block truncate text-[11px] font-medium text-foreground">{trip.stops[0]?.locationName ?? "Origin"} → {trip.stops[trip.stops.length - 1]?.locationName ?? "Destination"}</span><span className="mt-0.5 block truncate text-[10px] text-muted-foreground">{trip.stops.length} route stops</span></span>
                <span className="pl-12 text-[11px] text-muted-foreground md:pl-0">{formatDate(trip.serviceDate)}</span>
                <span className="pl-12 md:pl-0"><span className={"inline-flex rounded-full px-2 py-1 text-[10px] font-medium " + (trip.scheduleTemplateId ? "bg-brand-purple-soft text-brand-purple" : "bg-muted text-muted-foreground")}>{trip.scheduleTemplateId ? "Generated" : "Manual"}</span></span>
                <span className="pl-12 md:pl-0"><StatusPill status={trip.status} /></span>
                <span className="hidden justify-end md:flex"><ArrowRight className="size-4 text-muted-foreground" /></span>
              </Link>
            ))}
          </div>
          <div className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[10px] text-muted-foreground">Showing {total > 0 ? (page - 1) * PAGE_SIZE + 1 : 0}–{Math.min(page * PAGE_SIZE, total)} of {total}</p>
            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button type="button" disabled={page <= 1 || loading} onClick={() => { setLoading(true); setError(null); setPage((value) => Math.max(1, value - 1)); }} className="inline-flex h-8 items-center gap-1 rounded-lg border border-border px-3 text-[10px] font-medium text-muted-foreground disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeft className="size-3.5" />Previous</button>
              <span className="min-w-16 text-center text-[10px] font-medium text-foreground">Page {page} / {totalPages}</span>
              <button type="button" disabled={page >= totalPages || loading} onClick={() => { setLoading(true); setError(null); setPage((value) => Math.min(totalPages, value + 1)); }} className="inline-flex h-8 items-center gap-1 rounded-lg border border-border px-3 text-[10px] font-medium text-muted-foreground disabled:cursor-not-allowed disabled:opacity-40">Next<ChevronRight className="size-3.5" /></button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
