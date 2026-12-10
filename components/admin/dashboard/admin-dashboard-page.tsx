"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle, ArrowRight, Building2, CheckCircle2, Clock3, MapPin,
  RefreshCw, ShieldCheck, XCircle,
} from "lucide-react";
import { ApiError } from "@/lib/api-client";
import {
  listAdminLocations, listOperatorApplications,
  type OperatorApplication,
} from "@/lib/admin-api";

type DashboardData = {
  pending: number;
  approved: number;
  rejected: number;
  suspended: number;
  activeLocations: number;
  inactiveLocations: number;
  recentPending: OperatorApplication[];
};

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-BD", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

function StatusPill({ status }: { status: OperatorApplication["status"] }) {
  const styles: Record<OperatorApplication["status"], string> = {
    PENDING: "bg-status-warning-soft text-status-warning",
    APPROVED: "bg-status-success-soft text-status-success",
    REJECTED: "bg-status-danger-soft text-status-danger",
    SUSPENDED: "bg-muted text-muted-foreground",
  };
  return <span className={["inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold", styles[status]].join(" ")}>{status}</span>;
}

function MetricCard({
  label, value, description, icon, href, loading,
}: {
  label: string;
  value: number | null;
  description: string;
  icon: React.ReactNode;
  href: string;
  loading: boolean;
}) {
  return (
    <Link href={href} className="group rounded-xl border border-border bg-card p-4 transition hover:border-brand-teal/50 hover:shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <span className="text-[11px] font-medium text-muted-foreground">{label}</span>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-accent text-brand-accent-foreground">{icon}</span>
      </div>
      {loading ? <div className="mt-4 h-8 w-16 animate-pulse rounded bg-muted" /> : (
        <p className="mt-3 text-[28px] leading-none font-bold tracking-tight tabular-nums text-foreground">{value?.toLocaleString("en-BD") ?? "—"}</p>
      )}
      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="text-[10px] text-muted-foreground">{description}</span>
        <ArrowRight className="size-3.5 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-brand-teal" />
      </div>
    </Link>
  );
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      listOperatorApplications({ status: "PENDING", page: 1, limit: 5 }, controller.signal),
      listOperatorApplications({ status: "APPROVED", page: 1, limit: 1 }, controller.signal),
      listOperatorApplications({ status: "REJECTED", page: 1, limit: 1 }, controller.signal),
      listOperatorApplications({ status: "SUSPENDED", page: 1, limit: 1 }, controller.signal),
      listAdminLocations({ status: "ACTIVE", page: 1, limit: 1 }, controller.signal),
      listAdminLocations({ status: "INACTIVE", page: 1, limit: 1 }, controller.signal),
    ])
      .then(([pending, approved, rejected, suspended, activeLocations, inactiveLocations]) => {
        setData({
          pending: pending.pagination.total,
          approved: approved.pagination.total,
          rejected: rejected.pagination.total,
          suspended: suspended.pagination.total,
          activeLocations: activeLocations.pagination.total,
          inactiveLocations: inactiveLocations.pagination.total,
          recentPending: pending.items,
        });
        setError(null);
      })
      .catch((requestError: unknown) => {
        if (requestError instanceof Error && requestError.name === "AbortError") return;
        setError(requestError instanceof ApiError && requestError.status === 0
          ? "The TransitFlow API could not be reached. Check that the backend is running."
          : requestError instanceof Error ? requestError.message : "The admin overview could not be loaded.");
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });

    return () => controller.abort();
  }, [refreshKey]);

  const totalApplications = data
    ? data.pending + data.approved + data.rejected + data.suspended
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-teal">Platform administration</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-foreground">Overview</h1>
          <p className="mt-1.5 text-xs leading-5 text-muted-foreground">A live summary of operator applications and the shared location catalogue.</p>
        </div>
        <button type="button" onClick={() => { setLoading(true); setError(null); setRefreshKey((value) => value + 1); }}
          disabled={loading} className="inline-flex h-9 items-center justify-center gap-2 self-start rounded-lg border border-border px-3.5 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-50">
          <RefreshCw className={["size-3.5", loading ? "animate-spin" : ""].join(" ")} />Refresh data
        </button>
      </div>

      {error ? (
        <section role="alert" className="rounded-xl border border-status-danger/40 bg-status-danger-soft p-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-status-danger" />
            <div className="min-w-0 flex-1">
              <h2 className="text-xs font-semibold text-status-danger">Overview data unavailable</h2>
              <p className="mt-1 text-xs leading-5 text-status-danger">{error}</p>
              <button type="button" onClick={() => { setLoading(true); setError(null); setRefreshKey((value) => value + 1); }} className="mt-2 text-[11px] font-semibold text-status-danger underline underline-offset-2">Try again</button>
            </div>
          </div>
        </section>
      ) : null}

      <section>
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Operator applications</h2>
            <p className="mt-1 text-[10px] text-muted-foreground">
              {loading ? "Loading status totals..." : (totalApplications?.toLocaleString("en-BD") ?? "0") + " total application records"}
            </p>
          </div>
          <Link href="/admin/operator-applications" className="text-[10px] font-semibold text-brand-teal hover:underline">View all applications</Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard label="Pending review" value={data?.pending ?? null} description="Awaiting admin action" icon={<Clock3 className="size-4" />} href="/admin/operator-applications?status=PENDING" loading={loading} />
          <MetricCard label="Approved" value={data?.approved ?? null} description="Approved operators" icon={<CheckCircle2 className="size-4" />} href="/admin/operator-applications?status=APPROVED" loading={loading} />
          <MetricCard label="Rejected" value={data?.rejected ?? null} description="Rejected applications" icon={<XCircle className="size-4" />} href="/admin/operator-applications?status=REJECTED" loading={loading} />
          <MetricCard label="Suspended" value={data?.suspended ?? null} description="Suspended operators" icon={<ShieldCheck className="size-4" />} href="/admin/operator-applications?status=SUSPENDED" loading={loading} />
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Location catalogue</h2>
            <p className="mt-1 text-[10px] text-muted-foreground">Shared terminals and stops used across the platform.</p>
          </div>
          <Link href="/admin/locations" className="text-[10px] font-semibold text-brand-teal hover:underline">Manage locations</Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <MetricCard label="Active locations" value={data?.activeLocations ?? null} description="Available in public search" icon={<MapPin className="size-4" />} href="/admin/locations?status=ACTIVE" loading={loading} />
          <MetricCard label="Inactive locations" value={data?.inactiveLocations ?? null} description="Hidden from public search" icon={<MapPin className="size-4" />} href="/admin/locations?status=INACTIVE" loading={loading} />
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex flex-col gap-2 border-b border-border px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Awaiting review</h2>
            <p className="mt-1 text-[10px] text-muted-foreground">The latest operator applications that still need a decision.</p>
          </div>
          <Link href="/admin/operator-applications?status=PENDING" className="inline-flex h-8 items-center justify-center gap-1.5 self-start rounded-lg border border-border px-3 text-[10px] font-semibold text-foreground transition hover:bg-muted">
            Review queue<ArrowRight className="size-3" />
          </Link>
        </div>
        {loading ? (
          <div className="space-y-3 p-4">{Array.from({ length: 3 }, (_, index) => <div key={index} className="flex animate-pulse items-center gap-3"><div className="size-9 rounded-lg bg-muted" /><div className="flex-1 space-y-2"><div className="h-3 w-40 rounded bg-muted" /><div className="h-2.5 w-28 rounded bg-muted" /></div><div className="h-5 w-16 rounded-full bg-muted" /></div>)}</div>
        ) : !data?.recentPending.length ? (
          <div className="px-4 py-10 text-center">
            <CheckCircle2 className="mx-auto size-6 text-status-success" />
            <p className="mt-2 text-xs font-semibold text-foreground">No pending applications</p>
            <p className="mt-1 text-[10px] text-muted-foreground">There are no operator applications waiting for review.</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {data.recentPending.map((application) => (
              <Link key={application.id} href={"/admin/operator-applications/" + application.id} className="flex flex-col gap-2 px-4 py-3.5 transition hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between">
                <span className="min-w-0">
                  <span className="block truncate text-xs font-semibold text-foreground">{application.companyName}</span>
                  <span className="mt-1 block text-[10px] text-muted-foreground">{application.registrationNumber} · {application.address.city}, {application.address.area}</span>
                </span>
                <span className="flex items-center justify-between gap-3 sm:justify-end">
                  <span className="text-[10px] text-muted-foreground">Submitted {formatDate(application.createdAt)}</span>
                  <StatusPill status={application.status} />
                  <ArrowRight className="size-3.5 text-muted-foreground" />
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <div className="rounded-xl border border-border bg-muted/40 p-4">
        <div className="flex items-start gap-3">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-card text-brand-teal"><Building2 className="size-4" /></span>
          <div>
            <h2 className="text-xs font-semibold text-foreground">Admin access and data scope</h2>
            <p className="mt-1 text-[10px] leading-5 text-muted-foreground">
              This overview only reports counts returned by the operator-application and location APIs. It does not represent passenger totals, revenue, trips, payments or platform-wide analytics.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
