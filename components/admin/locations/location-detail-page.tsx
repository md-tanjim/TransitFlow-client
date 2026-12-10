"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AlertCircle, ArrowLeft, CheckCircle2, LoaderCircle, MapPin, RotateCcw, ShieldAlert } from "lucide-react";
import { ApiError } from "@/lib/api-client";
import {
  deactivateAdminLocation, getAdminLocation, updateAdminLocation, type AdminLocation,
} from "@/lib/admin-api";
import LocationForm from "@/components/admin/locations/location-form";

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-BD", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export default function AdminLocationDetailPage() {
  const params = useParams<{ locationId: string }>();
  const locationId = params.locationId;
  const [location, setLocation] = useState<AdminLocation | null>(null);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const loading = loadedId !== locationId;
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [isChangingStatus, setIsChangingStatus] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    getAdminLocation(locationId, controller.signal)
      .then((loadedLocation) => {
        setLocation(loadedLocation);
        setError(null);
        setLoadedId(locationId);
      })
      .catch((requestError: unknown) => {
        if (requestError instanceof Error && requestError.name === "AbortError") return;
        setError(requestError instanceof Error ? requestError.message : "The location could not be loaded.");
        setLoadedId(locationId);
      });
    return () => controller.abort();
  }, [locationId]);

  async function reactivate() {
    if (!location || !window.confirm("Reactivate this location? It will become available in the active location catalogue.")) return;
    setIsChangingStatus(true);
    setMutationError(null);
    try {
      const updated = await updateAdminLocation(location.id, { status: "ACTIVE" });
      setLocation(updated);
    } catch (requestError) {
      setMutationError(requestError instanceof Error ? requestError.message : "The location could not be reactivated.");
    } finally {
      setIsChangingStatus(false);
    }
  }

  async function deactivate() {
    if (!location || !window.confirm("Deactivate this location? It will be removed from public trip search and cannot be selected for new route stops. Existing active routes may prevent this action.")) return;
    setIsChangingStatus(true);
    setMutationError(null);
    try {
      const updated = await deactivateAdminLocation(location.id);
      setLocation(updated);
    } catch (requestError) {
      setMutationError(requestError instanceof ApiError && requestError.status === 409
        ? requestError.message
        : requestError instanceof Error ? requestError.message : "The location could not be deactivated.");
    } finally {
      setIsChangingStatus(false);
    }
  }

  if (loading) {
    return <div className="space-y-4"><div className="h-4 w-28 animate-pulse rounded bg-muted" /><div className="h-8 w-64 animate-pulse rounded bg-muted" /><div className="h-64 animate-pulse rounded-xl bg-muted" /></div>;
  }

  if (error || !location) {
    return (
      <section className="rounded-xl border border-status-danger/40 bg-card px-5 py-12 text-center">
        <AlertCircle className="mx-auto size-7 text-status-danger" />
        <h1 className="mt-3 text-sm font-semibold text-foreground">Location unavailable</h1>
        <p className="mx-auto mt-1 max-w-lg text-xs leading-5 text-muted-foreground">{error || "This location could not be found."}</p>
        <Link href="/admin/locations" className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg border border-border px-4 text-xs font-semibold text-foreground hover:bg-muted"><ArrowLeft className="size-3.5" />Back to locations</Link>
      </section>
    );
  }

  const active = location.status === "ACTIVE";

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link href="/admin/locations" className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground transition hover:text-foreground"><ArrowLeft className="size-3.5" />All locations</Link>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">{location.name}</h1>
            <span className={["rounded-full px-2.5 py-1 text-[10px] font-semibold", active ? "bg-status-success-soft text-status-success" : "bg-muted text-muted-foreground"].join(" ")}>
              {active ? "Active" : "Inactive"}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">{location.slug} · {location.type === "BUS_TERMINAL" ? "Bus terminal" : "Bus stop"}</p>
        </div>
        {active ? (
          <button type="button" onClick={() => void deactivate()} disabled={isChangingStatus}
            className="inline-flex h-9 items-center justify-center gap-2 self-start rounded-lg border border-status-danger/40 px-3.5 text-xs font-semibold text-status-danger transition hover:bg-status-danger-soft disabled:opacity-60">
            {isChangingStatus ? <LoaderCircle className="size-3.5 animate-spin" /> : <ShieldAlert className="size-3.5" />}Deactivate
          </button>
        ) : (
          <button type="button" onClick={() => void reactivate()} disabled={isChangingStatus}
            className="inline-flex h-9 items-center justify-center gap-2 self-start rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60">
            {isChangingStatus ? <LoaderCircle className="size-3.5 animate-spin" /> : <RotateCcw className="size-3.5" />}Reactivate location
          </button>
        )}
      </div>

      {mutationError ? (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-status-danger/40 bg-status-danger-soft px-3.5 py-3 text-xs leading-5 text-status-danger">
          <AlertCircle className="mt-0.5 size-4 shrink-0" /><span>{mutationError}</span>
        </div>
      ) : null}

      {!active ? (
        <section className="rounded-xl border border-border bg-card p-5">
          <div className="flex items-start gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"><MapPin className="size-4" /></span>
            <div>
              <h2 className="text-sm font-semibold text-foreground">This location is inactive</h2>
              <p className="mt-1 max-w-2xl text-xs leading-5 text-muted-foreground">Inactive locations are excluded from the public location catalogue. Reactivate this record before editing its details.</p>
            </div>
          </div>
          <dl className="mt-5 grid gap-4 border-t border-border pt-4 sm:grid-cols-2 lg:grid-cols-3">
            <div><dt className="text-[10px] text-muted-foreground">Area</dt><dd className="mt-1 text-xs font-medium text-foreground">{location.city}, {location.district}, {location.division}</dd></div>
            <div><dt className="text-[10px] text-muted-foreground">Address</dt><dd className="mt-1 text-xs font-medium text-foreground">{location.address || "Not provided"}</dd></div>
            <div><dt className="text-[10px] text-muted-foreground">Last updated</dt><dd className="mt-1 text-xs font-medium text-foreground">{formatDate(location.updatedAt)}</dd></div>
          </dl>
        </section>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[10px] text-muted-foreground">
            <span className="inline-flex items-center gap-1"><CheckCircle2 className="size-3 text-status-success" />Active catalogue record</span>
            <span>Created {formatDate(location.createdAt)}</span>
            <span>Updated {formatDate(location.updatedAt)}</span>
          </div>
          <LocationForm key={location.updatedAt} initialLocation={location} onSaved={setLocation} />
        </>
      )}
    </div>
  );
}
