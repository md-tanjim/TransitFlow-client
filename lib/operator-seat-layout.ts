export const BUS_SEAT_CANVAS_SIZE = 1000;
export const BUS_SEAT_MAX_CANVAS_HEIGHT = 3000;
export const BUS_SEAT_WIDTH = 90;
export const BUS_SEAT_HEIGHT = 70;
export const BUS_SEAT_COLUMNS = 4;
export const BUS_SEAT_ROW_STEP = 80;
export const BUS_SEAT_START_Y = 100;
export const BUS_SEAT_BOTTOM_PADDING = 100;

// Two seats on the left, a center aisle, then two seats on the right.
const SEAT_COLUMN_POSITIONS = [35, 190, 630, 785] as const;

/**
 * Seat geometry is generated in a 2 + aisle + 2 arrangement.
 * Seat order fills each row from left to right, then continues on the next row.
 */
export function getAutoSeatPosition(index: number) {
  const column = index % BUS_SEAT_COLUMNS;
  const row = Math.floor(index / BUS_SEAT_COLUMNS);

  return {
    x: SEAT_COLUMN_POSITIONS[column],
    y: BUS_SEAT_START_Y + row * BUS_SEAT_ROW_STEP,
    width: BUS_SEAT_WIDTH,
    height: BUS_SEAT_HEIGHT,
  };
}

/** The editor and backend use the same vertical canvas calculation. */
export function getAutoSeatCanvasHeight(seatCount: number): number {
  const rows = Math.max(1, Math.ceil(seatCount / BUS_SEAT_COLUMNS));
  const lastSeatBottom =
    BUS_SEAT_START_Y + (rows - 1) * BUS_SEAT_ROW_STEP + BUS_SEAT_HEIGHT;

  return Math.max(1000, lastSeatBottom + BUS_SEAT_BOTTOM_PADDING);
}

/** Rebuild a uniform, non-rotated 2+2 grid while retaining each seat's deck level. */
export function normalizeBusSeatPositions<
  T extends { level?: 2; position: { x: number; y: number; width: number; height: number } },
>(seats: readonly T[]): T[] {
  return seats.map((seat, index) => ({
    ...seat,
    position: getAutoSeatPosition(index),
  }));
}

/**
 * Continue the selected seat's alphanumeric series when possible:
 * A1 -> A2, B1 -> B2. Any already-used ID or label is skipped.
 */
export function getNextBusSeatId(
  anchorId: string | undefined,
  seats: readonly { id: string; label: string }[],
): string {
  const match = anchorId?.match(/^([A-Za-z]+)(\d+)$/);
  const prefix = match?.[1] ?? "A";
  let number = match ? Number(match[2]) + 1 : seats.length + 1;

  const used = new Set(
    seats.flatMap((seat) => [seat.id.trim().toLowerCase(), seat.label.trim().toLowerCase()]),
  );

  let candidate = prefix + number;
  while (used.has(candidate.toLowerCase())) {
    number += 1;
    candidate = prefix + number;
  }

  return candidate;
}
