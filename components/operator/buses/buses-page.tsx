"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, ArrowRight, BusFront, ChevronLeft, ChevronRight, Plus, RotateCw, Search, SlidersHorizontal } from "lucide-react";

import { ApiError } from "@/lib/api-client";
import {
  hasOperatorPermission,
  listOperatorBuses,
  type OperatorBusSummary,
} from "@/lib/operator-api";
import { useOperatorMembership } from "@/components/operator/workspace/operator-membership-context";

const PAGE_SIZE = 10;

type BusStatusFilter = "ALL" | OperatorBusSummary["status"];
type BusVehicleFilter = "ALL" | OperatorBusSummary["vehicleType"];
type BusServiceFilter = "ALL" | OperatorBusSummary["serviceType"];

function StatusPill({ status }: { status: OperatorBusSummary["status"] }) {
  const styles: Record<OperatorBusSummary["status"], string> = {
    ACTIVE: "bg-status-success-soft text-status-success",
    MAINTENANCE: "bg-status-warning-soft text-status-warning",
    INACTIVE: "bg-muted text-muted-foreground",
  };
  const labels = { ACTIVE: "Active", MAINTENANCE: "Maintenance", INACTIVE: "Inactive" };
  return <span className={"inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold " + styles[status]}>{labels[status]}</span>;
}

function vehicleLabel(type: OperatorBusSummary["vehicleType"]) {
  return type === "DOUBLE_DECKER" ? "Double decker" : type === "MINIBUS" ? "Minibus" : "Coach";
}

function serviceLabel(type: OperatorBusSummary["serviceType"]) {
  return type === "NON_AC" ? "Non-AC" : type === "MIXED" ? "Mixed" : "AC";
}

