"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Building2, BusFront, CalendarDays, ClipboardList, Route as RouteIcon, Ticket } from "lucide-react";

import {
  listOperatorBookings,
  listOperatorBuses,
  listOperatorRoutes,
  listOperatorSchedules,
  listOperatorTrips,
} from "@/lib/operator-api";
import { useOperatorMembership } from "@/components/operator/workspace/operator-membership-context";

type MetricKey = "buses" | "routes" | "schedules" | "trips" | "bookings";
type MetricCounts = Record<MetricKey, number | null>;

const metricDetails: Array<{
  key: MetricKey;
  label: string;
  description: string;
  icon: typeof BusFront;
}> = [
  { key: "buses", label: "Buses", description: "Fleet records", icon: BusFront },
  { key: "routes", label: "Routes", description: "Configured routes", icon: RouteIcon },
  { key: "schedules", label: "Schedules", description: "Schedule templates", icon: CalendarDays },
  { key: "trips", label: "Trips", description: "Generated and manual trips", icon: ClipboardList },
  { key: "bookings", label: "Bookings", description: "Online and counter bookings", icon: Ticket },
];

function roleDescription(role: NonNullable<ReturnType<typeof useOperatorMembership>>["role"]) {
  switch (role) {
    case "OPERATOR_OWNER":
      return "You have owner-level access to this operator workspace.";
    case "OPERATOR_MANAGER":
      return "You can manage day-to-day operator operations in this workspace.";
    case "COUNTER_AGENT":
      return "You can view operational information and create counter booking holds.";
  }
}

