"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, ArrowRight, ChevronLeft, ChevronRight, Plus, RotateCw, Route as RouteIcon, Search, SlidersHorizontal } from "lucide-react";

import { ApiError } from "@/lib/api-client";
import { hasOperatorPermission, listOperatorRoutes, type OperatorRouteSummary } from "@/lib/operator-api";
import { getAllActiveLocations, type LocationOption } from "@/lib/passenger-api";
import { useOperatorMembership } from "@/components/operator/workspace/operator-membership-context";

const PAGE_SIZE = 10;
type RouteStatusFilter = "ALL" | "ACTIVE" | "INACTIVE";
const inputClass = "mt-1.5 h-10 w-full rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none transition placeholder:text-muted-foreground focus:border-brand-teal focus:ring-2 focus:ring-brand-teal/15";

function StatusPill({ status }: { status: OperatorRouteSummary["status"] }) {
  const style = status === "ACTIVE" ? "bg-status-success-soft text-status-success" : "bg-muted text-muted-foreground";
  return <span className={"inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold " + style}>{status === "ACTIVE" ? "Active" : "Inactive"}</span>;
}

export default function RoutesPage() {
  const membership = useOperatorMembership();
  const operatorId = membership?.operatorId;
  const canCreate = membership ? hasOperatorPermission(membership.role, "route:create") : false;
  const [locations, setLocations] = useState<LocationOption[]>([]);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [searchDraft, setSearchDraft] = useState("");
  const [statusDraft, setStatusDraft] = useState<RouteStatusFilter>("ALL");
  const [originDraft, setOriginDraft] = useState("");
  const [destinationDraft, setDestinationDraft] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<RouteStatusFilter>("ALL");
  const [originLocationId, setOriginLocationId] = useState("");
  const [destinationLocationId, setDestinationLocationId] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ items: OperatorRouteSummary[]; pagination: { page: number; limit: number; total: number; totalPages: number } } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getAllActiveLocations(controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) {
          setLocations(items);
          setLocationError(null);
        }
      })
      .catch((requestError: unknown) => {
        if (!controller.signal.aborted) setLocationError(requestError instanceof Error ? requestError.message : "The active location catalogue could not be loaded.");
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!operatorId) return;
    const controller = new AbortController();
    listOperatorRoutes(operatorId, {
      q: query || undefined,
      status: status === "ALL" ? undefined : status,
      originLocationId: originLocationId || undefined,
      destinationLocationId: destinationLocationId || undefined,
      page,
      limit: PAGE_SIZE,
    }, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setData(result);
        setError(null);
      })
      .catch((requestError: unknown) => {
        if (controller.signal.aborted || requestError instanceof Error && requestError.name === "AbortError") return;
        setError(
          requestError instanceof ApiError && requestError.status === 0
            ? "The TransitFlow API could not be reached. Check that the backend is running."
            : requestError instanceof Error
              ? requestError.message
              : "Routes could not be loaded.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [operatorId, query, status, originLocationId, destinationLocationId, page, refreshKey]);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setPage(1);
    setQuery(searchDraft.trim());
    setStatus(statusDraft);
    setOriginLocationId(originDraft);
    setDestinationLocationId(destinationDraft);
    setRefreshKey((value) => value + 1);
  }

  function clearFilters() {
    setLoading(true);
    setError(null);
    setSearchDraft("");
    setStatusDraft("ALL");
    setOriginDraft("");
    setDestinationDraft("");
    setQuery("");
    setStatus("ALL");
    setOriginLocationId("");
    setDestinationLocationId("");
    setPage(1);
    setRefreshKey((value) => value + 1);
  }

  const total = data?.pagination.total ?? 0;
  const totalPages = Math.max(1, data?.pagination.totalPages ?? 1);
  const hasFilters = Boolean(query || originLocationId || destinationLocationId) || status !== "ALL";
  const basePath = operatorId ? "/operator/" + encodeURIComponent(operatorId) + "/routes" : "/operator";

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-teal">Network planning</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-foreground">Routes</h1>
          <p className="mt-1.5 max-w-xl text-xs leading-5 text-muted-foreground">Manage ordered stops, journey timings and directional fares for this operator.</p>
        </div>
        {canCreate ? (
          <Link href={basePath + "/new"} className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90">
            <Plus className="size-4" />Add route
          </Link>
        ) : null}
      </div>

      <section className="rounded-xl border border-border bg-card p-3.5 sm:p-4">
        <form onSubmit={applyFilters} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(200px,1fr)_150px_1fr_1fr]">
            <label className="block"><span className="text-[10px] font-semibold text-muted-foreground">Search route</span>
              <span className="relative mt-1.5 block">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <input value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)} placeholder="Route name…" className={inputClass + " pl-9"} />
              </span>
            </label>
            <label className="block"><span className="text-[10px] font-semibold text-muted-foreground">Status</span>
              <select value={statusDraft} onChange={(event) => setStatusDraft(event.target.value as RouteStatusFilter)} className={inputClass}>
                <option value="ALL">All statuses</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option>
              </select>
            </label>
            <label className="block"><span className="text-[10px] font-semibold text-muted-foreground">Origin</span>
              <select value={originDraft} onChange={(event) => setOriginDraft(event.target.value)} className={inputClass}>
                <option value="">All origins</option>
                {locations.map((location) => <option key={location.id} value={location.id}>{location.name} · {location.city}</option>)}
              </select>
            </label>
            <label className="block"><span className="text-[10px] font-semibold text-muted-foreground">Destination</span>
              <select value={destinationDraft} onChange={(event) => setDestinationDraft(event.target.value)} className={inputClass}>
                <option value="">All destinations</option>
                {locations.map((location) => <option key={location.id} value={location.id}>{location.name} · {location.city}</option>)}
              </select>
            </label>
          </div>
          {locationError ? <p className="text-[10px] text-status-warning">Location filters unavailable: {locationError}</p> : null}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="submit" className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90"><SlidersHorizontal className="size-3.5" />Apply filters</button>
            <button type="button" onClick={clearFilters} className="inline-flex h-9 items-center justify-center rounded-lg border border-border px-3 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground">Clear</button>
          </div>
        </form>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <p>{loading ? "Loading routes…" : error ? "Routes unavailable" : total + " route" + (total === 1 ? "" : "s") + " found"}</p>
        <p>Route records are scoped to this operator</p>
      </div>

      {loading ? (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          {Array.from({ length: 5 }, (_, index) => <div key={index} className="flex animate-pulse items-center gap-4 border-b border-border px-4 py-4 last:border-0"><div className="size-9 rounded-lg bg-muted" /><div className="flex-1 space-y-2"><div className="h-3 w-48 rounded bg-muted" /><div className="h-2.5 w-36 rounded bg-muted" /></div><div className="h-6 w-20 rounded-full bg-muted" /></div>)}
        </div>
      ) : error ? (
        <section className="rounded-xl border border-status-danger/40 bg-card px-5 py-12 text-center">
          <AlertCircle className="mx-auto size-7 text-status-danger" />
          <h2 className="mt-3 text-sm font-semibold text-foreground">We couldn’t load routes</h2>
          <p className="mx-auto mt-1 max-w-lg text-xs leading-5 text-muted-foreground">{error}</p>
          <button type="button" onClick={() => { setLoading(true); setError(null); setRefreshKey((value) => value + 1); }} className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground"><RotateCw className="size-3.5" />Retry</button>
        </section>
      ) : !data?.items.length ? (
        <section className="rounded-xl border border-dashed border-border bg-card px-5 py-14 text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-xl bg-brand-accent text-brand-accent-foreground"><RouteIcon className="size-5" /></span>
          <h2 className="mt-3 text-sm font-semibold text-foreground">{hasFilters ? "No matching routes" : "No routes yet"}</h2>
          <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-muted-foreground">{hasFilters ? "Try different filters or clear them to see all routes." : canCreate ? "Create the first route, add its ordered stops and configure each directional fare." : "No route records are available. An owner or manager can create routes."}</p>
          {hasFilters ? <button type="button" onClick={clearFilters} className="mt-4 text-xs font-semibold text-brand-teal hover:underline">Clear filters</button> : canCreate ? <Link href={basePath + "/new"} className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground"><Plus className="size-3.5" />Add route</Link> : null}
        </section>
      ) : (
        <section className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="hidden grid-cols-[minmax(240px,1.5fr)_minmax(180px,1fr)_110px_100px_100px_24px] gap-3 border-b border-border bg-muted/60 px-4 py-3 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground md:grid">
            <span>Route</span><span>Stops</span><span>Duration</span><span>Fares</span><span>Status</span><span />
          </div>
          <div className="divide-y divide-border">
            {data.items.map((route) => {
              const enabledFares = route.fares.filter((fare) => fare.enabled).length;
              return (
                <Link key={route.id} href={basePath + "/" + route.id} className="grid gap-3 px-4 py-4 transition hover:bg-muted/40 md:grid-cols-[minmax(240px,1.5fr)_minmax(180px,1fr)_110px_100px_100px_24px] md:items-center md:gap-3">
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-accent text-brand-accent-foreground"><RouteIcon className="size-4" /></span>
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-semibold text-foreground">{route.name}</span>
                      <span className="mt-0.5 block truncate text-[10px] text-muted-foreground">{route.origin.name} → {route.destination.name}</span>
                    </span>
                  </span>
                  <span className="pl-12 text-[11px] text-muted-foreground md:pl-0">{route.stops.length} stops · {route.stops.map((stop) => stop.location.name).join(" → ")}</span>
                  <span className="pl-12 text-[11px] text-muted-foreground md:pl-0">{Math.floor(route.estimatedDurationMinutes / 60)}h {route.estimatedDurationMinutes % 60}m</span>
                  <span className="pl-12 text-[11px] text-muted-foreground md:pl-0">{enabledFares}/{route.fares.length} enabled</span>
                  <span className="pl-12 md:pl-0"><StatusPill status={route.status} /></span>
                  <span className="hidden justify-end md:flex"><ArrowRight className="size-4 text-muted-foreground" /></span>
                </Link>
              );
            })}
          </div>
          <div className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[10px] text-muted-foreground">Showing {total > 0 ? (page - 1) * PAGE_SIZE + 1 : 0}–{Math.min(page * PAGE_SIZE, total)} of {total}</p>
            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button type="button" disabled={page <= 1 || loading} onClick={() => { setLoading(true); setError(null); setPage((value) => Math.max(1, value - 1)); }} className="inline-flex h-8 items-center gap-1 rounded-lg border border-border px-3 text-[10px] font-medium text-muted-foreground transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeft className="size-3.5" />Previous</button>
              <span className="min-w-16 text-center text-[10px] font-medium text-foreground">Page {page} / {totalPages}</span>
              <button type="button" disabled={page >= totalPages || loading} onClick={() => { setLoading(true); setError(null); setPage((value) => Math.min(totalPages, value + 1)); }} className="inline-flex h-8 items-center gap-1 rounded-lg border border-border px-3 text-[10px] font-medium text-muted-foreground transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40">Next<ChevronRight className="size-3.5" /></button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
