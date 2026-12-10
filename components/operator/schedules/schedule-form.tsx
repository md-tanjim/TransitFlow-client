"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowLeft, LoaderCircle, Save } from "lucide-react";

import { ApiError } from "@/lib/api-client";
import {
  createOperatorSchedule,
  updateOperatorSchedule,
  type OperatorBusSummary,
  type OperatorRouteSummary,
  type OperatorScheduleTemplate,
} from "@/lib/operator-api";
import { busOptionLabel, loadScheduleReferences, routeOptionLabel } from "@/components/operator/schedules/schedule-data";

const WEEKDAYS = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
  { value: 7, label: "Sun" },
] as const;
const inputClass = "mt-1.5 h-10 w-full rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none transition placeholder:text-muted-foreground focus:border-brand-teal focus:ring-2 focus:ring-brand-teal/15 disabled:opacity-60";
const labelClass = "text-xs font-medium text-foreground";
const sectionClass = "rounded-xl border border-border bg-card p-4 sm:p-5";

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export default function ScheduleForm({
  operatorId,
  initialTemplate,
  onSaved,
  onCancel,
}: {
  operatorId: string;
  initialTemplate?: OperatorScheduleTemplate;
  onSaved?: (template: OperatorScheduleTemplate) => void;
  onCancel?: () => void;
}) {
  const router = useRouter();
  const isEditing = Boolean(initialTemplate);
  const [name, setName] = useState(initialTemplate?.name ?? "");
  const [routeId, setRouteId] = useState(initialTemplate?.routeId ?? "");
  const [busId, setBusId] = useState(initialTemplate?.busId ?? "");
  const [weekdays, setWeekdays] = useState<number[]>(initialTemplate?.weekdays ?? [1, 3, 5]);
  const [departureTime, setDepartureTime] = useState(initialTemplate?.departureTime ?? "08:00");
  const [effectiveFrom, setEffectiveFrom] = useState(initialTemplate?.effectiveFrom ?? "");
  const [effectiveUntil, setEffectiveUntil] = useState(initialTemplate?.effectiveUntil ?? "");
  const [routes, setRoutes] = useState<OperatorRouteSummary[]>([]);
  const [buses, setBuses] = useState<OperatorBusSummary[]>([]);
  const [loadingReferences, setLoadingReferences] = useState(true);
  const [referenceError, setReferenceError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    loadScheduleReferences(operatorId, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setRoutes(result.routes);
        setBuses(result.buses);
        setReferenceError(null);
      })
      .catch((requestError: unknown) => {
        if (controller.signal.aborted) return;
        setReferenceError(requestError instanceof Error ? requestError.message : "Active routes and buses could not be loaded.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingReferences(false);
      });
    return () => controller.abort();
  }, [operatorId]);

  const selectedRoute = routes.find((route) => route.id === routeId);
  const selectedBus = buses.find((bus) => bus.id === busId);
  const activeRoutes = useMemo(() => routes.filter((route) => route.status === "ACTIVE"), [routes]);
  const activeBuses = useMemo(() => buses.filter((bus) => bus.status === "ACTIVE"), [buses]);
  const routeOptions = selectedRoute && selectedRoute.status !== "ACTIVE"
    ? [...activeRoutes, selectedRoute]
    : activeRoutes;
  const busOptions = selectedBus && selectedBus.status !== "ACTIVE"
    ? [...activeBuses, selectedBus]
    : activeBuses;

  function toggleWeekday(day: number) {
    setWeekdays((current) => current.includes(day)
      ? current.filter((value) => value !== day)
      : [...current, day].sort((a, b) => a - b));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const cleanName = name.trim();
    if (cleanName.length < 2 || cleanName.length > 100) {
      setError("Schedule name must contain 2–100 characters.");
      return;
    }
    if (!weekdays.length || weekdays.some((day) => !Number.isInteger(day) || day < 1 || day > 7)) {
      setError("Select at least one valid weekday.");
      return;
    }
    if (!routeId || !busId) {
      setError("Choose both an active route and an active bus.");
      return;
    }
    if (!validDate(effectiveFrom)) {
      setError("Effective start must be a valid calendar date.");
      return;
    }
    if (effectiveUntil && !validDate(effectiveUntil)) {
      setError("Effective end must be a valid calendar date.");
      return;
    }
    if (effectiveUntil && effectiveUntil < effectiveFrom) {
      setError("Effective end date cannot be earlier than the start date.");
      return;
    }

    const routeChanged = Boolean(initialTemplate && routeId !== initialTemplate.routeId);
    const busChanged = Boolean(initialTemplate && busId !== initialTemplate.busId);
    if (!initialTemplate && (!selectedRoute || selectedRoute.status !== "ACTIVE" || !selectedBus || selectedBus.status !== "ACTIVE")) {
      setError("New schedule templates must use an active route and an active bus in this operator.");
      return;
    }
    if ((routeChanged || busChanged) && (
      !selectedRoute || selectedRoute.status !== "ACTIVE" ||
      !selectedBus || selectedBus.status !== "ACTIVE"
    )) {
      setError("When changing either assignment, both the linked route and bus must be active. Keep the existing pair unchanged or choose two active resources.");
      return;
    }

    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(departureTime)) {
      setError("Departure time must use 24-hour HH:mm format.");
      return;
    }

    const payload: Record<string, unknown> = {
      name: cleanName,
      weekdays,
      departureTime,
      effectiveFrom,
      ...(effectiveUntil ? { effectiveUntil } : {}),
    };

    if (initialTemplate) {
      if (routeChanged) payload.routeId = routeId;
      if (busChanged) payload.busId = busId;
      if (effectiveUntil !== (initialTemplate.effectiveUntil ?? "")) {
        payload.effectiveUntil = effectiveUntil || null;
      }
    } else {
      payload.routeId = routeId;
      payload.busId = busId;
    }

    setIsSaving(true);
    try {
      const saved = initialTemplate
        ? await updateOperatorSchedule(operatorId, initialTemplate.id, payload)
        : await createOperatorSchedule(operatorId, payload);
      if (onSaved) {
        onSaved(saved);
      } else {
        router.push("/operator/" + encodeURIComponent(operatorId) + "/schedules/" + saved.id);
      }
      router.refresh();
    } catch (requestError) {
      setError(
        requestError instanceof ApiError && requestError.status === 409
          ? requestError.message
          : requestError instanceof Error
            ? requestError.message
            : "The schedule template could not be saved. Please try again.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  const listHref = "/operator/" + encodeURIComponent(operatorId) + "/schedules";
  const backHref = initialTemplate ? listHref + "/" + initialTemplate.id : listHref;

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <Link href={backHref} className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground transition hover:text-foreground">
          <ArrowLeft className="size-3.5" />{initialTemplate ? "Back to schedule details" : "All schedules"}
        </Link>
        <p className="mt-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-teal">Recurring operations</p>
        <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-foreground">{isEditing ? "Edit schedule template" : "Create a schedule template"}</h1>
        <p className="mt-1.5 max-w-2xl text-xs leading-5 text-muted-foreground">
          A template is a recurring departure rule. It does not create bookable trips until you explicitly generate dated departures.
        </p>
      </div>

      <section className={sectionClass}>
        <div className="mb-4">
          <h2 className="text-sm font-semibold text-foreground">Template details</h2>
          <p className="mt-1 text-[11px] text-muted-foreground">The route and bus must belong to this operator and be active when first assigned.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass + " sm:col-span-2"}>Template name <span className="text-status-danger">*</span>
            <input required minLength={2} maxLength={100} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Dhaka to Chattogram · Daily Night" className={inputClass} disabled={isSaving} />
          </label>
          <label className={labelClass}>Route <span className="text-status-danger">*</span>
            <select required value={routeId} onChange={(event) => setRouteId(event.target.value)} className={inputClass} disabled={isSaving || loadingReferences || Boolean(referenceError)}>
              <option value="">Select an active route</option>
              {routeOptions.map((route) => <option key={route.id} value={route.id}>{routeOptionLabel(route)}{route.status !== "ACTIVE" ? " · currently inactive" : ""}</option>)}
            </select>
          </label>
          <label className={labelClass}>Bus <span className="text-status-danger">*</span>
            <select required value={busId} onChange={(event) => setBusId(event.target.value)} className={inputClass} disabled={isSaving || loadingReferences || Boolean(referenceError)}>
              <option value="">Select an active bus</option>
              {busOptions.map((bus) => <option key={bus.id} value={bus.id}>{busOptionLabel(bus)}</option>)}
            </select>
          </label>
          <label className={labelClass}>Departure time (Bangladesh time) <span className="text-status-danger">*</span>
            <input required type="time" value={departureTime} onChange={(event) => setDepartureTime(event.target.value)} className={inputClass} disabled={isSaving} />
            <span className="mt-1 block text-[10px] font-normal text-muted-foreground">Stored as local 24-hour HH:mm in Asia/Dhaka (UTC+06:00).</span>
          </label>
          <div className={labelClass}>
            <span>Timezone</span>
            <div className="mt-1.5 flex h-10 items-center rounded-lg border border-border bg-muted/40 px-3 text-xs font-medium text-foreground">Asia/Dhaka</div>
            <span className="mt-1 block text-[10px] font-normal text-muted-foreground">Fixed by the backend; it cannot be changed per template.</span>
          </div>
        </div>
      </section>

      <section className={sectionClass}>
        <div className="mb-4">
          <h2 className="text-sm font-semibold text-foreground">Weekly departure days</h2>
          <p className="mt-1 text-[11px] text-muted-foreground">Choose at least one ISO weekday. Monday = 1 and Sunday = 7.</p>
        </div>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
          {WEEKDAYS.map((day) => {
            const checked = weekdays.includes(day.value);
            return (
              <label key={day.value} className={"flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border px-2 text-xs font-semibold transition " + (checked ? "border-brand-teal bg-brand-accent text-foreground" : "border-border bg-background text-muted-foreground hover:bg-muted")}>
                <input type="checkbox" checked={checked} onChange={() => toggleWeekday(day.value)} disabled={isSaving} className="size-3.5 accent-[var(--brand-teal)]" />
                {day.label}
              </label>
            );
          })}
        </div>
        {!weekdays.length ? <p className="mt-2 text-[10px] text-status-danger">Select at least one day to continue.</p> : null}
      </section>

      <section className={sectionClass}>
        <div className="mb-4">
          <h2 className="text-sm font-semibold text-foreground">Effective period</h2>
          <p className="mt-1 text-[11px] leading-5 text-muted-foreground">The date range is inclusive. Generated trips outside this range are skipped. Leave the end date empty for no scheduled end date.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>Effective from <span className="text-status-danger">*</span>
            <input required type="date" value={effectiveFrom} onChange={(event) => setEffectiveFrom(event.target.value)} className={inputClass} disabled={isSaving} />
          </label>
          <label className={labelClass}>Effective until
            <input type="date" min={effectiveFrom || undefined} value={effectiveUntil} onChange={(event) => setEffectiveUntil(event.target.value)} className={inputClass} disabled={isSaving} />
            <span className="mt-1 block text-[10px] font-normal text-muted-foreground">Optional. Can be cleared later when editing.</span>
          </label>
        </div>
      </section>

      {loadingReferences ? <p role="status" className="text-xs text-muted-foreground">Loading this operator’s route and bus catalogue…</p> : null}
      {referenceError ? <div role="alert" className="rounded-lg border border-status-danger/40 bg-status-danger-soft px-3.5 py-3 text-xs leading-5 text-status-danger">{referenceError}</div> : null}
      {!loadingReferences && !referenceError && !activeRoutes.length ? <p className="rounded-lg border border-status-warning/40 bg-status-warning-soft/30 px-3 py-3 text-xs leading-5 text-muted-foreground">No active routes are available. Create or reactivate a route before creating a schedule template.</p> : null}
      {!loadingReferences && !referenceError && !activeBuses.length ? <p className="rounded-lg border border-status-warning/40 bg-status-warning-soft/30 px-3 py-3 text-xs leading-5 text-muted-foreground">No active buses are available. Add or reactivate a bus before creating a schedule template.</p> : null}
      {initialTemplate && initialTemplate.status !== "ACTIVE" ? <p className="text-[10px] leading-5 text-muted-foreground">This template is {initialTemplate.status.toLowerCase()}. Editing its recurrence is allowed, but only ACTIVE templates can generate trips. Archived templates cannot be edited.</p> : null}
      {error ? <div role="alert" className="rounded-lg border border-status-danger/40 bg-status-danger-soft px-3.5 py-3 text-xs leading-5 text-status-danger">{error}</div> : null}

      <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
        {onCancel ? (
          <button type="button" onClick={onCancel} disabled={isSaving} className="inline-flex h-10 items-center justify-center rounded-lg border border-border px-4 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-60">Cancel</button>
        ) : (
          <Link href={backHref} className="inline-flex h-10 items-center justify-center rounded-lg border border-border px-4 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground">Cancel</Link>
        )}
        <button type="submit" disabled={isSaving || loadingReferences || Boolean(referenceError)} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60">
          {isSaving ? <LoaderCircle className="size-3.5 animate-spin" /> : <Save className="size-3.5" />}
          {isSaving ? "Saving…" : isEditing ? "Save template changes" : "Create template"}
        </button>
      </div>
    </form>
  );
}
