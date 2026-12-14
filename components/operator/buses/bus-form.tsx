"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowLeft, LoaderCircle, Plus, Save } from "lucide-react";

import SeatLayoutEditor, { type BusSeat } from "@/components/operator/buses/seat-layout-editor";
import { ApiError } from "@/lib/api-client";
import { BUS_AMENITY_OPTIONS } from "@/lib/bus-amenities";
import {
  BUS_SEAT_BOTTOM_PADDING,
  BUS_SEAT_CANVAS_SIZE,
  BUS_SEAT_HEIGHT,
  BUS_SEAT_MAX_CANVAS_HEIGHT,
  BUS_SEAT_WIDTH,
  getAutoSeatPosition,
  normalizeBusSeatPositions,
} from "@/lib/operator-seat-layout";
import {
  createOperatorBus,
  updateOperatorBus,
  type BusAmenity,
  type OperatorBusSummary,
} from "@/lib/operator-api";

const inputClass = "mt-1.5 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-brand-teal focus:ring-2 focus:ring-brand-teal/15 disabled:opacity-60";
const labelClass = "text-xs font-medium text-foreground";
const sectionClass = "rounded-xl border border-border bg-card p-4 sm:p-5";

function createStarterSeats(): BusSeat[] {
  return Array.from({ length: 4 }, (_, index) => {
    const id = "A" + (index + 1);
    return {
      id,
      label: id,
      category: "STANDARD" as const,
      position: getAutoSeatPosition(index),
    };
  });
}

function validateSeats(seats: BusSeat[]): string | null {
  if (seats.length < 1 || seats.length > 120) return "A bus must have between 1 and 120 seats.";

  const ids = new Set<string>();
  const labels = new Set<string>();

  for (const [index, seat] of seats.entries()) {
    const id = seat.id.trim();
    const label = seat.label.trim();
    if (!id || id.length > 32 || !/^[A-Za-z0-9_-]+$/.test(id)) {
      return "Seat " + (index + 1) + ": ID must use 1–32 letters, numbers, underscores or hyphens.";
    }
    if (!label || label.length > 12) {
      return "Seat " + (index + 1) + ": label must contain 1–12 characters.";
    }
    if (ids.has(id.toLowerCase())) return "Seat IDs must be unique.";
    if (labels.has(label.toLowerCase())) return "Seat labels must be unique.";
    ids.add(id.toLowerCase());
    labels.add(label.toLowerCase());

    const { x, y, width, height } = seat.position;
    if (![x, y, width, height].every(Number.isInteger) || x < 0 || x >= BUS_SEAT_CANVAS_SIZE || y < 0 || width !== BUS_SEAT_WIDTH || height !== BUS_SEAT_HEIGHT) {
      return "Seat " + label + ": the automatically generated seat layout is invalid.";
    }
    if (x + width > BUS_SEAT_CANVAS_SIZE || y + height + BUS_SEAT_BOTTOM_PADDING > BUS_SEAT_MAX_CANVAS_HEIGHT) {
      return "Seat " + label + ": the automatically generated seat does not fit inside the layout.";
    }
    if (seat.level !== undefined && seat.level !== 2) {
      return "Seat " + label + ": only the upper deck needs an explicit level.";
    }
  }

  return null;
}

function seatPayload(seats: BusSeat[]) {
  return seats.map((seat) => ({
    id: seat.id.trim(),
    label: seat.label.trim(),
    category: seat.category,
    ...(seat.level !== undefined ? { level: seat.level } : {}),
  }));
}

