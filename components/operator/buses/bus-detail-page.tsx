"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AlertCircle, ArrowLeft, BusFront, CalendarClock, CheckCircle2, LoaderCircle, Pencil, RotateCcw, ShieldAlert } from "lucide-react";

import BusForm from "@/components/operator/buses/bus-form";
import SeatLayoutEditor from "@/components/operator/buses/seat-layout-editor";
import { ApiError } from "@/lib/api-client";
import {
  deactivateOperatorBus,
  getOperatorBus,
  hasOperatorPermission,
  updateOperatorBus,
  type OperatorBusSummary,
} from "@/lib/operator-api";
import { useOperatorMembership } from "@/components/operator/workspace/operator-membership-context";

function StatusPill({ status }: { status: OperatorBusSummary["status"] }) {
  const styles: Record<OperatorBusSummary["status"], string> = {
    ACTIVE: "bg-status-success-soft text-status-success",
    MAINTENANCE: "bg-status-warning-soft text-status-warning",
    INACTIVE: "bg-muted text-muted-foreground",
  };
  const labels = { ACTIVE: "Active", MAINTENANCE: "Maintenance", INACTIVE: "Inactive" };
  return <span className={"inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold " + styles[status]}>{labels[status]}</span>;
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-BD", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function vehicleLabel(type: OperatorBusSummary["vehicleType"]) {
  return type === "DOUBLE_DECKER" ? "Double decker" : type === "MINIBUS" ? "Minibus" : "Coach";
}

function serviceLabel(type: OperatorBusSummary["serviceType"]) {
  return type === "NON_AC" ? "Non-AC" : type === "MIXED" ? "Mixed" : "AC";
}

