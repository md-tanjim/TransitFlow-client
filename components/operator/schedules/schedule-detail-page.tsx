"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AlertCircle, ArrowLeft, CalendarClock, CheckCircle2, LoaderCircle, Play, ShieldAlert, X } from "lucide-react";

import ScheduleForm from "@/components/operator/schedules/schedule-form";
import { ApiError } from "@/lib/api-client";
import {
  generateScheduleTrips,
  getOperatorBus,
  getOperatorRoute,
  getOperatorSchedule,
  hasOperatorPermission,
  pauseOperatorSchedule,
  updateOperatorSchedule,
  type GenerateScheduleTripsResult,
  type OperatorBusSummary,
  type OperatorRouteSummary,
  type OperatorScheduleTemplate,
} from "@/lib/operator-api";
import { useOperatorMembership } from "@/components/operator/workspace/operator-membership-context";

function todayInDhaka() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function addDays(value: string, days: number) {
  const date = new Date(value + "T00:00:00.000Z");
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function dateSpan(start: string, end: string) {
  return Math.floor((new Date(end + "T00:00:00.000Z").getTime() - new Date(start + "T00:00:00.000Z").getTime()) / 86_400_000) + 1;
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Dhaka",
  }).format(new Date(value));
}

function formatStatus(status: OperatorScheduleTemplate["status"]) {
  return status === "ACTIVE" ? "Active" : status === "PAUSED" ? "Paused" : "Archived";
}

function StatusPill({ status }: { status: OperatorScheduleTemplate["status"] }) {
  const style = status === "ACTIVE"
    ? "bg-status-success-soft text-status-success"
    : status === "PAUSED"
      ? "bg-status-warning-soft text-status-warning"
      : "bg-muted text-muted-foreground";
  return <span className={"inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold " + style}>{formatStatus(status)}</span>;
}

function skipReason(reason: GenerateScheduleTripsResult["skipped"][number]["reason"]) {
  const labels = {
    WEEKDAY_NOT_SCHEDULED: "This weekday is not selected in the template.",
    OUTSIDE_EFFECTIVE_PERIOD: "This date is outside the template’s effective period.",
    ALREADY_EXISTS: "A trip already exists for this template and service date.",
    BUS_CONFLICT: "The selected bus has an overlapping trip or insufficient turnaround time.",
  };
  return labels[reason];
}

function formatId(value: string) {
  return value.slice(0, 8) + "…" + value.slice(-6);
}