export default function OperatorDashboard() {
  const membership = useOperatorMembership();
  const [counts, setCounts] = useState<MetricCounts | null>(null);
  const [failedMetrics, setFailedMetrics] = useState<MetricKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [retryKey, setRetryKey] = useState(0);

  const operatorId = membership?.operatorId;

  useEffect(() => {
    if (!operatorId) return;
    const activeOperatorId = operatorId;

    const controller = new AbortController();

    async function loadMetrics() {
      const results = await Promise.allSettled([
        listOperatorBuses(activeOperatorId, { page: 1, limit: 1 }, controller.signal),
        listOperatorRoutes(activeOperatorId, { page: 1, limit: 1 }, controller.signal),
        listOperatorSchedules(activeOperatorId, { page: 1, limit: 1 }, controller.signal),
        listOperatorTrips(activeOperatorId, { page: 1, limit: 1 }, controller.signal),
        listOperatorBookings(activeOperatorId, { page: 1, limit: 1 }, controller.signal),
      ]);

      if (controller.signal.aborted) return;

      const keys: MetricKey[] = ["buses", "routes", "schedules", "trips", "bookings"];
      const nextCounts: MetricCounts = {
        buses: results[0].status === "fulfilled" ? results[0].value.pagination.total : null,
        routes: results[1].status === "fulfilled" ? results[1].value.pagination.total : null,
        schedules: results[2].status === "fulfilled" ? results[2].value.pagination.total : null,
        trips: results[3].status === "fulfilled" ? results[3].value.pagination.total : null,
        bookings: results[4].status === "fulfilled" ? results[4].value.pagination.total : null,
      };

      setCounts(nextCounts);
      setFailedMetrics(keys.filter((key) => nextCounts[key] === null));
      setLoading(false);
    }

    void loadMetrics().catch(() => {
      if (controller.signal.aborted) return;
      setFailedMetrics(["buses", "routes", "schedules", "trips", "bookings"]);
      setCounts({ buses: null, routes: null, schedules: null, trips: null, bookings: null });
      setLoading(false);
    });

    return () => controller.abort();
  }, [operatorId, retryKey]);

  if (!membership) {
    return (
      <section>
        <h1 className="text-xl font-semibold text-foreground">Workspace overview</h1>
        <p className="mt-2 text-sm text-muted-foreground">Workspace membership is being verified.</p>
      </section>
    );
  }

  const statusClass =
    membership.operator.status === "APPROVED"
      ? "bg-status-success-soft text-status-success"
      : membership.operator.status === "SUSPENDED"
        ? "bg-status-danger-soft text-status-danger"
        : "bg-muted text-muted-foreground";

  return (
    <div>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-teal">
            Operator workspace
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
            {membership.operator.companyName}
          </h1>
          <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Building2 className="size-3.5" />
            {membership.operator.area}, {membership.operator.city}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className={"rounded-full px-3 py-1.5 text-[10px] font-semibold " + statusClass}>
            {membership.operator.status}
          </span>
          <span className="rounded-full bg-muted px-3 py-1.5 text-[10px] font-semibold text-muted-foreground">
            {membership.role.replaceAll("_", " ")}
          </span>
        </div>
      </div>

      <div className="mt-6 rounded-lg border border-border bg-background p-4">
        <p className="text-xs leading-5 text-muted-foreground">{roleDescription(membership.role)}</p>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Registration no. {membership.operator.registrationNumber}
        </p>
      </div>

      <div className="mt-8 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Operational overview</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Current record totals for this operator.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            setCounts(null);
            setFailedMetrics([]);
            setRetryKey((value) => value + 1);
          }}
          disabled={loading}
          className="inline-flex h-8 items-center rounded-md border border-border px-3 text-[11px] font-semibold text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
        >
          Refresh totals
        </button>
      </div>

      {failedMetrics.length > 0 && !loading ? (
        <p role="status" className="mt-3 rounded-md border border-status-warning/30 bg-status-warning-soft/30 px-3 py-2 text-xs text-muted-foreground">
          Some totals could not be loaded. You can refresh to try again.
        </p>
      ) : null}

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {metricDetails.map((metric) => {
          const Icon = metric.icon;
          const value = counts?.[metric.key];
          return (
            <article key={metric.key} className="rounded-lg border border-border bg-card p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="flex size-9 items-center justify-center rounded-lg bg-brand-accent text-foreground">
                  <Icon className="size-4" />
                </span>
                <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                  Total
                </span>
              </div>
              <p className="mt-4 text-2xl font-semibold tabular-nums text-foreground">
                {loading ? <span className="inline-block h-7 w-12 animate-pulse rounded bg-muted align-middle" /> : value === null || value === undefined ? "—" : value.toLocaleString()}
              </p>
              <h3 className="mt-1 text-xs font-semibold text-foreground">{metric.label}</h3>
              <p className="mt-1 text-[11px] text-muted-foreground">{metric.description}</p>
              {value === null && !loading ? (
                <p className="mt-2 text-[10px] text-status-warning">Unavailable</p>
              ) : null}
            </article>
          );
        })}
      </div>

      <div className="mt-8 rounded-lg border border-dashed border-border p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-foreground">Operational setup</h2>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">
          Maintain the company fleet, ordered routes and recurring departure schedules, then review generated departures, create individual trips and manage online or counter booking holds. Team administration will follow in a later stage.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href={"/operator/" + encodeURIComponent(membership.operatorId) + "/buses"} className="inline-flex h-9 items-center gap-2 rounded-md border border-border bg-card px-3 text-xs font-semibold text-foreground transition hover:bg-muted">
            {membership.role === "COUNTER_AGENT" ? "View buses" : "Manage buses"}
          </Link>
          <Link href={"/operator/" + encodeURIComponent(membership.operatorId) + "/routes"} className="inline-flex h-9 items-center gap-2 rounded-md border border-border bg-card px-3 text-xs font-semibold text-foreground transition hover:bg-muted">
            {membership.role === "COUNTER_AGENT" ? "View routes" : "Manage routes"}
          </Link>
          <Link href={"/operator/" + encodeURIComponent(membership.operatorId) + "/schedules"} className="inline-flex h-9 items-center gap-2 rounded-md border border-border bg-card px-3 text-xs font-semibold text-foreground transition hover:bg-muted">
            {membership.role === "COUNTER_AGENT" ? "View schedules" : "Manage schedules"}
          </Link>
          <Link href={"/operator/" + encodeURIComponent(membership.operatorId) + "/trips"} className="inline-flex h-9 items-center gap-2 rounded-md border border-border bg-card px-3 text-xs font-semibold text-foreground transition hover:bg-muted">
            {membership.role === "COUNTER_AGENT" ? "View trips" : "Manage trips"}
          </Link>
          <Link href={"/operator/" + encodeURIComponent(membership.operatorId) + "/bookings"} className="inline-flex h-9 items-center gap-2 rounded-md border border-border bg-card px-3 text-xs font-semibold text-foreground transition hover:bg-muted">
            View bookings
          </Link>
          <Link href={"/operator/" + encodeURIComponent(membership.operatorId) + "/bookings/new"} className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90">
            Create counter booking
          </Link>
          {membership.role === "OPERATOR_OWNER" ? (
            <>
              <Link href={"/operator/" + encodeURIComponent(membership.operatorId) + "/team"} className="inline-flex h-9 items-center gap-2 rounded-md border border-border bg-card px-3 text-xs font-semibold text-foreground transition hover:bg-muted">
                Manage team
              </Link>
              <Link href={"/operator/" + encodeURIComponent(membership.operatorId) + "/invitations"} className="inline-flex h-9 items-center gap-2 rounded-md border border-border bg-card px-3 text-xs font-semibold text-foreground transition hover:bg-muted">
                Manage invitations
              </Link>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