export default function BusDetailPage() {
  const params = useParams<{ operatorId: string; busId: string }>();
  const { operatorId, busId } = params;
  const membership = useOperatorMembership();
  const canEdit = membership ? hasOperatorPermission(membership.role, "bus:update") : false;
  const canDeactivate = membership ? hasOperatorPermission(membership.role, "bus:deactivate") : false;

  const [bus, setBus] = useState<OperatorBusSummary | null>(null);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const loading = loadedId !== busId;
  const [editing, setEditing] = useState(false);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [isChangingStatus, setIsChangingStatus] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    getOperatorBus(operatorId, busId, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setBus(result);
        setError(null);
        setLoadedId(busId);
        setEditing(false);
      })
      .catch((requestError: unknown) => {
        if (controller.signal.aborted || requestError instanceof Error && requestError.name === "AbortError") return;
        setError(
          requestError instanceof ApiError && requestError.status === 404
            ? "This bus does not exist in the selected operator workspace."
            : requestError instanceof Error
              ? requestError.message
              : "The bus could not be loaded.",
        );
        setLoadedId(busId);
      });
    return () => controller.abort();
  }, [operatorId, busId]);

  async function changeStatus(action: "deactivate" | "reactivate") {
    if (!bus) return;
    const confirmed = window.confirm(
      action === "deactivate"
        ? "Deactivate this bus? It will remain in the fleet history and its registration number will stay reserved."
        : "Reactivate this bus? It will become available for future fleet operations.",
    );
    if (!confirmed) return;

    setIsChangingStatus(true);
    setMutationError(null);
    try {
      const updated = action === "deactivate"
        ? await deactivateOperatorBus(operatorId, bus.id)
        : await updateOperatorBus(operatorId, bus.id, { status: "ACTIVE" });
      setBus(updated);
      setEditing(false);
    } catch (requestError) {
      setMutationError(
        requestError instanceof ApiError && requestError.status === 409
          ? requestError.message
          : requestError instanceof Error
            ? requestError.message
            : action === "deactivate"
              ? "The bus could not be deactivated."
              : "The bus could not be reactivated.",
      );
    } finally {
      setIsChangingStatus(false);
    }
  }

  if (loading) {
    return <div className="space-y-4"><div className="h-4 w-28 animate-pulse rounded bg-muted" /><div className="h-8 w-64 animate-pulse rounded bg-muted" /><div className="h-64 animate-pulse rounded-xl bg-muted" /></div>;
  }

  if (error || !bus) {
    return (
      <section className="rounded-xl border border-status-danger/40 bg-card px-5 py-12 text-center">
        <AlertCircle className="mx-auto size-7 text-status-danger" />
        <h1 className="mt-3 text-sm font-semibold text-foreground">Bus unavailable</h1>
        <p className="mx-auto mt-1 max-w-lg text-xs leading-5 text-muted-foreground">{error || "This bus could not be found."}</p>
        <Link href={"/operator/" + encodeURIComponent(operatorId) + "/buses"} className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg border border-border px-4 text-xs font-semibold text-foreground hover:bg-muted"><ArrowLeft className="size-3.5" />Back to buses</Link>
      </section>
    );
  }

  const isInactive = bus.status === "INACTIVE";
  const canManage = canEdit && !isInactive;
  const basePath = "/operator/" + encodeURIComponent(operatorId) + "/buses";

  if (editing && canManage) {
    return (
      <BusForm
        key={bus.updatedAt}
        operatorId={operatorId}
        initialBus={bus}
        onSaved={(updated) => { setBus(updated); setEditing(false); }}
        onCancel={() => setEditing(false)}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <Link href={basePath} className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground transition hover:text-foreground"><ArrowLeft className="size-3.5" />All buses</Link>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">{bus.displayName || bus.registrationNumber}</h1>
            <StatusPill status={bus.status} />
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">{bus.registrationNumber} · {vehicleLabel(bus.vehicleType)} · {serviceLabel(bus.serviceType)}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          {canManage ? (
            <>
              <button type="button" onClick={() => setEditing(true)} className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-border px-3.5 text-xs font-semibold text-foreground transition hover:bg-muted"><Pencil className="size-3.5" />Edit bus</button>
              {canDeactivate ? (
                <button type="button" onClick={() => void changeStatus("deactivate")} disabled={isChangingStatus} className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-status-danger/40 px-3.5 text-xs font-semibold text-status-danger transition hover:bg-status-danger-soft disabled:opacity-60">
                  {isChangingStatus ? <LoaderCircle className="size-3.5 animate-spin" /> : <ShieldAlert className="size-3.5" />}Deactivate
                </button>
              ) : null}
            </>
          ) : null}
          {isInactive && canEdit ? (
            <button type="button" onClick={() => void changeStatus("reactivate")} disabled={isChangingStatus} className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60">
              {isChangingStatus ? <LoaderCircle className="size-3.5 animate-spin" /> : <RotateCcw className="size-3.5" />}Reactivate
            </button>
          ) : null}
        </div>
      </div>

      {mutationError ? (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-status-danger/40 bg-status-danger-soft px-3.5 py-3 text-xs leading-5 text-status-danger"><AlertCircle className="mt-0.5 size-4 shrink-0" /><span>{mutationError}</span></div>
      ) : null}

      {isInactive ? (
        <section className="rounded-xl border border-border bg-muted/40 p-4">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <div>
              <h2 className="text-xs font-semibold text-foreground">This bus is inactive</h2>
              <p className="mt-1 text-[11px] leading-5 text-muted-foreground">The record is retained and its registration number remains reserved. Reactivate it before making changes. Existing trip assignment restrictions are enforced by the backend.</p>
            </div>
          </div>
        </section>
      ) : null}

      <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
        <div className="mb-4 flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-lg bg-brand-accent text-brand-accent-foreground"><BusFront className="size-4" /></span>
          <div><h2 className="text-sm font-semibold text-foreground">Vehicle information</h2><p className="mt-0.5 text-[10px] text-muted-foreground">Saved operator fleet record.</p></div>
        </div>
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div><dt className="text-[10px] text-muted-foreground">Registration number</dt><dd className="mt-1 text-xs font-semibold text-foreground">{bus.registrationNumber}</dd></div>
          <div><dt className="text-[10px] text-muted-foreground">Display name</dt><dd className="mt-1 text-xs font-semibold text-foreground">{bus.displayName || "Not provided"}</dd></div>
          <div><dt className="text-[10px] text-muted-foreground">Vehicle type</dt><dd className="mt-1 text-xs font-semibold text-foreground">{vehicleLabel(bus.vehicleType)}</dd></div>
          <div><dt className="text-[10px] text-muted-foreground">Service type</dt><dd className="mt-1 text-xs font-semibold text-foreground">{serviceLabel(bus.serviceType)}</dd></div>
          <div><dt className="text-[10px] text-muted-foreground">Capacity</dt><dd className="mt-1 text-xs font-semibold text-foreground">{bus.seatLayout.seats.length} seats</dd></div>
          <div><dt className="text-[10px] text-muted-foreground">Seat layout version</dt><dd className="mt-1 text-xs font-semibold text-foreground">v{bus.seatLayout.version}</dd></div>
          <div><dt className="text-[10px] text-muted-foreground">Created</dt><dd className="mt-1 text-xs font-medium text-foreground">{formatDate(bus.createdAt)}</dd></div>
          <div><dt className="text-[10px] text-muted-foreground">Last updated</dt><dd className="mt-1 text-xs font-medium text-foreground">{formatDate(bus.updatedAt)}</dd></div>
          <div><dt className="text-[10px] text-muted-foreground">Created by</dt><dd className="mt-1 truncate text-xs font-medium text-foreground">{bus.createdBy}</dd></div>
          <div className="sm:col-span-2 lg:col-span-3"><dt className="text-[10px] text-muted-foreground">Amenities</dt><dd className="mt-1 flex flex-wrap gap-1.5">{bus.amenities.length ? bus.amenities.map((item) => <span key={item} className="rounded-full bg-muted px-2.5 py-1 text-[10px] text-muted-foreground">{item}</span>) : <span className="text-xs text-muted-foreground">None listed</span>}</dd></div>
          <div className="sm:col-span-2 lg:col-span-3"><dt className="text-[10px] text-muted-foreground">Internal notes</dt><dd className="mt-1 whitespace-pre-wrap text-xs leading-5 text-foreground">{bus.notes || "No notes"}</dd></div>
        </dl>
      </section>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[10px] text-muted-foreground">
        <span className="inline-flex items-center gap-1"><CheckCircle2 className="size-3 text-status-success" />Seat capacity is derived from the saved seat layout</span>
        <span className="inline-flex items-center gap-1"><CalendarClock className="size-3" />Last updated {formatDate(bus.updatedAt)}</span>
      </div>
      <SeatLayoutEditor seats={bus.seatLayout.seats} readOnly />
    </div>
  );
}
