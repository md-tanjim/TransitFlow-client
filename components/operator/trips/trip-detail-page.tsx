"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AlertCircle, ArrowLeft, CheckCircle2, LoaderCircle, ShieldAlert, XCircle } from "lucide-react";

import { ApiError } from "@/lib/api-client";
import { cancelOperatorTrip, completeOperatorTrip, getOperatorTrip, hasOperatorPermission, type OperatorTrip } from "@/lib/operator-api";
import { useOperatorMembership } from "@/components/operator/workspace/operator-membership-context";

const inputClass = "mt-1.5 min-h-24 w-full rounded-lg border border-input bg-background px-3 py-2.5 text-xs text-foreground outline-none transition focus:border-brand-teal focus:ring-2 focus:ring-brand-teal/15";
function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-BD", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" }).format(new Date(value));
}
function formatMoney(paisa: number) {
  return new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT", maximumFractionDigits: 2 }).format(paisa / 100);
}
function StatusPill({ status }: { status: OperatorTrip["status"] }) {
  const style = status === "SCHEDULED" ? "bg-status-info-soft text-status-info" : status === "COMPLETED" ? "bg-status-success-soft text-status-success" : "bg-status-danger-soft text-status-danger";
  return <span className={"inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold " + style}>{status === "SCHEDULED" ? "Scheduled" : status === "COMPLETED" ? "Completed" : "Cancelled"}</span>;
}

