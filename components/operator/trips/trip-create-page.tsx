"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, ArrowLeft, LoaderCircle, Save } from "lucide-react";

import { ApiError } from "@/lib/api-client";
import { createOperatorTrip, hasOperatorPermission, type OperatorBusSummary, type OperatorRouteSummary } from "@/lib/operator-api";
import { useOperatorMembership } from "@/components/operator/workspace/operator-membership-context";
import { loadScheduleReferences, busOptionLabel, routeOptionLabel } from "@/components/operator/schedules/schedule-data";

const inputClass = "mt-1.5 h-10 w-full rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none transition focus:border-brand-teal focus:ring-2 focus:ring-brand-teal/15 disabled:opacity-60";
const labelClass = "text-xs font-medium text-foreground";
const sectionClass = "rounded-xl border border-border bg-card p-4 sm:p-5";

function todayInDhaka() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export default function TripCreatePage() {
  const membership = useOperatorMembership();
  const router = useRouter();
  const operatorId = membership?.operatorId;
  const [routes, setRoutes] = useState<OperatorRouteSummary[]>([]);
  const [buses, setBuses] = useState<OperatorBusSummary[]>([]);
  const [routeId, setRouteId] = useState("");
  const [busId, setBusId] = useState("");
  const [serviceDate, setServiceDate] = useState(todayInDhaka);
  const [departureTime, setDepartureTime] = useState("08:00");
  const [loadingReferences, setLoadingReferences] = useState(true);
  const [referenceError, setReferenceError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!operatorId) return;
    const controller = new AbortController();
    loadScheduleReferences(operatorId, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      setRoutes(result.routes);
      setBuses(result.buses);
      setRouteId(result.routes.find((item) => item.status === "ACTIVE")?.id ?? "");
      setBusId(result.buses.find((item) => item.status === "ACTIVE")?.id ?? "");
      setReferenceError(null);
    }).catch((requestError: unknown) => {
      if (!controller.signal.aborted) setReferenceError(requestError instanceof Error ? requestError.message : "Active routes and buses could not be loaded.");
    }).finally(() => {
      if (!controller.signal.aborted) setLoadingReferences(false);
    });
    return () => controller.abort();
  }, [operatorId]);

  const activeRoutes = routes.filter((item) => item.status === "ACTIVE");
  const activeBuses = buses.filter((item) => item.status === "ACTIVE");
  const basePath = operatorId ? "/operator/" + encodeURIComponent(operatorId) + "/trips" : "/operator";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!routeId || !busId || !activeRoutes.some((item) => item.id === routeId) || !activeBuses.some((item) => item.id === busId)) {
      setError("Choose an active route and active bus from this operator.");
      return;
    }
    if (!validDate(serviceDate)) {
      setError("Choose a valid service date.");
      return;
    }
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(departureTime)) {
      setError("Departure time must use 24-hour HH:mm format.");
      return;
    }

    setSaving(true);
    try {
      const created = await createOperatorTrip(operatorId!, {
        routeId,
        busId,
        serviceDate,
        departureAt: serviceDate + "T" + departureTime + ":00+06:00",
      });
      router.push(basePath + "/" + created.id);
      router.refresh();
    } catch (requestError) {
      setError(requestError instanceof ApiError
        ? requestError.status === 409
          ? "This bus has another non-cancelled trip that overlaps or does not meet the turnaround requirement. Choose another departure or bus."
          : requestError.message
        : requestError instanceof Error ? requestError.message : "The trip could not be created.");
    } finally {
      setSaving(false);
    }
  }

  if (!membership) return <p className="text-xs text-muted-foreground">Verifying operator access…</p>;
  if (!hasOperatorPermission(membership.role, "trip:create")) {
    return <section className="rounded-xl border border-border bg-card px-5 py-12 text-center"><h1 className="text-sm font-semibold text-foreground">Trip creation is restricted</h1><p className="mx-auto mt-1 max-w-md text-xs leading-5 text-muted-foreground">Your membership can view trips, but only an operator owner or manager can create or change them.</p><Link href={basePath} className="mt-4 inline-flex h-9 items-center rounded-lg border border-border px-4 text-xs font-semibold text-foreground hover:bg-muted">Back to trips</Link></section>;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div><Link href={basePath} className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"><ArrowLeft className="size-3.5" />Back to trips</Link><p className="mt-4 text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-teal">Manual departure</p><h1 className="mt-1.5 text-2xl font-bold tracking-tight text-foreground">Create trip</h1><p className="mt-1.5 text-xs leading-5 text-muted-foreground">Create one dated departure outside a recurring schedule template.</p></div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <section className={sectionClass}>
          <h2 className="text-sm font-semibold text-foreground">Trip assignment</h2>
          <p className="mt-1 text-[11px] leading-5 text-muted-foreground">Only active routes and buses belonging to this operator can be assigned.</p>
          {loadingReferences ? <div className="mt-4 h-20 animate-pulse rounded-lg bg-muted" /> : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className={labelClass}>Route<select required value={routeId} onChange={(event) => setRouteId(event.target.value)} disabled={saving || activeRoutes.length === 0} className={inputClass}><option value="">Select a route</option>{activeRoutes.map((route) => <option key={route.id} value={route.id}>{routeOptionLabel(route)}</option>)}</select>{activeRoutes.length === 0 ? <span className="mt-1 block text-[10px] text-status-warning">No active routes available.</span> : null}</label>
              <label className={labelClass}>Bus<select required value={busId} onChange={(event) => setBusId(event.target.value)} disabled={saving || activeBuses.length === 0} className={inputClass}><option value="">Select a bus</option>{activeBuses.map((bus) => <option key={bus.id} value={bus.id}>{busOptionLabel(bus)}</option>)}</select>{activeBuses.length === 0 ? <span className="mt-1 block text-[10px] text-status-warning">No active buses available.</span> : null}</label>
            </div>
          )}
          {referenceError ? <p className="mt-3 text-[11px] text-status-danger">{referenceError}</p> : null}
        </section>

        <section className={sectionClass}>
          <h2 className="text-sm font-semibold text-foreground">Departure</h2>
          <p className="mt-1 text-[11px] leading-5 text-muted-foreground">Bangladesh local time is applied explicitly as UTC+06:00. The service date must match the local departure date.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className={labelClass}>Service date<input required type="date" value={serviceDate} onChange={(event) => setServiceDate(event.target.value)} disabled={saving} className={inputClass} /></label>
            <label className={labelClass}>Departure time (Dhaka)<input required type="time" value={departureTime} onChange={(event) => setDepartureTime(event.target.value)} disabled={saving} className={inputClass} /></label>
          </div>
        </section>

        <section className="rounded-xl border border-status-info/30 bg-status-info-soft/30 p-4">
          <p className="text-xs font-semibold text-foreground">Important: trip details are snapshotted</p>
          <p className="mt-1 text-[11px] leading-5 text-muted-foreground">The selected route, bus, stops, seat layout and fares are copied into this trip when it is created. They cannot be edited later. The bus must also meet existing trip overlap and turnaround rules.</p>
        </section>

        {error ? <p role="alert" className="flex items-start gap-2 rounded-lg border border-status-danger/30 bg-status-danger-soft/40 px-3 py-2.5 text-xs text-status-danger"><AlertCircle className="mt-0.5 size-4 shrink-0" />{error}</p> : null}
        <div className="flex flex-wrap justify-end gap-2"><Link href={basePath} className="inline-flex h-10 items-center rounded-lg border border-border px-4 text-xs font-semibold text-muted-foreground hover:bg-muted">Cancel</Link><button type="submit" disabled={saving || loadingReferences || !activeRoutes.length || !activeBuses.length} className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50">{saving ? <LoaderCircle className="size-4 animate-spin" /> : <Save className="size-4" />}{saving ? "Creating…" : "Create trip"}</button></div>
      </form>
    </div>
  );
}
