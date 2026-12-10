"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AlertCircle, ArrowLeft, Clock3, LoaderCircle, MapPin, Pencil, RotateCcw, ShieldAlert } from "lucide-react";

import RouteForm from "@/components/operator/routes/route-form";
import { ApiError } from "@/lib/api-client";
import { deactivateOperatorRoute, getOperatorRoute, hasOperatorPermission, updateOperatorRoute, type OperatorRouteSummary } from "@/lib/operator-api";
import { useOperatorMembership } from "@/components/operator/workspace/operator-membership-context";

function StatusPill({ status }: { status: OperatorRouteSummary["status"] }) {
  const style = status === "ACTIVE" ? "bg-status-success-soft text-status-success" : "bg-muted text-muted-foreground";
  return <span className={"inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold " + style}>{status === "ACTIVE" ? "Active" : "Inactive"}</span>;
}

function formatOffset(minutes: number) {
  if (minutes === 0) return "0m (route start)";
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return hours ? hours + "h " + String(remainder).padStart(2, "0") + "m" : remainder + "m";
}

function formatTaka(amountPaisa: number) {
  return new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT", minimumFractionDigits: 2 }).format(amountPaisa / 100);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-BD", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export default function RouteDetailPage() {
  const params = useParams<{ routeId: string }>();
  const routeId = params.routeId;
  const membership = useOperatorMembership();
  const operatorId = membership?.operatorId;

  const [route, setRoute] = useState<OperatorRouteSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [confirmAction, setConfirmAction] = useState<"deactivate" | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!operatorId || !routeId) return;
    const controller = new AbortController();
    getOperatorRoute(operatorId, routeId, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setRoute(result);
        setError(null);
      })
      .catch((requestError: unknown) => {
        if (controller.signal.aborted || requestError instanceof Error && requestError.name === "AbortError") return;
        setError(requestError instanceof ApiError && requestError.status === 404
          ? "This route was not found in the selected operator workspace."
          : requestError instanceof Error ? requestError.message : "The route could not be loaded.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [operatorId, routeId]);

  if (!membership) return <p className="text-xs text-muted-foreground">Verifying operator access…</p>;

  const listHref = "/operator/" + encodeURIComponent(membership.operatorId) + "/routes";
  const canUpdate = hasOperatorPermission(membership.role, "route:update");
  const canDeactivate = hasOperatorPermission(membership.role, "route:deactivate");

  async function runDeactivate() {
    if (!operatorId || !route) return;
    setActionLoading(true);
    setActionError(null);
    try {
      const updated = await deactivateOperatorRoute(operatorId, route.id);
      setRoute(updated);
      setConfirmAction(null);
    } catch (requestError) {
      setActionError(requestError instanceof Error ? requestError.message : "The route could not be deactivated.");
    } finally {
      setActionLoading(false);
    }
  }

  async function reactivate() {
    if (!operatorId || !route) return;
    setActionLoading(true);
    setActionError(null);
    try {
      const updated = await updateOperatorRoute(operatorId, route.id, { status: "ACTIVE" });
      setRoute(updated);
    } catch (requestError) {
      setActionError(requestError instanceof Error ? requestError.message : "The route could not be reactivated.");
    } finally {
      setActionLoading(false);
    }
  }

  if (loading) {
    return <div className="space-y-4"><div className="h-4 w-28 animate-pulse rounded bg-muted" /><div className="h-8 w-72 animate-pulse rounded bg-muted" /><div className="h-44 animate-pulse rounded-xl bg-muted" /></div>;
  }

  if (error || !route) {
    return (
      <section className="rounded-xl border border-status-danger/40 bg-card px-5 py-12 text-center">
        <AlertCircle className="mx-auto size-7 text-status-danger" />
        <h1 className="mt-3 text-sm font-semibold text-foreground">Route unavailable</h1>
        <p role="alert" className="mx-auto mt-1 max-w-lg text-xs leading-5 text-muted-foreground">{error || "The requested route could not be found."}</p>
        <Link href={listHref} className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg border border-border px-4 text-xs font-semibold text-foreground hover:bg-muted"><ArrowLeft className="size-3.5" />Back to routes</Link>
      </section>
    );
  }

  if (editing && canUpdate && route.status === "ACTIVE") {
    return <RouteForm operatorId={membership.operatorId} initialRoute={route} onSaved={(updated) => { setRoute(updated); setEditing(false); setActionError(null); }} />;
  }

  const fareAdjustments = Object.entries(route.seatCategoryAdjustmentsPaisa).filter(([, amount]) => amount !== undefined);

  return (
    <div className="space-y-5">
      <div>
        <Link href={listHref} className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground transition hover:text-foreground"><ArrowLeft className="size-3.5" />All routes</Link>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-teal">Route details</p>
            <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-foreground">{route.name}</h1>
            <p className="mt-1.5 text-xs text-muted-foreground">{route.origin.name} → {route.destination.name}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill status={route.status} />
            {route.status === "ACTIVE" && canUpdate ? (
              <button type="button" onClick={() => { setEditing(true); setActionError(null); }} className="inline-flex h-9 items-center gap-2 rounded-lg border border-border px-3 text-xs font-semibold text-foreground transition hover:bg-muted"><Pencil className="size-3.5" />Edit route</button>
            ) : null}
            {route.status === "ACTIVE" && canDeactivate ? (
              <button type="button" onClick={() => { setConfirmAction("deactivate"); setActionError(null); }} className="inline-flex h-9 items-center gap-2 rounded-lg border border-status-danger/40 px-3 text-xs font-semibold text-status-danger transition hover:bg-status-danger-soft"><ShieldAlert className="size-3.5" />Deactivate</button>
            ) : null}
            {route.status === "INACTIVE" && canUpdate ? (
              <button type="button" disabled={actionLoading} onClick={reactivate} className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60">
                {actionLoading ? <LoaderCircle className="size-3.5 animate-spin" /> : <RotateCcw className="size-3.5" />}Reactivate
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {confirmAction === "deactivate" ? (
        <section className="rounded-xl border border-status-warning/40 bg-status-warning-soft/30 p-4">
          <h2 className="text-xs font-semibold text-foreground">Deactivate this route?</h2>
          <p className="mt-1 text-[11px] leading-5 text-muted-foreground">The route will remain in the operator’s records but will no longer be available as an active route for new operational work. Existing trips retain their saved snapshots.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" disabled={actionLoading} onClick={runDeactivate} className="inline-flex h-9 items-center gap-2 rounded-lg bg-status-danger px-3 text-xs font-semibold text-white disabled:opacity-60">{actionLoading ? <LoaderCircle className="size-3.5 animate-spin" /> : null}Confirm deactivation</button>
            <button type="button" disabled={actionLoading} onClick={() => setConfirmAction(null)} className="inline-flex h-9 items-center rounded-lg border border-border px-3 text-xs font-semibold text-foreground hover:bg-muted">Keep route active</button>
          </div>
        </section>
      ) : null}

      {actionError ? <div role="alert" className="rounded-lg border border-status-danger/40 bg-status-danger-soft px-3 py-2.5 text-xs text-status-danger">{actionError}</div> : null}
      {route.status === "INACTIVE" ? <div className="rounded-lg border border-status-warning/40 bg-status-warning-soft/30 px-3.5 py-3 text-xs leading-5 text-muted-foreground">This route is inactive. It must be reactivated before its details can be edited. Reactivation is subject to the backend’s active-location checks.</div> : null}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <article className="rounded-xl border border-border bg-card p-4"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Total stops</p><p className="mt-2 text-2xl font-semibold tabular-nums text-foreground">{route.stops.length}</p></article>
        <article className="rounded-xl border border-border bg-card p-4"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Estimated duration</p><p className="mt-2 text-2xl font-semibold tabular-nums text-foreground">{Math.floor(route.estimatedDurationMinutes / 60)}h {route.estimatedDurationMinutes % 60}m</p></article>
        <article className="rounded-xl border border-border bg-card p-4"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Distance</p><p className="mt-2 text-2xl font-semibold tabular-nums text-foreground">{route.distanceKm === undefined ? "—" : route.distanceKm + " km"}</p></article>
        <article className="rounded-xl border border-border bg-card p-4"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Enabled fares</p><p className="mt-2 text-2xl font-semibold tabular-nums text-foreground">{route.fares.filter((fare) => fare.enabled).length}<span className="text-sm font-normal text-muted-foreground"> / {route.fares.length}</span></p></article>
      </section>

      <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
        <div className="flex items-start gap-2"><MapPin className="mt-0.5 size-4 text-brand-teal" /><div><h2 className="text-sm font-semibold text-foreground">Stop sequence and timing</h2><p className="mt-1 text-[11px] text-muted-foreground">Offsets are measured from the route departure time.</p></div></div>
        <div className="mt-4 space-y-0">
          {route.stops.map((stop, index) => (
            <div key={stop.locationId} className="relative flex gap-3 pb-5 last:pb-0">
              {index !== route.stops.length - 1 ? <span className="absolute top-7 left-[13px] h-[calc(100%-14px)] w-px bg-border" /> : null}
              <span className="relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full border border-brand-teal/30 bg-brand-accent text-[10px] font-bold text-foreground">{stop.sequence}</span>
              <div className="min-w-0 flex-1 rounded-lg border border-border bg-background p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div><p className="text-xs font-semibold text-foreground">{stop.location.name}</p><p className="mt-0.5 text-[10px] text-muted-foreground">{stop.location.city}, {stop.location.district} · {stop.location.type === "BUS_TERMINAL" ? "Terminal" : "Bus stop"}</p></div>
                  <span className="text-[10px] text-muted-foreground">{index === 0 ? "Origin" : index === route.stops.length - 1 ? "Destination" : "Intermediate stop"}</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1"><Clock3 className="size-3" />Arrival: {formatOffset(stop.arrivalOffsetMinutes)}</span>
                  <span>Departure: {formatOffset(stop.departureOffsetMinutes)}</span>
                  <span>{stop.boardingAllowed ? "Boarding allowed" : "No boarding"}</span>
                  <span>{stop.droppingAllowed ? "Drop-off allowed" : "No drop-off"}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
        <div><h2 className="text-sm font-semibold text-foreground">Directional fare matrix</h2><p className="mt-1 text-[11px] text-muted-foreground">Fare amounts are stored as integer paisa and displayed here in BDT.</p></div>
        {route.fares.length === 0 ? <p className="mt-4 text-xs text-muted-foreground">No fare entries were returned for this route.</p> : (
          <div className="mt-4 overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead className="bg-muted/60 text-[10px] uppercase tracking-wide text-muted-foreground"><tr><th className="px-3 py-2.5 font-semibold">From</th><th className="px-3 py-2.5 font-semibold">To</th><th className="px-3 py-2.5 text-right font-semibold">Fare</th><th className="px-3 py-2.5 text-right font-semibold">Status</th></tr></thead>
              <tbody className="divide-y divide-border">
                {route.fares.map((fare) => {
                  const from = route.stops.find((stop) => stop.locationId === fare.fromLocationId);
                  const to = route.stops.find((stop) => stop.locationId === fare.toLocationId);
                  return <tr key={fare.fromLocationId + ":" + fare.toLocationId}><td className="px-3 py-2.5 font-medium text-foreground">{from?.location.name ?? "Unknown location"}</td><td className="px-3 py-2.5 text-foreground">{to?.location.name ?? "Unknown location"}</td><td className="px-3 py-2.5 text-right font-semibold tabular-nums text-foreground">{formatTaka(fare.amountPaisa)}</td><td className="px-3 py-2.5 text-right"><span className={fare.enabled ? "text-status-success" : "text-muted-foreground"}>{fare.enabled ? "Enabled" : "Disabled"}</span></td></tr>;
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-foreground">Seat-category adjustments</h2>
        {fareAdjustments.length ? <div className="mt-3 grid gap-3 sm:grid-cols-3">{fareAdjustments.map(([category, amount]) => <div key={category} className="rounded-lg border border-border bg-background p-3"><p className="text-[10px] font-semibold uppercase text-muted-foreground">{category}</p><p className="mt-1 text-sm font-semibold tabular-nums text-foreground">{formatTaka(amount ?? 0)}</p></div>)}</div> : <p className="mt-2 text-xs text-muted-foreground">No seat-category adjustments configured.</p>}
      </section>

      <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-foreground">Record information</h2>
        <div className="mt-3 grid gap-3 text-[11px] sm:grid-cols-2">
          <div><p className="text-muted-foreground">Created</p><p className="mt-1 text-foreground">{formatDate(route.createdAt)}</p></div>
          <div><p className="text-muted-foreground">Last updated</p><p className="mt-1 text-foreground">{formatDate(route.updatedAt)}</p></div>
          <div className="sm:col-span-2"><p className="text-muted-foreground">Route ID</p><p className="mt-1 break-all font-mono text-[10px] text-foreground">{route.id}</p></div>
        </div>
      </section>
    </div>
  );
}
