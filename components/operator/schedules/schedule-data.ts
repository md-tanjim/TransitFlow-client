"use client";

import {
  listOperatorBuses,
  listOperatorRoutes,
  type OperatorBusSummary,
  type OperatorRouteSummary,
} from "@/lib/operator-api";

async function loadPages<T>(
  load: (page: number) => Promise<{ items: T[]; pagination: { totalPages: number } }>,
): Promise<T[]> {
  const first = await load(1);
  if (first.pagination.totalPages <= 1) return first.items;
  const remaining = await Promise.all(
    Array.from({ length: first.pagination.totalPages - 1 }, (_, index) => load(index + 2)),
  );
  return first.items.concat(...remaining.map((page) => page.items));
}

export async function loadScheduleReferences(operatorId: string, signal?: AbortSignal): Promise<{
  routes: OperatorRouteSummary[];
  buses: OperatorBusSummary[];
}> {
  const [routes, buses] = await Promise.all([
    loadPages((page) => listOperatorRoutes(operatorId, { page, limit: 100 }, signal)),
    loadPages((page) => listOperatorBuses(operatorId, { page, limit: 100 }, signal)),
  ]);
  return { routes, buses };
}

export function routeOptionLabel(route: OperatorRouteSummary) {
  return route.name + " · " + route.origin.name + " → " + route.destination.name;
}

export function busOptionLabel(bus: OperatorBusSummary) {
  return (bus.displayName || bus.registrationNumber) + " · " + bus.registrationNumber + " · " +
    (bus.status === "ACTIVE" ? "Active" : bus.status === "MAINTENANCE" ? "Maintenance" : "Inactive");
}

export function isoWeekdayLabel(day: number) {
  return ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][day] ?? "Unknown";
}