export default function BusesPage() {
  const membership = useOperatorMembership();
  const operatorId = membership?.operatorId;
  const canCreate = membership ? hasOperatorPermission(membership.role, "bus:create") : false;

  const [searchDraft, setSearchDraft] = useState("");
  const [statusDraft, setStatusDraft] = useState<BusStatusFilter>("ALL");
  const [vehicleDraft, setVehicleDraft] = useState<BusVehicleFilter>("ALL");
  const [serviceDraft, setServiceDraft] = useState<BusServiceFilter>("ALL");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<BusStatusFilter>("ALL");
  const [vehicleType, setVehicleType] = useState<BusVehicleFilter>("ALL");
  const [serviceType, setServiceType] = useState<BusServiceFilter>("ALL");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ items: OperatorBusSummary[]; pagination: { page: number; limit: number; total: number; totalPages: number } } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!operatorId) return;
    const activeOperatorId = operatorId;
    const controller = new AbortController();

    listOperatorBuses(activeOperatorId, {
      q: query || undefined,
      status: status === "ALL" ? undefined : status,
      vehicleType: vehicleType === "ALL" ? undefined : vehicleType,
      serviceType: serviceType === "ALL" ? undefined : serviceType,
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
              : "The fleet could not be loaded.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [operatorId, query, status, vehicleType, serviceType, page, refreshKey]);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setPage(1);
    setQuery(searchDraft.trim());
    setStatus(statusDraft);
    setVehicleType(vehicleDraft);
    setServiceType(serviceDraft);
    setRefreshKey((value) => value + 1);
  }

  function clearFilters() {
    setLoading(true);
    setError(null);
    setSearchDraft("");
    setStatusDraft("ALL");
    setVehicleDraft("ALL");
    setServiceDraft("ALL");
    setQuery("");
    setStatus("ALL");
    setVehicleType("ALL");
    setServiceType("ALL");
    setPage(1);
    setRefreshKey((value) => value + 1);
  }

  const total = data?.pagination.total ?? 0;
  const totalPages = Math.max(1, data?.pagination.totalPages ?? 1);
  const hasFilters = Boolean(query) || status !== "ALL" || vehicleType !== "ALL" || serviceType !== "ALL";
  const basePath = operatorId ? "/operator/" + encodeURIComponent(operatorId) + "/buses" : "/operator";

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-teal">Fleet management</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-foreground">Buses</h1>
          <p className="mt-1.5 max-w-xl text-xs leading-5 text-muted-foreground">
            Manage the vehicles assigned to this operator. Registration numbers remain reserved within the company even after a bus is deactivated.
          </p>
        </div>
        {canCreate ? (
          <Link href={basePath + "/new"} className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90">
            <Plus className="size-4" />Add bus
          </Link>
        ) : null}
      </div>

      <section className="rounded-xl border border-border bg-card p-3.5 sm:p-4">
        <form onSubmit={applyFilters} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(220px,1fr)_170px_170px_150px]">
            <label className="block">
              <span className="text-[10px] font-semibold text-muted-foreground">Search fleet</span>
              <span className="relative mt-1.5 block">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <input value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)} placeholder="Registration or display name..." className="h-10 w-full rounded-lg border border-input bg-background pr-3 pl-9 text-xs text-foreground outline-none transition placeholder:text-muted-foreground focus:border-brand-teal focus:ring-2 focus:ring-brand-teal/15" />
              </span>
            </label>
            <label className="block"><span className="text-[10px] font-semibold text-muted-foreground">Status</span>
              <select value={statusDraft} onChange={(event) => setStatusDraft(event.target.value as BusStatusFilter)} className="mt-1.5 h-10 w-full rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-brand-teal">
                <option value="ALL">All statuses</option><option value="ACTIVE">Active</option><option value="MAINTENANCE">Maintenance</option><option value="INACTIVE">Inactive</option>
              </select>
            </label>
            <label className="block"><span className="text-[10px] font-semibold text-muted-foreground">Vehicle type</span>
              <select value={vehicleDraft} onChange={(event) => setVehicleDraft(event.target.value as BusVehicleFilter)} className="mt-1.5 h-10 w-full rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-brand-teal">
                <option value="ALL">All vehicles</option><option value="COACH">Coach</option><option value="MINIBUS">Minibus</option><option value="DOUBLE_DECKER">Double decker</option>
              </select>
            </label>
            <label className="block"><span className="text-[10px] font-semibold text-muted-foreground">Service type</span>
              <select value={serviceDraft} onChange={(event) => setServiceDraft(event.target.value as BusServiceFilter)} className="mt-1.5 h-10 w-full rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-brand-teal">
                <option value="ALL">All services</option><option value="AC">AC</option><option value="NON_AC">Non-AC</option><option value="MIXED">Mixed</option>
              </select>
            </label>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <button type="submit" className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90"><SlidersHorizontal className="size-3.5" />Apply filters</button>
            <button type="button" onClick={clearFilters} className="inline-flex h-9 items-center justify-center rounded-lg border border-border px-3 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground">Clear</button>
          </div>
        </form>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <p>{loading ? "Loading fleet..." : error ? "Fleet unavailable" : total + " bus" + (total === 1 ? "" : "es") + " found"}</p>
        <p>Showing active, maintenance and inactive records according to filters</p>
      </div>

      {loading ? (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="flex animate-pulse items-center gap-4 border-b border-border px-4 py-4 last:border-0">
              <div className="size-9 rounded-lg bg-muted" />
              <div className="flex-1 space-y-2"><div className="h-3 w-44 rounded bg-muted" /><div className="h-2.5 w-28 rounded bg-muted" /></div>
              <div className="h-6 w-20 rounded-full bg-muted" />
            </div>
          ))}
        </div>
      ) : error ? (
        <section className="rounded-xl border border-status-danger/40 bg-card px-5 py-12 text-center">
          <AlertCircle className="mx-auto size-7 text-status-danger" />
          <h2 className="mt-3 text-sm font-semibold text-foreground">We couldn’t load the fleet</h2>
          <p className="mx-auto mt-1 max-w-lg text-xs leading-5 text-muted-foreground">{error}</p>
          <button type="button" onClick={() => { setLoading(true); setError(null); setRefreshKey((value) => value + 1); }} className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground"><RotateCw className="size-3.5" />Retry</button>
        </section>
      ) : !data?.items.length ? (
        <section className="rounded-xl border border-dashed border-border bg-card px-5 py-14 text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-xl bg-brand-accent text-brand-accent-foreground"><BusFront className="size-5" /></span>
          <h2 className="mt-3 text-sm font-semibold text-foreground">{hasFilters ? "No matching buses" : "Your fleet is empty"}</h2>
          <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-muted-foreground">
            {hasFilters
              ? "Try a different search or clear the filters to see all vehicles."
              : canCreate
                ? "Add the first bus for this operator. You can define its seat layout now and update it later."
                : "No bus records are available in this operator workspace yet. An owner or manager can add vehicles."}
          </p>
          {hasFilters ? (
            <button type="button" onClick={clearFilters} className="mt-4 text-xs font-semibold text-brand-teal hover:underline">Clear filters</button>
          ) : canCreate ? (
            <Link href={basePath + "/new"} className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground"><Plus className="size-3.5" />Add bus</Link>
          ) : null}
        </section>
      ) : (
        <section className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="hidden grid-cols-[minmax(220px,1.6fr)_130px_110px_90px_110px_28px] gap-4 border-b border-border bg-muted/60 px-4 py-3 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground md:grid">
            <span>Vehicle</span><span>Type</span><span>Service</span><span>Seats</span><span>Status</span><span />
          </div>
          <div className="divide-y divide-border">
            {data.items.map((bus) => (
              <Link key={bus.id} href={basePath + "/" + bus.id}
                className="grid gap-3 px-4 py-4 transition hover:bg-muted/40 md:grid-cols-[minmax(220px,1.6fr)_130px_110px_90px_110px_28px] md:items-center md:gap-4">
                <span className="flex min-w-0 items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-accent text-brand-accent-foreground"><BusFront className="size-4" /></span>
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold text-foreground">{bus.displayName || bus.registrationNumber}</span>
                    <span className="mt-0.5 block truncate text-[10px] text-muted-foreground">{bus.registrationNumber}</span>
                  </span>
                </span>
                <span className="pl-12 text-[11px] text-muted-foreground md:pl-0">{vehicleLabel(bus.vehicleType)}</span>
                <span className="pl-12 text-[11px] text-muted-foreground md:pl-0">{serviceLabel(bus.serviceType)}</span>
                <span className="pl-12 text-[11px] text-muted-foreground md:pl-0">{bus.seatLayout.seats.length} seats</span>
                <span className="pl-12 md:pl-0"><StatusPill status={bus.status} /></span>
                <span className="hidden justify-end md:flex"><ArrowRight className="size-4 text-muted-foreground" /></span>
              </Link>
            ))}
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
