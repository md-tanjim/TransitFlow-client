"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";

import type { OperatorBusSummary } from "@/lib/operator-api";
import {
  BUS_SEAT_CANVAS_SIZE,
  getAutoSeatCanvasHeight,
  getAutoSeatPosition,
  getNextBusSeatId,
  normalizeBusSeatPositions,
} from "@/lib/operator-seat-layout";

export type BusSeat = OperatorBusSummary["seatLayout"]["seats"][number];

const inputClass = "h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground outline-none transition focus:border-brand-teal focus:ring-2 focus:ring-brand-teal/15";
const labelClass = "block text-[10px] font-semibold text-muted-foreground";

export default function SeatLayoutEditor({
  seats,
  onChange,
  readOnly = false,
}: {
  seats: BusSeat[];
  onChange?: (nextSeats: BusSeat[]) => void;
  readOnly?: boolean;
}) {
  // Use the array index for selection because the editable seat ID is not stable.
  const [selectedIndex, setSelectedIndex] = useState(0);
  const selected = seats[selectedIndex] ?? seats[0];
  const canvasHeight = getAutoSeatCanvasHeight(seats.length);

  function updateSeat(patch: Partial<BusSeat>) {
    if (!selected || !onChange) return;

    onChange(
      seats.map((seat, index) => {
        if (index !== selectedIndex) return seat;

        const nextSeat = { ...seat, ...patch };
        if (patch.id !== undefined && seat.label === seat.id) {
          nextSeat.label = patch.id;
        }
        return nextSeat;
      }),
    );
  }

  function updateDeckLevel(value: string) {
    if (!selected || !onChange) return;

    const level = value ? (Number(value) as 2) : undefined;
    onChange(
      seats.map((seat, index) => {
        if (index !== selectedIndex) return seat;
        const nextSeat = { ...seat };
        if (level === 2) nextSeat.level = 2;
        else delete nextSeat.level;
        return nextSeat;
      }),
    );
  }

  function addSeat() {
    if (!onChange || seats.length >= 120) return;

    const id = getNextBusSeatId(selected?.id ?? seats.at(-1)?.id, seats);
    const seat: BusSeat = {
      id,
      label: id,
      category: "STANDARD",
      ...(selected?.level !== undefined ? { level: selected.level } : {}),
      position: getAutoSeatPosition(seats.length),
    };

    onChange(normalizeBusSeatPositions([...seats, seat]));
    setSelectedIndex(seats.length);
  }

  function removeSeat() {
    if (!selected || !onChange) return;

    const remaining = seats.filter((_, index) => index !== selectedIndex);
    onChange(normalizeBusSeatPositions(remaining));
    setSelectedIndex(Math.max(0, Math.min(selectedIndex, remaining.length - 1)));
  }

  return (
    <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Seat layout</h2>
          <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
            Seats are arranged automatically in a consistent grid. Set each seat&apos;s ID, label, category and deck level.
          </p>
        </div>
        <span className="rounded-full bg-muted px-2.5 py-1 text-[10px] font-semibold text-muted-foreground">
          {seats.length} / 120 seats
        </span>
      </div>

      <div className="mt-4 grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(260px,0.85fr)]">
        <div>
          <div
            className="relative mx-auto w-full max-w-[560px] overflow-hidden rounded-lg border border-border bg-muted/30"
            style={{ aspectRatio: String(BUS_SEAT_CANVAS_SIZE) + " / " + String(canvasHeight) }}
            aria-label="Automatically arranged 2+2 seat layout preview"
          >
            <div className="absolute inset-3 rounded-md border border-dashed border-border/80" />
            <div className="absolute top-4 left-1/2 -translate-x-1/2 rounded-full border border-border bg-card px-3 py-1 text-[9px] font-semibold uppercase tracking-widest text-muted-foreground">
              Front
            </div>
            {seats.map((seat, index) => {
              const active = selected === seat;
              return (
                <button
                  key={seat.id + "-" + index}
                  type="button"
                  disabled={readOnly}
                  onClick={() => setSelectedIndex(index)}
                  aria-label={"Select seat " + seat.label}
                  aria-pressed={active}
                  title={seat.id + " · " + seat.category}
                  className={[
                    "absolute flex min-w-0 items-center justify-center overflow-hidden rounded border text-[9px] font-semibold transition",
                    active
                      ? "z-10 border-brand-teal bg-brand-accent text-foreground ring-2 ring-brand-teal/30"
                      : "border-border bg-card text-muted-foreground",
                    readOnly ? "cursor-default" : "hover:border-brand-teal",
                  ].join(" ")}
                  style={{
                    left: (seat.position.x / BUS_SEAT_CANVAS_SIZE) * 100 + "%",
                    top: (seat.position.y / canvasHeight) * 100 + "%",
                    width: (seat.position.width / BUS_SEAT_CANVAS_SIZE) * 100 + "%",
                    height: (seat.position.height / canvasHeight) * 100 + "%",
                  }}
                >
                  <span className="truncate px-0.5">{seat.label}</span>
                </button>
              );
            })}
            {seats.length === 0 ? (
              <p className="absolute inset-x-5 top-1/2 -translate-y-1/2 text-center text-xs text-muted-foreground">
                Add seats to start building the layout.
              </p>
            ) : null}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-3 text-[10px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm border border-border bg-card" />
              Standard / premium / sleeper
            </span>
          </div>

          {!readOnly ? (
            <button
              type="button"
              onClick={addSeat}
              disabled={seats.length >= 120}
              className="mt-4 inline-flex h-9 items-center gap-2 rounded-md border border-border px-3 text-xs font-semibold text-foreground transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="size-3.5" />
              Add seat
            </button>
          ) : null}
        </div>

        <div className="min-w-0">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-xs font-semibold text-foreground">
                {readOnly ? "Seat definitions" : selected ? "Selected seat" : "No seat selected"}
              </h3>
              <p className="mt-1 text-[10px] text-muted-foreground">
                IDs and labels must be unique within this bus.
              </p>
            </div>
            {selected && !readOnly ? (
              <button
                type="button"
                onClick={removeSeat}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-status-danger/30 px-2.5 text-[10px] font-semibold text-status-danger transition hover:bg-status-danger-soft"
              >
                <Trash2 className="size-3" />
                Remove
              </button>
            ) : null}
          </div>

          {!readOnly && selected ? (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className={labelClass}>
                Seat ID
                <input
                  className={inputClass}
                  value={selected.id}
                  maxLength={32}
                  onChange={(event) => updateSeat({ id: event.target.value })}
                />
              </label>
              <label className={labelClass}>
                Seat label
                <input
                  className={inputClass}
                  value={selected.label}
                  maxLength={12}
                  onChange={(event) => updateSeat({ label: event.target.value })}
                />
              </label>
              <label className={labelClass}>
                Category
                <select
                  className={inputClass}
                  value={selected.category}
                  onChange={(event) =>
                    updateSeat({ category: event.target.value as BusSeat["category"] })
                  }
                >
                  <option value="STANDARD">Standard</option>
                  <option value="PREMIUM">Premium</option>
                  <option value="SLEEPER">Sleeper</option>
                </select>
              </label>
              <label className={labelClass}>
                Deck level
                <select
                  className={inputClass}
                  value={selected.level ?? ""}
                  onChange={(event) => updateDeckLevel(event.target.value)}
                >
                  <option value="">Level 1 (default)</option>
                  <option value="2">Level 2</option>
                </select>
              </label>
            </div>
          ) : null}

          {readOnly ? (
            <div className="mt-3 max-h-[420px] space-y-2 overflow-y-auto">
              {seats.map((seat, index) => (
                <div
                  key={seat.id + "-" + index}
                  className="flex items-center justify-between gap-3 rounded-md border border-border bg-background px-3 py-2"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold text-foreground">
                      {seat.label}
                    </span>
                    <span className="mt-0.5 block text-[10px] text-muted-foreground">
                      {seat.id} · {seat.category}
                    </span>
                  </span>
                  {seat.level ? (
                    <span className="shrink-0 text-[10px] text-muted-foreground">
                      Level {seat.level}
                    </span>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}

          {!selected && !readOnly ? (
            <p className="mt-4 rounded-md border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
              Add a seat, then select it in the canvas to edit its details.
            </p>
          ) : null}

          {readOnly && seats.length === 0 ? (
            <p className="mt-3 text-xs text-muted-foreground">No seat definitions were returned.</p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
