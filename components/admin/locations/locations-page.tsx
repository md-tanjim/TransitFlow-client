"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle, ArrowRight, ChevronLeft, ChevronRight, MapPin, Plus,
  RotateCw, Search, SlidersHorizontal,
} from "lucide-react";
import { ApiError } from "@/lib/api-client";
import { listAdminLocations, type AdminLocation, type LocationStatus, type LocationType } from "@/lib/admin-api";

const PAGE_SIZE = 10;

function StatusPill({ status }: { status: LocationStatus }) {
  const active = status === "ACTIVE";
  return (
    <span className={["inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold", active ? "bg-status-success-soft text-status-success" : "bg-muted text-muted-foreground"].join(" ")}>
      <span className={["size-1.5 rounded-full", active ? "bg-status-success" : "bg-muted-foreground"].join(" ")} />
      {active ? "Active" : "Inactive"}
    </span>
  );
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-BD", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

export default function AdminLocationsPage({
  initialStatus,
}: { initialStatus?: LocationStatus }) {
  const [searchDraft, setSearchDraft] = useState("");
  const [cityDraft, setCityDraft] = useState("");
  const [districtDraft, setDistrictDraft] = useState("");
  const [divisionDraft, setDivisionDraft] = useState("");
  const [typeDraft, setTypeDraft] = useState<"ALL" | LocationType>("ALL");
  const [statusDraft, setStatusDraft] = useState<"ALL" | LocationStatus>(initialStatus ?? "ALL");
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [division, setDivision] = useState("");
  const [type, setType] = useState<"ALL" | LocationType>("ALL");
  const [status, setStatus] = useState<"ALL" | LocationStatus>(initialStatus ?? "ALL");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ items: AdminLocation[]; pagination: { page: number; limit: number; total: number; totalPages: number } } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    listAdminLocations({
      q: query || undefined,
      city: city || undefined,
      district: district || undefined,
      division: division || undefined,
      type: type === "ALL" ? undefined : type,
      status: status === "ALL" ? undefined : status,
      page,
      limit: PAGE_SIZE,
    }, controller.signal)
      .then(setData)
      .catch((requestError: unknown) => {
        if (requestError instanceof Error && requestError.name === "AbortError") return;
        setError(requestError instanceof ApiError && requestError.status === 0
          ? "The TransitFlow API could not be reached. Make sure the backend is running."
          : requestError instanceof Error ? requestError.message : "Locations could not be loaded.");
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [query, city, district, division, type, status, page, refreshKey]);

  function applyFilters(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setPage(1);
    setQuery(searchDraft.trim());
    setCity(cityDraft.trim());
    setDistrict(districtDraft.trim());
    setDivision(divisionDraft.trim());
    setType(typeDraft);
    setStatus(statusDraft);
    setRefreshKey((value) => value + 1);
  }

  function clearFilters() {
    setLoading(true);
    setError(null);
    setSearchDraft("");
    setCityDraft("");
    setDistrictDraft("");
    setDivisionDraft("");
    setTypeDraft("ALL");
    setStatusDraft("ALL");
    setQuery("");
    setCity("");
    setDistrict("");
    setDivision("");
    setType("ALL");
    setStatus("ALL");
    setPage(1);
    setRefreshKey((value) => value + 1);
  }

  const pagination = data?.pagination;
  const totalPages = Math.max(1, pagination?.totalPages ?? 1);
  const hasFilters = Boolean(query || city || district || division) || type !== "ALL" || status !== "ALL";

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-teal">Catalogue management</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-foreground">Locations</h1>
          <p className="mt-1.5 max-w-xl text-xs leading-5 text-muted-foreground">
            Manage the terminals and stops used in passenger trip search and operator route planning.
          </p>
        </div>
        <Link href="/admin/locations/new" className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90">
          <Plus className="size-4" />Add location
        </Link>
      </div>

      <section className="rounded-xl border border-border bg-card p-3.5 sm:p-4">
        <form onSubmit={applyFilters} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(220px,1fr)_180px_160px]">
            <label className="block">
              <span className="text-[10px] font-semibold text-muted-foreground">Search catalogue</span>
              <span className="relative mt-1.5 block">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <input value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)} placeholder="Name, alias, slug or area..." className="h-10 w-full rounded-lg border border-input bg-background pr-3 pl-9 text-xs text-foreground outline-none transition placeholder:text-muted-foreground focus:border-brand-teal focus:ring-2 focus:ring-brand-teal/15" />
              </span>
            </label>
            <label className="block"><span className="text-[10px] font-semibold text-muted-foreground">Location type</span>
              <select value={typeDraft} onChange={(event) => setTypeDraft(event.target.value as "ALL" | LocationType)} className="mt-1.5 h-10 w-full rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-brand-teal">
                <option value="ALL">All types</option><option value="BUS_TERMINAL">Bus terminal</option><option value="BUS_STOP">Bus stop</option>
              </select>
            </label>
            <label className="block"><span className="text-[10px] font-semibold text-muted-foreground">Status</span>
              <select value={statusDraft} onChange={(event) => setStatusDraft(event.target.value as "ALL" | LocationStatus)} className="mt-1.5 h-10 w-full rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-brand-teal">
                <option value="ALL">All statuses</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option>
              </select>
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[repeat(3,minmax(0,1fr))_auto_auto] xl:items-end">
            <label className="block"><span className="text-[10px] font-semibold text-muted-foreground">City</span><input value={cityDraft} onChange={(event) => setCityDraft(event.target.value)} placeholder="Filter by city" className="mt-1.5 h-10 w-full rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none placeholder:text-muted-foreground focus:border-brand-teal" /></label>
            <label className="block"><span className="text-[10px] font-semibold text-muted-foreground">District</span><input value={districtDraft} onChange={(event) => setDistrictDraft(event.target.value)} placeholder="Filter by district" className="mt-1.5 h-10 w-full rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none placeholder:text-muted-foreground focus:border-brand-teal" /></label>
            <label className="block"><span className="text-[10px] font-semibold text-muted-foreground">Division</span><input value={divisionDraft} onChange={(event) => setDivisionDraft(event.target.value)} placeholder="Filter by division" className="mt-1.5 h-10 w-full rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none placeholder:text-muted-foreground focus:border-brand-teal" /></label>
            <button type="submit" className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90"><SlidersHorizontal className="size-3.5" />Apply</button>
            <button type="button" onClick={clearFilters} className="inline-flex h-10 items-center justify-center rounded-lg border border-border px-3 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground">Clear</button>
          </div>
        </form>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <p>{loading ? "Loading catalogue..." : error ? "Catalogue unavailable" : (pagination?.total ?? 0) + " location" + ((pagination?.total ?? 0) === 1 ? "" : "s") + " found"}</p>
        <p>Includes active and inactive records</p>
      </div>

      {loading ? (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="flex animate-pulse items-center gap-4 border-b border-border px-4 py-4 last:border-0">
              <div className="size-9 rounded-lg bg-muted" />
              <div className="flex-1 space-y-2"><div className="h-3 w-44 rounded bg-muted" /><div className="h-2.5 w-28 rounded bg-muted" /></div>
              <div className="h-6 w-16 rounded-full bg-muted" />
            </div>
          ))}
        </div>
      ) : error ? (
        <section className="rounded-xl border border-status-danger/40 bg-card px-5 py-12 text-center">
          <AlertCircle className="mx-auto size-7 text-status-danger" />
          <h2 className="mt-3 text-sm font-semibold text-foreground">We couldn’t load locations</h2>
          <p className="mx-auto mt-1 max-w-lg text-xs leading-5 text-muted-foreground">{error}</p>
          <button type="button" onClick={() => { setLoading(true); setError(null); setRefreshKey((value) => value + 1); }} className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground"><RotateCw className="size-3.5" />Retry</button>
        </section>
      ) : !data?.items.length ? (
        <section className="rounded-xl border border-dashed border-border bg-card px-5 py-14 text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-xl bg-brand-accent text-brand-accent-foreground"><MapPin className="size-5" /></span>
          <h2 className="mt-3 text-sm font-semibold text-foreground">{hasFilters ? "No matching locations" : "The location catalogue is empty"}</h2>
          <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-muted-foreground">
            {hasFilters
              ? "Try a different search or clear your filters."
              : "Add the first terminal or stop. These records become available to trip search and route planning once created."}
          </p>
          {hasFilters
            ? <button type="button" onClick={clearFilters} className="mt-4 text-xs font-semibold text-brand-teal hover:underline">Clear filters</button>
            : <Link href="/admin/locations/new" className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground"><Plus className="size-3.5" />Add location</Link>}
        </section>
      ) : (
        <section className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="hidden grid-cols-[minmax(220px,1.6fr)_minmax(160px,1fr)_130px_110px_110px_28px] gap-4 border-b border-border bg-muted/60 px-4 py-3 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground md:grid">
            <span>Location</span><span>Area</span><span>Type</span><span>Status</span><span>Updated</span><span />
          </div>
          <div className="divide-y divide-border">
            {data.items.map((location) => (
              <Link key={location.id} href={"/admin/locations/" + location.id}
                className="grid gap-3 px-4 py-4 transition hover:bg-muted/40 md:grid-cols-[minmax(220px,1.6fr)_minmax(160px,1fr)_130px_110px_110px_28px] md:items-center md:gap-4">
                <span className="flex min-w-0 items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-accent text-brand-accent-foreground"><MapPin className="size-4" /></span>
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold text-foreground">{location.name}</span>
                    <span className="mt-0.5 block truncate text-[10px] text-muted-foreground">{location.slug}{location.nameBangla ? " · " + location.nameBangla : ""}</span>
                  </span>
                </span>
                <span className="pl-12 text-[11px] text-muted-foreground md:pl-0">{location.city}, {location.district}</span>
                <span className="pl-12 text-[11px] text-muted-foreground md:pl-0">{location.type === "BUS_TERMINAL" ? "Bus terminal" : "Bus stop"}</span>
                <span className="pl-12 md:pl-0"><StatusPill status={location.status} /></span>
                <span className="pl-12 text-[10px] text-muted-foreground md:pl-0">{formatDate(location.updatedAt)}</span>
                <span className="hidden justify-end md:flex"><ArrowRight className="size-4 text-muted-foreground" /></span>
              </Link>
            ))}
          </div>
          <div className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[10px] text-muted-foreground">
              Showing {pagination && pagination.total > 0 ? (page - 1) * PAGE_SIZE + 1 : 0}–{Math.min(page * PAGE_SIZE, pagination?.total ?? 0)} of {pagination?.total ?? 0}
            </p>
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