export default function TripDetailPage() {
  const params = useParams<{ tripId: string }>();
  const tripId = params.tripId;
  const membership = useOperatorMembership();
  const operatorId = membership?.operatorId;
  const [trip, setTrip] = useState<OperatorTrip | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [confirmComplete, setConfirmComplete] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");

  useEffect(() => {
    if (!operatorId || !tripId) return;
    const controller = new AbortController();
    getOperatorTrip(operatorId, tripId, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      setTrip(result);
      setError(null);
    }).catch((requestError: unknown) => {
      if (controller.signal.aborted || requestError instanceof Error && requestError.name === "AbortError") return;
      setError(requestError instanceof ApiError && requestError.status === 404 ? "This trip was not found in the selected operator workspace." : requestError instanceof Error ? requestError.message : "Trip details could not be loaded.");
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [operatorId, tripId]);

  const basePath = operatorId ? "/operator/" + encodeURIComponent(operatorId) + "/trips" : "/operator";
  const canComplete = membership ? hasOperatorPermission(membership.role, "trip:update") : false;
  const canCancel = membership ? hasOperatorPermission(membership.role, "trip:cancel") : false;
  const stopBySequence = useMemo(() => new Map((trip?.stops ?? []).map((stop) => [stop.sequence, stop])), [trip]);
  const seatsByCategory = useMemo(() => {
    const seats = trip?.seatLayoutSnapshot.seats ?? [];
    return {
      total: seats.length,
      standard: seats.filter((seat) => seat.category === "STANDARD").length,
      premium: seats.filter((seat) => seat.category === "PREMIUM").length,
      sleeper: seats.filter((seat) => seat.category === "SLEEPER").length,
    };
  }, [trip]);

  async function handleComplete() {
    if (!operatorId || !trip || trip.status !== "SCHEDULED") return;
    setActionLoading(true); setActionError(null);
    try {
      const updated = await completeOperatorTrip(operatorId, trip.id);
      setTrip(updated); setConfirmComplete(false);
    } catch (requestError) {
      setActionError(requestError instanceof ApiError && requestError.status === 409 ? "The trip status changed before this action completed. Reload the trip and try again." : requestError instanceof Error ? requestError.message : "The trip could not be marked as completed.");
    } finally { setActionLoading(false); }
  }

  async function handleCancel() {
    if (!operatorId || !trip || trip.status !== "SCHEDULED") return;
    const reason = cancelReason.trim();
    if (reason.length < 3 || reason.length > 500) {
      setActionError("Cancellation reason must contain 3–500 characters.");
      return;
    }
    setActionLoading(true); setActionError(null);
    try {
      const updated = await cancelOperatorTrip(operatorId, trip.id, reason);
      setTrip(updated); setCancelOpen(false); setCancelReason("");
    } catch (requestError) {
      setActionError(requestError instanceof ApiError && requestError.status === 409 ? "The trip status changed before cancellation completed. Reload the trip and try again." : requestError instanceof Error ? requestError.message : "The trip could not be cancelled.");
    } finally { setActionLoading(false); }
  }

  if (loading) return <div className="mx-auto max-w-4xl animate-pulse space-y-4"><div className="h-4 w-28 rounded bg-muted" /><div className="h-28 rounded-xl bg-muted" /><div className="h-64 rounded-xl bg-muted" /></div>;
  if (error || !trip) return <section className="rounded-xl border border-status-danger/30 bg-card px-5 py-12 text-center"><AlertCircle className="mx-auto size-7 text-status-danger" /><h1 className="mt-3 text-sm font-semibold text-foreground">Trip unavailable</h1><p className="mx-auto mt-1 max-w-lg text-xs leading-5 text-muted-foreground">{error ?? "Trip details are unavailable."}</p><Link href={basePath} className="mt-4 inline-flex h-9 items-center rounded-lg border border-border px-4 text-xs font-semibold text-foreground">Back to trips</Link></section>;

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div><Link href={basePath} className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"><ArrowLeft className="size-3.5" />Back to trips</Link></div>
      <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-teal">Trip snapshot</p><h1 className="mt-1.5 text-xl font-bold tracking-tight text-foreground">{trip.routeNameSnapshot}</h1><p className="mt-1 text-xs text-muted-foreground">{trip.busRegistrationSnapshot} · {trip.scheduleTemplateId ? "Generated from schedule template" : "Manually created"}</p></div>
          <StatusPill status={trip.status} />
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-border bg-background p-3"><p className="text-[10px] font-medium text-muted-foreground">Service date</p><p className="mt-1 text-sm font-semibold text-foreground">{trip.serviceDate}</p><p className="mt-0.5 text-[10px] text-muted-foreground">Asia/Dhaka</p></div>
          <div className="rounded-lg border border-border bg-background p-3"><p className="text-[10px] font-medium text-muted-foreground">Departure</p><p className="mt-1 text-sm font-semibold text-foreground">{formatDateTime(trip.departureAt)}</p></div>
          <div className="rounded-lg border border-border bg-background p-3"><p className="text-[10px] font-medium text-muted-foreground">Arrival</p><p className="mt-1 text-sm font-semibold text-foreground">{formatDateTime(trip.arrivalAt)}</p></div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground"><span>Trip ID: {trip.id}</span><span>·</span><span>{trip.stops.length} stops</span><span>·</span><span>{seatsByCategory.total} seat snapshots</span></div>
      </section>

      {trip.status === "SCHEDULED" && (canComplete || canCancel) ? (
        <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
          <h2 className="text-sm font-semibold text-foreground">Trip operations</h2>
          <p className="mt-1 text-[11px] leading-5 text-muted-foreground">A scheduled trip can be marked completed or cancelled. These actions are terminal.</p>
          {!confirmComplete && !cancelOpen ? <div className="mt-4 flex flex-wrap gap-2">
            {canComplete ? <button type="button" onClick={() => { setConfirmComplete(true); setActionError(null); }} className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground"><CheckCircle2 className="size-3.5" />Mark completed</button> : null}
            {canCancel ? <button type="button" onClick={() => { setCancelOpen(true); setActionError(null); }} className="inline-flex h-9 items-center gap-2 rounded-lg border border-status-danger/40 px-3.5 text-xs font-semibold text-status-danger hover:bg-status-danger-soft/40"><XCircle className="size-3.5" />Cancel trip</button> : null}
          </div> : null}
          {confirmComplete ? <div className="mt-4 rounded-lg border border-status-success/30 bg-status-success-soft/30 p-3"><p className="text-xs font-semibold text-foreground">Mark this trip as completed?</p><p className="mt-1 text-[11px] text-muted-foreground">This changes the trip status to COMPLETED. The action cannot be reversed through this API.</p><div className="mt-3 flex flex-wrap gap-2"><button type="button" disabled={actionLoading} onClick={handleComplete} className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-50">{actionLoading ? <LoaderCircle className="size-3.5 animate-spin" /> : <CheckCircle2 className="size-3.5" />}Confirm completion</button><button type="button" disabled={actionLoading} onClick={() => setConfirmComplete(false)} className="h-9 rounded-lg border border-border px-3 text-xs font-medium text-muted-foreground">Keep scheduled</button></div></div> : null}
          {cancelOpen ? <div className="mt-4 rounded-lg border border-status-danger/30 bg-status-danger-soft/20 p-3"><label className="text-xs font-semibold text-foreground">Cancellation reason<textarea value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} maxLength={500} placeholder="Explain why this trip is being cancelled…" className={inputClass} /></label><p className="mt-1 text-right text-[10px] text-muted-foreground">{cancelReason.trim().length}/500 · Minimum 3 characters</p><div className="mt-3 flex flex-wrap gap-2"><button type="button" disabled={actionLoading || cancelReason.trim().length < 3} onClick={handleCancel} className="inline-flex h-9 items-center gap-2 rounded-lg bg-status-danger px-3 text-xs font-semibold text-white disabled:opacity-50">{actionLoading ? <LoaderCircle className="size-3.5 animate-spin" /> : <XCircle className="size-3.5" />}Confirm cancellation</button><button type="button" disabled={actionLoading} onClick={() => { setCancelOpen(false); setCancelReason(""); }} className="h-9 rounded-lg border border-border px-3 text-xs font-medium text-muted-foreground">Keep scheduled</button></div></div> : null}
          {actionError ? <p role="alert" className="mt-3 text-xs text-status-danger">{actionError}</p> : null}
        </section>
      ) : null}

      {trip.status === "CANCELLED" && trip.cancellationReason ? <section className="rounded-xl border border-status-danger/30 bg-status-danger-soft/20 p-4"><div className="flex items-center gap-2 text-xs font-semibold text-foreground"><ShieldAlert className="size-4 text-status-danger" />Cancellation reason</div><p className="mt-2 text-xs leading-5 text-muted-foreground">{trip.cancellationReason}</p></section> : null}
      {trip.status !== "SCHEDULED" ? <p className="rounded-lg border border-border bg-muted/40 px-3 py-2.5 text-[11px] text-muted-foreground">This trip is {trip.status.toLowerCase()}. No further status changes are available.</p> : null}

      <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-foreground">Route stop snapshots</h2>
        <p className="mt-1 text-[11px] text-muted-foreground">Names, order and local times below were copied when the trip was created.</p>
        <div className="mt-4 space-y-0">
          {trip.stops.map((stop, index) => <div key={stop.sequence} className="relative flex gap-3 pb-4 last:pb-0"><div className="flex w-5 shrink-0 flex-col items-center"><span className={"mt-0.5 size-2.5 rounded-full " + (index === 0 || index === trip.stops.length - 1 ? "bg-brand-teal" : "bg-muted-foreground/60")} />{index < trip.stops.length - 1 ? <span className="mt-1 w-px flex-1 bg-border" /> : null}</div><div className="min-w-0 flex-1 rounded-lg border border-border bg-background px-3 py-2.5"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-xs font-semibold text-foreground">{stop.sequence}. {stop.locationName}</p><p className="mt-0.5 text-[10px] text-muted-foreground">{stop.city}</p></div><div className="text-right text-[10px] tabular-nums text-muted-foreground"><p>Arrive {formatDateTime(stop.arrivalAt)}</p><p className="mt-0.5">Depart {formatDateTime(stop.departureAt)}</p></div></div><div className="mt-2 flex flex-wrap gap-1.5">{stop.boardingAllowed ? <span className="rounded bg-status-success-soft px-2 py-0.5 text-[9px] text-status-success">Boarding</span> : null}{stop.droppingAllowed ? <span className="rounded bg-status-info-soft px-2 py-0.5 text-[9px] text-status-info">Dropping</span> : null}{!stop.boardingAllowed && !stop.droppingAllowed ? <span className="text-[9px] text-muted-foreground">Pass-through stop</span> : null}</div></div></div>)}
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-border bg-card p-4 sm:p-5"><h2 className="text-sm font-semibold text-foreground">Seat layout snapshot</h2><p className="mt-1 text-[11px] text-muted-foreground">Immutable seat inventory captured for this departure.</p><div className="mt-4 grid grid-cols-3 gap-2"><div className="rounded-lg bg-background p-3"><p className="text-xl font-bold tabular-nums text-foreground">{seatsByCategory.total}</p><p className="text-[10px] text-muted-foreground">Total seats</p></div><div className="rounded-lg bg-background p-3"><p className="text-xl font-bold tabular-nums text-foreground">{seatsByCategory.standard}</p><p className="text-[10px] text-muted-foreground">Standard</p></div><div className="rounded-lg bg-background p-3"><p className="text-xl font-bold tabular-nums text-foreground">{seatsByCategory.premium + seatsByCategory.sleeper}</p><p className="text-[10px] text-muted-foreground">Premium / Sleeper</p></div></div><div className="mt-3 flex flex-wrap gap-1.5">{trip.seatLayoutSnapshot.seats.map((seat) => <span key={seat.id} title={seat.category} className="rounded border border-border bg-background px-2 py-1 text-[9px] font-medium text-muted-foreground">{seat.label}</span>)}</div></div>
        <div className="rounded-xl border border-border bg-card p-4 sm:p-5"><h2 className="text-sm font-semibold text-foreground">Fare snapshots</h2><p className="mt-1 text-[11px] text-muted-foreground">Directional fares copied from the route at trip creation.</p><div className="mt-3 overflow-x-auto"><table className="w-full text-left text-[10px]"><thead className="text-muted-foreground"><tr><th className="py-2 pr-2 font-semibold">Segment</th><th className="py-2 text-right font-semibold">Fare</th><th className="py-2 pl-2 text-right font-semibold">State</th></tr></thead><tbody className="divide-y divide-border">{trip.fareSnapshot.fares.map((fare, index) => { const from = stopBySequence.get(fare.fromSequence); const to = stopBySequence.get(fare.toSequence); return <tr key={index}><td className="py-2 pr-2 text-foreground">{from?.locationName ?? "Stop " + fare.fromSequence} → {to?.locationName ?? "Stop " + fare.toSequence}</td><td className="py-2 text-right font-medium tabular-nums text-foreground">{formatMoney(fare.amountPaisa)}</td><td className="py-2 pl-2 text-right text-muted-foreground">{fare.enabled ? "Enabled" : "Disabled"}</td></tr>; })}</tbody></table></div><div className="mt-3 border-t border-border pt-3"><p className="text-[10px] font-semibold text-muted-foreground">Seat-category adjustments</p><div className="mt-2 flex flex-wrap gap-2">{(["STANDARD", "PREMIUM", "SLEEPER"] as const).map((category) => <span key={category} className="rounded bg-muted px-2 py-1 text-[9px] text-muted-foreground">{category}: {formatMoney(trip.fareSnapshot.seatCategoryAdjustmentsPaisa[category] ?? 0)}</span>)}</div></div></div>
      </section>

      <section className="rounded-xl border border-border bg-card p-4 sm:p-5"><h2 className="text-sm font-semibold text-foreground">Record metadata</h2><div className="mt-3 grid gap-3 text-[10px] sm:grid-cols-2"><div><p className="text-muted-foreground">Created</p><p className="mt-1 font-medium text-foreground">{formatDateTime(trip.createdAt)}</p></div><div><p className="text-muted-foreground">Last updated</p><p className="mt-1 font-medium text-foreground">{formatDateTime(trip.updatedAt)}</p></div><div><p className="text-muted-foreground">Source</p><p className="mt-1 font-medium text-foreground">{trip.scheduleTemplateId ? "Schedule template " + trip.scheduleTemplateId : "Manual creation"}</p></div></div><p className="mt-4 border-t border-border pt-3 text-[10px] leading-5 text-muted-foreground">The trip’s route, bus assignment, departure/arrival times, stop list, seat layout and fares are immutable snapshots. This page does not offer editing for these fields.</p></section>
    </div>
  );
}