export default function BusForm({
  operatorId,
  initialBus,
  onSaved,
  onCancel,
}: {
  operatorId: string;
  initialBus?: OperatorBusSummary;
  onSaved?: (bus: OperatorBusSummary) => void;
  onCancel?: () => void;
}) {
  const router = useRouter();
  const isEditing = Boolean(initialBus);
  const [registrationNumber, setRegistrationNumber] = useState(initialBus?.registrationNumber ?? "");
  const [displayName, setDisplayName] = useState(initialBus?.displayName ?? "");
  const [vehicleType, setVehicleType] = useState<OperatorBusSummary["vehicleType"]>(initialBus?.vehicleType ?? "COACH");
  const [serviceType, setServiceType] = useState<OperatorBusSummary["serviceType"]>(initialBus?.serviceType ?? "NON_AC");
  const [status, setStatus] = useState<"ACTIVE" | "MAINTENANCE">(initialBus?.status === "MAINTENANCE" ? "MAINTENANCE" : "ACTIVE");
  const [amenities, setAmenities] = useState<BusAmenity[]>(initialBus?.amenities ?? []);
  const [notes, setNotes] = useState(initialBus?.notes ?? "");
  const [seats, setSeats] = useState<BusSeat[]>(() =>
    normalizeBusSeatPositions(initialBus?.seatLayout.seats ?? createStarterSeats()),
  );
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const normalizedRegistration = registrationNumber.trim().replace(/\s+/g, " ").toUpperCase();
    if (normalizedRegistration.length < 3 || normalizedRegistration.length > 32 || !/^[A-Z0-9][A-Z0-9 .-]*$/.test(normalizedRegistration)) {
      setError("Registration number must be 3–32 characters and use letters, numbers, spaces, dots or hyphens.");
      return;
    }

    const cleanDisplayName = displayName.trim();
    if (cleanDisplayName.length > 80) {
      setError("Display name must be 80 characters or fewer.");
      return;
    }
    if (initialBus?.displayName && !cleanDisplayName) {
      setError("The current API cannot clear a saved display name. Restore the existing value or enter a replacement.");
      return;
    }

    const cleanNotes = notes.trim();
    if (cleanNotes.length > 500) {
      setError("Notes must be 500 characters or fewer.");
      return;
    }
    if (initialBus?.notes && !cleanNotes) {
      setError("The current API cannot clear saved notes. Restore the existing value or enter replacement notes.");
      return;
    }

    const seatError = validateSeats(seats);
    if (seatError) {
      setError(seatError);
      return;
    }

    const normalizedSeats = seatPayload(seats);
    const initialSeatDefinitions = initialBus?.seatLayout.seats.map((seat) => ({
      id: seat.id,
      label: seat.label,
      category: seat.category,
      ...(seat.level !== undefined ? { level: seat.level } : {}),
    }));
    const layoutChanged =
      !initialBus || JSON.stringify(normalizedSeats) !== JSON.stringify(initialSeatDefinitions);

    const basePayload = {
      registrationNumber: normalizedRegistration,
      ...(cleanDisplayName ? { displayName: cleanDisplayName } : {}),
      vehicleType,
      serviceType,
      amenities,
      ...(cleanNotes ? { notes: cleanNotes } : {}),
      ...(layoutChanged ? { seatLayout: { seats: normalizedSeats } } : {}),
      ...(initialBus && status !== initialBus.status ? { status } : {}),
    };

    setIsSaving(true);
    try {
      const saved = initialBus
        ? await updateOperatorBus(operatorId, initialBus.id, basePayload)
        : await createOperatorBus(operatorId, {
            registrationNumber: normalizedRegistration,
            ...(cleanDisplayName ? { displayName: cleanDisplayName } : {}),
            vehicleType,
            serviceType,
            amenities,
            ...(cleanNotes ? { notes: cleanNotes } : {}),
            seatLayout: { seats: normalizedSeats },
          });

      if (onSaved) {
        onSaved(saved);
      } else {
        router.push("/operator/" + encodeURIComponent(operatorId) + "/buses/" + saved.id);
      }
      router.refresh();
    } catch (requestError) {
      setError(
        requestError instanceof ApiError && requestError.status === 409
          ? requestError.message
          : requestError instanceof Error
            ? requestError.message
            : "The bus could not be saved. Please try again.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  const listHref = "/operator/" + encodeURIComponent(operatorId) + "/buses";
  const detailHref = initialBus ? listHref + "/" + initialBus.id : listHref;

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <Link href={detailHref} className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground transition hover:text-foreground">
          <ArrowLeft className="size-3.5" />{initialBus ? "Back to bus details" : "All buses"}
        </Link>
        <p className="mt-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-teal">Fleet management</p>
        <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-foreground">{isEditing ? "Edit bus" : "Add a bus"}</h1>
        <p className="mt-1.5 max-w-2xl text-xs leading-5 text-muted-foreground">
          {isEditing
            ? "Update this vehicle's fleet record and seat layout. Existing trip assignments use saved trip snapshots."
            : "Register a vehicle and define the seat identifiers, labels and categories used during passenger booking."}
        </p>
      </div>

      <section className={sectionClass}>
        <div className="mb-4">
          <h2 className="text-sm font-semibold text-foreground">Vehicle information</h2>
          <p className="mt-1 text-[11px] text-muted-foreground">Registration and service classification for this operator&apos;s fleet.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>Registration number <span className="text-status-danger">*</span>
            <input required minLength={3} maxLength={32} value={registrationNumber} onChange={(event) => setRegistrationNumber(event.target.value)} placeholder="e.g. DHAKA-METRO-BA-11-1234" className={inputClass} disabled={isSaving} />
          </label>
          <label className={labelClass}>Display name
            <input maxLength={80} value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="e.g. Green Line Coach" className={inputClass} disabled={isSaving} />
          </label>
          <label className={labelClass}>Vehicle type <span className="text-status-danger">*</span>
            <select value={vehicleType} onChange={(event) => setVehicleType(event.target.value as OperatorBusSummary["vehicleType"])} className={inputClass} disabled={isSaving}>
              <option value="COACH">Coach</option>
              <option value="MINIBUS">Minibus</option>
              <option value="DOUBLE_DECKER">Double decker</option>
            </select>
          </label>
          <label className={labelClass}>Service type <span className="text-status-danger">*</span>
            <select value={serviceType} onChange={(event) => setServiceType(event.target.value as OperatorBusSummary["serviceType"])} className={inputClass} disabled={isSaving}>
              <option value="AC">AC</option>
              <option value="NON_AC">Non-AC</option>
              <option value="MIXED">Mixed</option>
            </select>
          </label>
          {initialBus ? (
            <label className={labelClass}>Fleet status
              <select value={status} onChange={(event) => setStatus(event.target.value as "ACTIVE" | "MAINTENANCE")} className={inputClass} disabled={isSaving}>
                <option value="ACTIVE">Active</option>
                <option value="MAINTENANCE">Maintenance</option>
              </select>
            </label>
          ) : null}
          <div className={labelClass + (initialBus ? "" : " sm:col-span-2")}>
            <span>Amenities</span>
            <p className="mt-1 text-[10px] font-normal text-muted-foreground">Select the facilities available on this bus.</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {BUS_AMENITY_OPTIONS.map((option) => (
                <label key={option.value} className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground">
                  <input
                    type="checkbox"
                    checked={amenities.includes(option.value)}
                    onChange={(event) => {
                      setAmenities((current) =>
                        event.target.checked
                          ? [...current, option.value]
                          : current.filter((item) => item !== option.value),
                      );
                    }}
                    disabled={isSaving}
                    className="size-3.5 accent-primary"
                  />
                  {option.label}
                </label>
              ))}
            </div>
          </div>
          <label className={labelClass + " sm:col-span-2"}>Internal notes
            <textarea rows={3} maxLength={500} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Optional fleet notes" className="mt-1.5 w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-brand-teal focus:ring-2 focus:ring-brand-teal/15 disabled:opacity-60" disabled={isSaving} />
          </label>
        </div>
      </section>

      <fieldset disabled={isSaving} className="min-w-0">
        <SeatLayoutEditor seats={seats} onChange={setSeats} />
      </fieldset>

      {error ? (
        <div role="alert" className="rounded-lg border border-status-danger/40 bg-status-danger-soft px-3.5 py-3 text-xs leading-5 text-status-danger">{error}</div>
      ) : null}

      {initialBus?.displayName || initialBus?.notes ? (
        <p className="text-[10px] leading-5 text-muted-foreground">
          Note: the current bus update API does not support clearing existing optional display-name or notes fields. Leave their existing values in place or replace them.
        </p>
      ) : null}

      <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
        {onCancel ? (
          <button type="button" onClick={onCancel} disabled={isSaving} className="inline-flex h-10 items-center justify-center rounded-lg border border-border px-4 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-60">
            Cancel
          </button>
        ) : (
          <Link href={detailHref} className="inline-flex h-10 items-center justify-center rounded-lg border border-border px-4 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground">
            Cancel
          </Link>
        )}
        <button type="submit" disabled={isSaving} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60">
          {isSaving ? <LoaderCircle className="size-3.5 animate-spin" /> : isEditing ? <Save className="size-3.5" /> : <Plus className="size-3.5" />}
          {isSaving ? "Saving..." : isEditing ? "Save changes" : "Create bus"}
        </button>
      </div>
    </form>
  );
}
