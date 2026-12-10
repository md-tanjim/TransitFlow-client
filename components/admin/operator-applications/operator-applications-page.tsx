"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle, ArrowRight, Building2, ChevronLeft, ChevronRight,
  RotateCw,
} from "lucide-react";
import { ApiError } from "@/lib/api-client";
import {
  listOperatorApplications,
  type OperatorApplication,
  type OperatorApplicationStatus,
} from "@/lib/admin-api";

const PAGE_SIZE = 10;
const FILTERS: Array<{ value: "ALL" | OperatorApplicationStatus; label: string }> = [
  { value: "ALL", label: "All" },
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "SUSPENDED", label: "Suspended" },
];

function StatusPill({ status }: { status: OperatorApplicationStatus }) {
  const styles: Record<OperatorApplicationStatus, string> = {
    PENDING: "bg-status-warning-soft text-status-warning",
    APPROVED: "bg-status-success-soft text-status-success",
    REJECTED: "bg-status-danger-soft text-status-danger",
    SUSPENDED: "bg-muted text-muted-foreground",
  };
  return <span className={["inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold", styles[status]].join(" ")}>{status}</span>;
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-BD", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

export default function OperatorApplicationsPage({
  initialStatus,
}: {
  initialStatus?: OperatorApplicationStatus;
}) {
  const [status, setStatus] = useState<"ALL" | OperatorApplicationStatus>(initialStatus ?? "ALL");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ items: OperatorApplication[]; pagination: { page: number; limit: number; total: number; totalPages: number } } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    listOperatorApplications({
      status: status === "ALL" ? undefined : status,
      page,
      limit: PAGE_SIZE,
    }, controller.signal)
      .then(setData)
      .catch((requestError: unknown) => {
        if (requestError instanceof Error && requestError.name === "AbortError") return;
        setError(requestError instanceof ApiError && requestError.status === 0
          ? "The TransitFlow API could not be reached. Check that the backend is running."
          : requestError instanceof Error ? requestError.message : "Applications could not be loaded.");
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [status, page, refreshKey]);

  function changeStatus(nextStatus: "ALL" | OperatorApplicationStatus) {
    setLoading(true);
    setError(null);
    setStatus(nextStatus);
    setPage(1);
    setRefreshKey((value) => value + 1);
  }

  function retry() {
    setLoading(true);
    setError(null);
    setRefreshKey((value) => value + 1);
  }

  const pagination = data?.pagination;
  const totalPages = Math.max(1, pagination?.totalPages ?? 1);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-teal">Platform administration</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-foreground">Operator applications</h1>
          <p className="mt-1.5 max-w-xl text-xs leading-5 text-muted-foreground">
            Review applications submitted by transport operators. Only pending applications can be approved or rejected.
          </p>
        </div>
        <Link href="/admin/dashboard" className="inline-flex h-9 items-center justify-center gap-2 self-start rounded-lg border border-border px-3.5 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground">
          <Building2 className="size-3.5" />Admin overview
        </Link>
      </div>

      <section className="rounded-xl border border-border bg-card p-3">
        <div className="flex min-w-0 gap-1 overflow-x-auto" role="tablist" aria-label="Filter applications by status">
          {FILTERS.map((filter) => (
            <button key={filter.value} type="button" role="tab" aria-selected={status === filter.value}
              onClick={() => changeStatus(filter.value)}
              className={[
                "min-h-9 shrink-0 rounded-lg px-3.5 text-[10px] font-semibold transition",
                status === filter.value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              ].join(" ")}>
              {filter.label}
            </button>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <p>{loading ? "Loading applications..." : error ? "Applications unavailable" : (pagination?.total ?? 0) + " application" + ((pagination?.total ?? 0) === 1 ? "" : "s") + " found"}</p>
        <p>Newest submissions first</p>
      </div>

      {loading ? (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="flex animate-pulse items-center gap-3 border-b border-border px-4 py-4 last:border-0">
              <div className="size-9 rounded-lg bg-muted" />
              <div className="flex-1 space-y-2"><div className="h-3 w-40 rounded bg-muted" /><div className="h-2.5 w-64 max-w-full rounded bg-muted" /></div>
              <div className="h-6 w-20 rounded-full bg-muted" />
            </div>
          ))}
        </div>
      ) : error ? (
        <section role="alert" className="rounded-xl border border-status-danger/40 bg-card px-5 py-12 text-center">
          <AlertCircle className="mx-auto size-7 text-status-danger" />
          <h2 className="mt-3 text-sm font-semibold text-foreground">Applications could not be loaded</h2>
          <p className="mx-auto mt-1 max-w-lg text-xs leading-5 text-muted-foreground">{error}</p>
          <button type="button" onClick={retry} className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground"><RotateCw className="size-3.5" />Retry</button>
        </section>
      ) : !data?.items.length ? (
        <section className="rounded-xl border border-dashed border-border bg-card px-5 py-14 text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-xl bg-brand-accent text-brand-accent-foreground"><Building2 className="size-5" /></span>
          <h2 className="mt-3 text-sm font-semibold text-foreground">No {status === "ALL" ? "" : status.toLowerCase() + " "}applications found</h2>
          <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-muted-foreground">
            {status === "PENDING" ? "There are no applications waiting for review." : "No applications currently match this status."}
          </p>
          {status !== "ALL" ? <button type="button" onClick={() => changeStatus("ALL")} className="mt-4 text-xs font-semibold text-brand-teal hover:underline">View all applications</button> : null}
        </section>
      ) : (
        <section className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="hidden grid-cols-[minmax(220px,1.5fr)_minmax(180px,1fr)_minmax(150px,1fr)_120px_110px_28px] gap-4 border-b border-border bg-muted/60 px-4 py-3 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground md:grid">
            <span>Operator</span><span>Contact</span><span>Location</span><span>Status</span><span>Submitted</span><span />
          </div>
          <div className="divide-y divide-border">
            {data.items.map((application) => (
              <Link key={application.id} href={"/admin/operator-applications/" + application.id}
                className="grid gap-3 px-4 py-4 transition hover:bg-muted/40 md:grid-cols-[minmax(220px,1.5fr)_minmax(180px,1fr)_minmax(150px,1fr)_120px_110px_28px] md:items-center md:gap-4">
                <span className="flex min-w-0 items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-accent text-brand-accent-foreground"><Building2 className="size-4" /></span>
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold text-foreground">{application.companyName}</span>
                    <span className="mt-0.5 block truncate text-[10px] text-muted-foreground">{application.registrationNumber}</span>
                  </span>
                </span>
                <span className="min-w-0 pl-12 md:pl-0">
                  <span className="block truncate text-[11px] text-foreground">{application.contactEmail}</span>
                  <span className="mt-0.5 block text-[10px] text-muted-foreground">{application.contactPhone}</span>
                </span>
                <span className="pl-12 text-[11px] text-muted-foreground md:pl-0">{application.address.city}, {application.address.area}</span>
                <span className="pl-12 md:pl-0"><StatusPill status={application.status} /></span>
                <span className="pl-12 text-[10px] text-muted-foreground md:pl-0">{formatDate(application.createdAt)}</span>
                <span className="hidden justify-end md:flex"><ArrowRight className="size-4 text-muted-foreground" /></span>
              </Link>
            ))}
          </div>
          <div className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[10px] text-muted-foreground">
              Showing {pagination && pagination.total > 0 ? (page - 1) * PAGE_SIZE + 1 : 0}–{Math.min(page * PAGE_SIZE, pagination?.total ?? 0)} of {pagination?.total ?? 0}
            </p>
            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button type="button" disabled={page <= 1 || loading} onClick={() => { setLoading(true); setError(null); setPage((value) => Math.max(1, value - 1)); }}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-border px-3 text-[10px] font-medium text-muted-foreground transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeft className="size-3.5" />Previous</button>
              <span className="min-w-16 text-center text-[10px] font-medium text-foreground">Page {page} / {totalPages}</span>
              <button type="button" disabled={page >= totalPages || loading} onClick={() => { setLoading(true); setError(null); setPage((value) => Math.min(totalPages, value + 1)); }}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-border px-3 text-[10px] font-medium text-muted-foreground transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40">Next<ChevronRight className="size-3.5" /></button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
