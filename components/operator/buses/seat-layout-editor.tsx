"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";

import type { OperatorBusSummary } from "@/lib/operator-api";

export type BusSeat = OperatorBusSummary["seatLayout"]["seats"][number];

const inputClass = "h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground outline-none transition focus:border-brand-teal focus:ring-2 focus:ring-brand-teal/15";
const labelClass = "block text-[10px] font-semibold text-muted-foreground";

function nextSeat(index: number, existing: BusSeat[]): BusSeat {
  let number = index + 1;
  let id = "S" + number;
  while (existing.some((seat) => seat.id.toLowerCase() === id.toLowerCase())) {
    number += 1;
    id = "S" + number;
  }

  const column = index % 10;
  const row = Math.floor(index / 10);
  return {
    id,
    label: String(number),
    category: "STANDARD",
    position: {
      x: 20 + column * 98,
      y: 20 + row * 80,
      width: 75,
      height: 55,
    },
  };
}

export default function SeatLayoutEditor({
  seats,
  onChange,
  readOnly = false,
}: {
  seats: BusSeat[];
  onChange?: (nextSeats: BusSeat[]) => void;
  readOnly?: boolean;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = seats.find((seat) => seat.id === selectedId) ?? seats[0];

  function updateSeat(patch: Partial<BusSeat>) {
    if (!selected || !onChange) return;
    if (patch.id) setSelectedId(patch.id);
    onChange(seats.map((seat) => seat.id === selected.id ? { ...seat, ...patch } : seat));
  }

  function updatePosition(patch: Partial<BusSeat["position"]>) {
    if (!selected || !onChange) return;
    onChange(seats.map((seat) => seat.id === selected.id
      ? { ...seat, position: { ...seat.position, ...patch } }
      : seat));
  }

  function addSeat() {
    if (!onChange || seats.length >= 120) return;
    const seat = nextSeat(seats.length, seats);
    onChange([...seats, seat]);
    setSelectedId(seat.id);
  }

  function removeSeat() {
    if (!selected || !onChange) return;
    const remaining = seats.filter((seat) => seat.id !== selected.id);
    onChange(remaining);
    setSelectedId(remaining[0]?.id ?? null);
  }

  return (
    <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Seat layout</h2>
          <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
            Arrange stable seat IDs on a 1000 × 1000 canvas. Seat positions and labels are used by later booking and seat-selection flows.
          </p>
        </div>
        <span className="rounded-full bg-muted px-2.5 py-1 text-[10px] font-semibold text-muted-foreground">
          {seats.length} / 120 seats
        </span>
      </div>

      <div className="mt-4 grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(260px,0.85fr)]">
        <div>
          <div className="relative mx-auto aspect-square w-full max-w-[560px] overflow-hidden rounded-lg border border-border bg-muted/30"
            aria-label="Seat layout preview">
            <div className="absolute inset-3 rounded-md border border-dashed border-border/80" />
            <div className="absolute top-4 left-1/2 -translate-x-1/2 rounded-full border border-border bg-card px-3 py-1 text-[9px] font-semibold uppercase tracking-widest text-muted-foreground">
              Front
            </div>
            {seats.map((seat) => {
              const active = selected?.id === seat.id;
              return (
                <button
                  key={seat.id}
                  type="button"
                  disabled={readOnly}
                  onClick={() => setSelectedId(seat.id)}
                  aria-label={"Select seat " + seat.label}
                  title={seat.id + " · " + seat.category}
                  className={[
                    "absolute flex min-w-0 items-center justify-center overflow-hidden rounded border text-[9px] font-semibold transition",
                    active ? "z-10 border-brand-teal bg-brand-accent text-foreground ring-2 ring-brand-teal/30" : "border-border bg-card text-muted-foreground",
                    readOnly ? "cursor-default" : "hover:border-brand-teal",
                  ].join(" ")}
                  style={{
                    left: (seat.position.x / 10) + "%",
                    top: (seat.position.y / 10) + "%",
                    width: (seat.position.width / 10) + "%",
                    height: (seat.position.height / 10) + "%",
                    transform: seat.position.rotation ? "rotate(" + seat.position.rotation + "deg)" : undefined,
                  }}
                >
                  <span className="truncate px-0.5">{seat.label}</span>
                </button>
              );
            })}
            {seats.length === 0 ? (
              <p className="absolute inset-x-5 top-1/2 -translate-y-1/2 text-center text-xs text-muted-foreground">
                Add seats to start arranging the layout.
              </p>
            ) : null}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-3 text-[10px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm border border-border bg-card" />Standard / premium / sleeper</span>
            <span>Canvas: 1000 × 1000</span>
          </div>
          {!readOnly ? (
            <button
              type="button"
              onClick={addSeat}
              disabled={seats.length >= 120}
              className="mt-4 inline-flex h-9 items-center gap-2 rounded-md border border-border px-3 text-xs font-semibold text-foreground transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="size-3.5" />Add seat
            </button>
          ) : null}
        </div>

        <div className="min-w-0">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-xs font-semibold text-foreground">{readOnly ? "Seat definitions" : selected ? "Selected seat" : "No seat selected"}</h3>
              <p className="mt-1 text-[10px] text-muted-foreground">Seat IDs and labels must be unique within this bus.</p>
            </div>
            {selected && !readOnly ? (
              <button type="button" onClick={removeSeat} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-status-danger/30 px-2.5 text-[10px] font-semibold text-status-danger transition hover:bg-status-danger-soft">
                <Trash2 className="size-3" />Remove
              </button>
            ) : null}
          </div>

          {!readOnly && selected ? (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className={labelClass}>Seat ID
                <input className={inputClass} value={selected.id} maxLength={32}
                  onChange={(event) => updateSeat({ id: event.target.value })} />
              </label>
              <label className={labelClass}>Seat label
                <input className={inputClass} value={selected.label} maxLength={12}
                  onChange={(event) => updateSeat({ label: event.target.value })} />
              </label>
              <label className={labelClass}>Category
                <select className={inputClass} value={selected.category}
                  onChange={(event) => updateSeat({ category: event.target.value as BusSeat["category"] })}>
                  <option value="STANDARD">Standard</option>
                  <option value="PREMIUM">Premium</option>
                  <option value="SLEEPER">Sleeper</option>
                </select>
              </label>
              <label className={labelClass}>Deck level
                <select className={inputClass} value={selected.position.level ?? ""}
                  onChange={(event) => updatePosition({ level: event.target.value ? Number(event.target.value) as 1 | 2 : undefined })}>
                  <option value="">Not specified</option>
                  <option value="1">Level 1</option>
                  <option value="2">Level 2</option>
                </select>
              </label>
              <label className={labelClass}>X position (0–999)
                <input type="number" min={0} max={999} step={1} className={inputClass} value={selected.position.x}
                  onChange={(event) => updatePosition({ x: Number(event.target.value) })} />
              </label>
              <label className={labelClass}>Y position (0–999)
                <input type="number" min={0} max={999} step={1} className={inputClass} value={selected.position.y}
                  onChange={(event) => updatePosition({ y: Number(event.target.value) })} />
              </label>
              <label className={labelClass}>Width
                <input type="number" min={1} max={1000} step={1} className={inputClass} value={selected.position.width}
                  onChange={(event) => updatePosition({ width: Number(event.target.value) })} />
              </label>
              <label className={labelClass}>Height
                <input type="number" min={1} max={1000} step={1} className={inputClass} value={selected.position.height}
                  onChange={(event) => updatePosition({ height: Number(event.target.value) })} />
              </label>
              <label className={labelClass}>Rotation (0–359°)
                <input type="number" min={0} max={359} step={1} className={inputClass} value={selected.position.rotation ?? 0}
                  onChange={(event) => updatePosition({ rotation: Number(event.target.value) })} />
              </label>
            </div>
          ) : null}

          {readOnly ? (
            <div className="mt-3 max-h-[420px] space-y-2 overflow-y-auto">
              {seats.map((seat) => (
                <div key={seat.id} className="flex items-center justify-between gap-3 rounded-md border border-border bg-background px-3 py-2">
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold text-foreground">{seat.label}</span>
                    <span className="mt-0.5 block text-[10px] text-muted-foreground">{seat.id} · {seat.category}</span>
                  </span>
                  <span className="shrink-0 text-[10px] text-muted-foreground">
                    {seat.position.level ? "Level " + seat.position.level + " · " : ""}{seat.position.x}, {seat.position.y}
                  </span>
                </div>
              ))}
            </div>
          ) : null}

          {!selected && !readOnly ? (
            <p className="mt-4 rounded-md border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
              Add a seat, then select it in the canvas to edit its details and position.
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