export default function ScheduleDetailPage() {
  const params = useParams<{ templateId: string }>();
  const templateId = params.templateId;
  const membership = useOperatorMembership();
  const operatorId = membership?.operatorId;

  const [template, setTemplate] = useState<OperatorScheduleTemplate | null>(null);
  const [route, setRoute] = useState<OperatorRouteSummary | null>(null);
  const [bus, setBus] = useState<OperatorBusSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [confirmAction, setConfirmAction] = useState<"pause" | "archive" | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [generationOpen, setGenerationOpen] = useState(false);
  const [generationStart, setGenerationStart] = useState(todayInDhaka);
  const [generationEnd, setGenerationEnd] = useState(() => addDays(todayInDhaka(), 29));
  const [generating, setGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [generationResult, setGenerationResult] = useState<GenerateScheduleTripsResult | null>(null);

  useEffect(() => {
    if (!operatorId || !templateId) return;
    const controller = new AbortController();
    async function load() {
      try {
        const loaded = await getOperatorSchedule(operatorId!, templateId, controller.signal);
        if (controller.signal.aborted) return;
        setTemplate(loaded);
        const [routeResult, busResult] = await Promise.allSettled([
          getOperatorRoute(operatorId!, loaded.routeId, controller.signal),
          getOperatorBus(operatorId!, loaded.busId, controller.signal),
        ]);
        if (controller.signal.aborted) return;
        setRoute(routeResult.status === "fulfilled" ? routeResult.value : null);
        setBus(busResult.status === "fulfilled" ? busResult.value : null);
        setError(null);
      } catch (requestError) {
        if (controller.signal.aborted || requestError instanceof Error && requestError.name === "AbortError") return;
        setError(requestError instanceof ApiError && requestError.status === 404
          ? "This schedule template was not found in the selected operator workspace."
          : requestError instanceof Error ? requestError.message : "The schedule template could not be loaded.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [operatorId, templateId]);

  if (!membership) return <p className="text-xs text-muted-foreground">Verifying operator access…</p>;

  const basePath = "/operator/" + encodeURIComponent(membership.operatorId) + "/schedules";
  const canUpdate = hasOperatorPermission(membership.role, "schedule:update");
  const canPause = hasOperatorPermission(membership.role, "schedule:pause");
  const canGenerate = hasOperatorPermission(membership.role, "schedule:generate");

  async function runStatusAction() {
    if (!operatorId || !template || !confirmAction) return;
    setActionLoading(true);
    setActionError(null);
    try {
      const updated = confirmAction === "pause"
        ? await pauseOperatorSchedule(operatorId, template.id)
        : await updateOperatorSchedule(operatorId, template.id, { status: "ARCHIVED" });
      setTemplate(updated);
      setConfirmAction(null);
      setGenerationOpen(false);
      setGenerationResult(null);
    } catch (requestError) {
      setActionError(requestError instanceof Error ? requestError.message : "The schedule template status could not be changed.");
    } finally {
      setActionLoading(false);
    }
  }

  async function resumeTemplate() {
    if (!operatorId || !template) return;
    setActionLoading(true);
    setActionError(null);
    try {
      const updated = await updateOperatorSchedule(operatorId, template.id, { status: "ACTIVE" });
      setTemplate(updated);
    } catch (requestError) {
      setActionError(requestError instanceof Error ? requestError.message : "The schedule template could not be resumed.");
    } finally {
      setActionLoading(false);
    }
  }

  async function runGeneration() {
    if (!operatorId || !template) return;
    setGenerationError(null);
    setGenerationResult(null);

    if (!validDate(generationStart) || !validDate(generationEnd)) {
      setGenerationError("Enter valid calendar start and end dates.");
      return;
    }
    if (generationStart < todayInDhaka()) {
      setGenerationError("Trip generation starts today or later in Bangladesh time.");
      return;
    }
    if (generationEnd < generationStart) {
      setGenerationError("End date cannot be earlier than start date.");
      return;
    }
    const days = dateSpan(generationStart, generationEnd);
    if (days < 1 || days > 90) {
      setGenerationError("A generation request can cover up to 90 calendar days, inclusive.");
      return;
    }

    setGenerating(true);
    try {
      const result = await generateScheduleTrips(operatorId, template.id, {
        startDate: generationStart,
        endDate: generationEnd,
      });
      setGenerationResult(result);
    } catch (requestError) {
      setGenerationError(
        requestError instanceof ApiError && requestError.status === 409
          ? requestError.message
          : requestError instanceof Error ? requestError.message : "Trip generation could not be completed.",
      );
    } finally {
      setGenerating(false);
    }
  }

  if (loading) return <div className="space-y-4"><div className="h-4 w-28 animate-pulse rounded bg-muted" /><div className="h-8 w-72 animate-pulse rounded bg-muted" /><div className="h-44 animate-pulse rounded-xl bg-muted" /></div>;

  if (error || !template) {
    return (
      <section className="rounded-xl border border-status-danger/40 bg-card px-5 py-12 text-center">
        <AlertCircle className="mx-auto size-7 text-status-danger" />
        <h1 className="mt-3 text-sm font-semibold text-foreground">Schedule template unavailable</h1>
        <p role="alert" className="mx-auto mt-1 max-w-lg text-xs leading-5 text-muted-foreground">{error || "The requested template could not be found."}</p>
        <Link href={basePath} className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg border border-border px-4 text-xs font-semibold text-foreground hover:bg-muted"><ArrowLeft className="size-3.5" />Back to schedules</Link>
      </section>
    );
  }

  if (editing && canUpdate && template.status !== "ARCHIVED") {
    return <ScheduleForm key={template.updatedAt} operatorId={membership.operatorId} initialTemplate={template} onSaved={(updated) => { setTemplate(updated); setEditing(false); setActionError(null); }} onCancel={() => setEditing(false)} />;
  }

  const days = template.weekdays
    .slice()
    .sort((a, b) => a - b)
    .map((day) => ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][day])
    .filter(Boolean);

  return (
    <div className="space-y-5">
      <div>
        <Link href={basePath} className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground transition hover:text-foreground"><ArrowLeft className="size-3.5" />All schedules</Link>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-teal">Schedule template</p>
            <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-foreground">{template.name}</h1>
            <p className="mt-1.5 text-xs text-muted-foreground">{route ? route.name : "Route " + formatId(template.routeId)} · {bus ? bus.registrationNumber : "Bus " + formatId(template.busId)}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill status={template.status} />
            {template.status !== "ARCHIVED" && canUpdate ? <button type="button" onClick={() => { setEditing(true); setActionError(null); }} className="inline-flex h-9 items-center gap-2 rounded-lg border border-border px-3 text-xs font-semibold text-foreground transition hover:bg-muted">Edit template</button> : null}
            {template.status === "ACTIVE" && canPause ? <button type="button" onClick={() => { setConfirmAction("pause"); setActionError(null); }} className="inline-flex h-9 items-center gap-2 rounded-lg border border-status-warning/40 px-3 text-xs font-semibold text-status-warning transition hover:bg-status-warning-soft"><X className="size-3.5" />Pause</button> : null}
            {template.status === "PAUSED" && canUpdate ? <button type="button" disabled={actionLoading} onClick={resumeTemplate} className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60">{actionLoading ? <LoaderCircle className="size-3.5 animate-spin" /> : <Play className="size-3.5" />}Resume</button> : null}
            {template.status !== "ARCHIVED" && canUpdate ? <button type="button" onClick={() => { setConfirmAction("archive"); setActionError(null); }} className="inline-flex h-9 items-center gap-2 rounded-lg border border-status-danger/40 px-3 text-xs font-semibold text-status-danger transition hover:bg-status-danger-soft"><ShieldAlert className="size-3.5" />Archive</button> : null}
          </div>
        </div>
      </div>

      {confirmAction ? (
        <section className="rounded-xl border border-status-warning/40 bg-status-warning-soft/30 p-4">
          <h2 className="text-xs font-semibold text-foreground">{confirmAction === "pause" ? "Pause this schedule template?" : "Archive this schedule template permanently?"}</h2>
          <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
            {confirmAction === "pause"
              ? "A paused template cannot generate trips until it is resumed. Existing dated trips are not removed."
              : "Archiving is terminal: the template cannot be edited, resumed or used to generate more trips. Existing generated trips are not removed."}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" disabled={actionLoading} onClick={() => void runStatusAction()} className="inline-flex h-9 items-center gap-2 rounded-lg bg-status-danger px-3 text-xs font-semibold text-white disabled:opacity-60">{actionLoading ? <LoaderCircle className="size-3.5 animate-spin" /> : null}Confirm {confirmAction}</button>
            <button type="button" disabled={actionLoading} onClick={() => setConfirmAction(null)} className="inline-flex h-9 items-center rounded-lg border border-border px-3 text-xs font-semibold text-foreground hover:bg-muted">Keep current status</button>
          </div>
        </section>
      ) : null}

      {actionError ? <div role="alert" className="rounded-lg border border-status-danger/40 bg-status-danger-soft px-3 py-2.5 text-xs text-status-danger">{actionError}</div> : null}

      {template.status !== "ARCHIVED" ? (
        <section className="rounded-xl border border-border bg-background p-4">
          <div className="flex items-start gap-2.5">
            <CalendarClock className="mt-0.5 size-4 shrink-0 text-brand-teal" />
            <div><h2 className="text-xs font-semibold text-foreground">Recurring rule, not a dated departure</h2><p className="mt-1 text-[11px] leading-5 text-muted-foreground">This template defines when a bus should depart. It only creates actual dated Trips when generation succeeds. Generated Trips keep their own snapshots of route, bus, seat layout and fares.</p></div>
          </div>
        </section>
      ) : null}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <article className="rounded-xl border border-border bg-card p-4"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Departure time</p><p className="mt-2 text-2xl font-semibold tabular-nums text-foreground">{template.departureTime}</p><p className="mt-1 text-[10px] text-muted-foreground">Asia/Dhaka · UTC+06:00</p></article>
        <article className="rounded-xl border border-border bg-card p-4"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Days per week</p><p className="mt-2 text-2xl font-semibold tabular-nums text-foreground">{template.weekdays.length}<span className="text-sm font-normal text-muted-foreground"> / 7</span></p><p className="mt-1 text-[10px] text-muted-foreground">{days.map((day) => day.slice(0, 3)).join(", ")}</p></article>
        <article className="rounded-xl border border-border bg-card p-4"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Effective from</p><p className="mt-2 text-xl font-semibold tabular-nums text-foreground">{template.effectiveFrom}</p></article>
        <article className="rounded-xl border border-border bg-card p-4"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Effective until</p><p className="mt-2 text-xl font-semibold tabular-nums text-foreground">{template.effectiveUntil ?? "No end date"}</p></article>
      </section>

      <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-foreground">Assigned route and bus</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-border bg-background p-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Route</p><p className="mt-1 text-xs font-semibold text-foreground">{route?.name ?? "Unavailable route"}</p>{route ? <p className="mt-1 text-[10px] text-muted-foreground">{route.origin.name} → {route.destination.name} · {route.status}</p> : <p className="mt-1 break-all text-[10px] text-muted-foreground">{template.routeId}</p>}</div>
          <div className="rounded-lg border border-border bg-background p-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Bus</p><p className="mt-1 text-xs font-semibold text-foreground">{bus?.displayName || bus?.registrationNumber || "Unavailable bus"}</p>{bus ? <p className="mt-1 text-[10px] text-muted-foreground">{bus.registrationNumber} · {bus.status} · {bus.capacity} seats</p> : <p className="mt-1 break-all text-[10px] text-muted-foreground">{template.busId}</p>}</div>
        </div>
        {route?.status !== "ACTIVE" || bus?.status !== "ACTIVE" ? <p className="mt-3 rounded-lg border border-status-warning/40 bg-status-warning-soft/30 px-3 py-2 text-[10px] leading-5 text-muted-foreground">Trip generation requires the referenced route and bus to remain active. Update the template to another active resource or reactivate the current one before generating.</p> : null}
      </section>

      {template.status === "ACTIVE" && canGenerate ? (
        <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div><h2 className="text-sm font-semibold text-foreground">Generate dated trips</h2><p className="mt-1 text-[11px] leading-5 text-muted-foreground">Choose an inclusive future date range of up to 90 calendar days. Each scheduled weekday can produce one dated departure.</p></div>
            {!generationOpen ? <button type="button" onClick={() => { setGenerationOpen(true); setGenerationError(null); }} className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90"><Play className="size-3.5" />Generate trips</button> : null}
          </div>
          {generationOpen ? (
            <div className="mt-4 rounded-lg border border-border bg-background p-3.5 sm:p-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-medium text-foreground">Start date
                  <input type="date" min={todayInDhaka()} value={generationStart} onChange={(event) => setGenerationStart(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-brand-teal" disabled={generating} />
                </label>
                <label className="text-xs font-medium text-foreground">End date
                  <input type="date" min={generationStart || todayInDhaka()} value={generationEnd} onChange={(event) => setGenerationEnd(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-brand-teal" disabled={generating} />
                </label>
              </div>
              <p className="mt-2 text-[10px] text-muted-foreground">{generationStart && generationEnd && generationEnd >= generationStart ? dateSpan(generationStart, generationEnd) + " calendar days selected (maximum 90)." : "Select a valid date range."} All dates are interpreted in Asia/Dhaka.</p>
              {generationError ? <div role="alert" className="mt-3 rounded-lg border border-status-danger/40 bg-status-danger-soft px-3 py-2 text-xs text-status-danger">{generationError}</div> : null}
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => void runGeneration()} disabled={generating} className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-60">{generating ? <LoaderCircle className="size-3.5 animate-spin" /> : <Play className="size-3.5" />}Generate departures</button>
                <button type="button" onClick={() => { setGenerationOpen(false); setGenerationError(null); }} disabled={generating} className="inline-flex h-9 items-center rounded-lg border border-border px-3 text-xs font-semibold text-foreground hover:bg-muted">Close</button>
              </div>
            </div>
          ) : null}
          {generationResult ? (
            <div className="mt-4 rounded-lg border border-border bg-background p-3.5 sm:p-4">
              <div className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 size-4 text-status-success" /><div><h3 className="text-xs font-semibold text-foreground">Generation completed</h3><p className="mt-1 text-[10px] text-muted-foreground">{generationResult.startDate} through {generationResult.endDate} · {generationResult.summary.requestedDates} dates checked</p></div></div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <div className="rounded-lg border border-border p-3"><p className="text-[10px] text-muted-foreground">Created</p><p className="mt-1 text-xl font-semibold tabular-nums text-status-success">{generationResult.summary.created}</p></div>
                <div className="rounded-lg border border-border p-3"><p className="text-[10px] text-muted-foreground">Skipped</p><p className="mt-1 text-xl font-semibold tabular-nums text-foreground">{generationResult.summary.skipped}</p></div>
                <div className="rounded-lg border border-border p-3"><p className="text-[10px] text-muted-foreground">Requested</p><p className="mt-1 text-xl font-semibold tabular-nums text-foreground">{generationResult.summary.requestedDates}</p></div>
              </div>
              {generationResult.created.length ? <div className="mt-4"><h4 className="text-[11px] font-semibold text-foreground">Created trips</h4><div className="mt-2 max-h-48 space-y-1 overflow-auto">{generationResult.created.map((item) => <div key={item.tripId} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border px-2.5 py-2 text-[10px]"><span className="font-medium text-foreground">{item.serviceDate}</span><span className="font-mono text-muted-foreground">{item.tripId}</span></div>)}</div></div> : null}
              {generationResult.skipped.length ? <div className="mt-4"><h4 className="text-[11px] font-semibold text-foreground">Skipped dates</h4><div className="mt-2 max-h-64 space-y-2 overflow-auto">{generationResult.skipped.map((item) => <div key={item.serviceDate} className="rounded-md border border-border px-2.5 py-2"><p className="text-[10px] font-semibold text-foreground">{item.serviceDate} · {item.reason.replaceAll("_", " ")}</p><p className="mt-0.5 text-[10px] leading-4 text-muted-foreground">{skipReason(item.reason)}</p></div>)}</div></div> : <p className="mt-3 text-[10px] text-muted-foreground">Every requested date produced a trip.</p>}
            </div>
          ) : null}
        </section>
      ) : template.status !== "ACTIVE" ? (
        <section className="rounded-xl border border-border bg-muted/30 p-4"><h2 className="text-xs font-semibold text-foreground">Trip generation unavailable</h2><p className="mt-1 text-[11px] leading-5 text-muted-foreground">{template.status === "PAUSED" ? "Resume this template before generating trips." : "Archived templates cannot generate trips."}</p></section>
      ) : null}

      <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-foreground">Record information</h2>
        <div className="mt-3 grid gap-3 text-[11px] sm:grid-cols-2">
          <div><p className="text-muted-foreground">Created</p><p className="mt-1 text-foreground">{formatDateTime(template.createdAt)}</p></div>
          <div><p className="text-muted-foreground">Last updated</p><p className="mt-1 text-foreground">{formatDateTime(template.updatedAt)}</p></div>
          <div className="sm:col-span-2"><p className="text-muted-foreground">Template ID</p><p className="mt-1 break-all font-mono text-[10px] text-foreground">{template.id}</p></div>
        </div>
      </section>
    </div>
  );
}
