import { apiGet, apiPost, apiPatch, apiDelete, buildQuery } from "@/lib/api-client";
import type { Pagination } from "@/lib/passenger-api";

export type OperatorMembershipRole =
  | "OPERATOR_OWNER"
  | "OPERATOR_MANAGER"
  | "COUNTER_AGENT";

export interface MyOperatorMembership {
  membershipId: string;
  operatorId: string;
  role: OperatorMembershipRole;
  status: "ACTIVE";
  createdAt: string;
  operator: {
    id: string;
    companyName: string;
    registrationNumber: string;
    status: "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";
    city: string;
    area: string;
  };
}

export async function getMyOperatorMemberships(signal?: AbortSignal) {
  return apiGet<{ items: MyOperatorMembership[] }>(
    "/api/operators/me/memberships",
    signal,
  );
}

export type OperatorPermission =
  | "bus:read" | "bus:create" | "bus:update" | "bus:deactivate"
  | "route:read" | "route:create" | "route:update" | "route:deactivate"
  | "schedule:read" | "schedule:create" | "schedule:update"
  | "schedule:pause" | "schedule:generate"
  | "trip:read" | "trip:create" | "trip:update" | "trip:cancel"
  | "booking:read" | "booking:create";

const OWNER_MANAGER_PERMISSIONS: readonly OperatorPermission[] = [
  "bus:read", "bus:create", "bus:update", "bus:deactivate",
  "route:read", "route:create", "route:update", "route:deactivate",
  "schedule:read", "schedule:create", "schedule:update", "schedule:pause", "schedule:generate",
  "trip:read", "trip:create", "trip:update", "trip:cancel",
  "booking:read", "booking:create",
];

const COUNTER_PERMISSIONS: readonly OperatorPermission[] = [
  "bus:read", "route:read", "schedule:read", "trip:read",
  "booking:read", "booking:create",
];

export function hasOperatorPermission(
  role: OperatorMembershipRole,
  permission: OperatorPermission,
): boolean {
  const permissions =
    role === "COUNTER_AGENT"
      ? COUNTER_PERMISSIONS
      : OWNER_MANAGER_PERMISSIONS;
  return permissions.includes(permission);
}

export type BusAmenity =
  | "WIFI"
  | "USB_CHARGING"
  | "READING_LIGHT"
  | "BLANKET"
  | "WATER_BOTTLE"
  | "ENTERTAINMENT"
  | "TOILET";

export interface OperatorBusSummary {
  id: string;
  operatorId: string;
  registrationNumber: string;
  displayName?: string;
  vehicleType: "COACH" | "MINIBUS" | "DOUBLE_DECKER";
  serviceType: "AC" | "NON_AC" | "MIXED";
  status: "ACTIVE" | "MAINTENANCE" | "INACTIVE";
  amenities: BusAmenity[];
  seatLayout: {
    canvasWidth: 1000;
    canvasHeight: number;
    seats: Array<{
      id: string;
      label: string;
      category: "STANDARD" | "PREMIUM" | "SLEEPER";
      level?: 2;
      position: { x: number; y: number; width: number; height: number };
    }>;
  };
  capacity: number;
  notes?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface OperatorRouteLocation {
  id: string;
  slug: string;
  name: string;
  nameBangla?: string;
  city: string;
  district: string;
  division: string;
  type: "BUS_TERMINAL" | "BUS_STOP";
}

export interface OperatorRouteStop {
  locationId: string;
  sequence: number;
  arrivalOffsetMinutes: number;
  departureOffsetMinutes: number;
  boardingAllowed: boolean;
  droppingAllowed: boolean;
  location: OperatorRouteLocation;
}

export interface OperatorRouteFare {
  fromLocationId: string;
  toLocationId: string;
  fromSequence: number;
  toSequence: number;
  amountPaisa: number;
  enabled: boolean;
}

export interface OperatorRouteSummary {
  id: string;
  operatorId: string;
  name: string;
  originLocationId: string;
  destinationLocationId: string;
  origin: OperatorRouteLocation;
  destination: OperatorRouteLocation;
  stops: OperatorRouteStop[];
  fares: OperatorRouteFare[];
  seatCategoryAdjustmentsPaisa: Partial<Record<"STANDARD" | "PREMIUM" | "SLEEPER", number>>;
  distanceKm?: number;
  estimatedDurationMinutes: number;
  status: "ACTIVE" | "INACTIVE";
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface OperatorScheduleTemplate {
  id: string;
  operatorId: string;
  name: string;
  routeId: string;
  busId: string;
  weekdays: number[];
  departureTime: string;
  timezone: "Asia/Dhaka";
  effectiveFrom: string;
  effectiveUntil?: string;
  status: "ACTIVE" | "PAUSED" | "ARCHIVED";
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface GenerateScheduleTripsResult {
  templateId: string;
  startDate: string;
  endDate: string;
  created: Array<{ serviceDate: string; tripId: string }>;
  skipped: Array<{
    serviceDate: string;
    reason: "WEEKDAY_NOT_SCHEDULED" | "OUTSIDE_EFFECTIVE_PERIOD" | "ALREADY_EXISTS" | "BUS_CONFLICT";
  }>;
  summary: {
    requestedDates: number;
    created: number;
    skipped: number;
  };
}

export interface OperatorTripStopSnapshot {
  locationId: string;
  locationName: string;
  city: string;
  sequence: number;
  arrivalAt: string;
  departureAt: string;
  boardingAllowed: boolean;
  droppingAllowed: boolean;
}

export interface OperatorTripSeatLayoutSnapshot {
  canvasWidth: 1000;
  canvasHeight: number;
  seats: Array<{
    id: string;
    label: string;
    category: "STANDARD" | "PREMIUM" | "SLEEPER";
    level?: 2;
    position: {
      x: number;
      y: number;
      width: number;
      height: number;
    };
  }>;
}

export interface OperatorTrip {
  id: string;
  operatorId: string;
  routeId: string;
  busId: string;
  scheduleTemplateId?: string;
  serviceDate: string;
  departureAt: string;
  arrivalAt: string;
  originLocationId: string;
  destinationLocationId: string;
  routeNameSnapshot: string;
  busRegistrationSnapshot: string;
  stops: OperatorTripStopSnapshot[];
  seatLayoutSnapshot: OperatorTripSeatLayoutSnapshot;
  fareSnapshot: {
    currency: "BDT";
    fares: Array<{
      fromLocationId: string;
      toLocationId: string;
      fromSequence: number;
      toSequence: number;
      amountPaisa: number;
      enabled: boolean;
    }>;
    seatCategoryAdjustmentsPaisa: Partial<Record<"STANDARD" | "PREMIUM" | "SLEEPER", number>>;
  };
  status: "SCHEDULED" | "CANCELLED" | "COMPLETED";
  cancellationReason?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface OperatorBookingSeat {
  seatId: string;
  seatLabel: string;
  seatCategory: "STANDARD" | "PREMIUM" | "SLEEPER";
  travellerName: string;
  travellerPhone: string;
  baseFarePaisa: number;
  categoryAdjustmentPaisa: number;
  totalFarePaisa: number;
}

export interface OperatorBookingTripSnapshot {
  operatorName?: string;
  routeName: string;
  busRegistration: string;
  serviceDate: string;
  boarding: {
    locationId: string;
    locationName: string;
    city: string;
    sequence: number;
    departureAt: string;
  };
  dropping: {
    locationId: string;
    locationName: string;
    city: string;
    sequence: number;
    arrivalAt: string;
  };
}

export interface OperatorBooking {
  id: string;
  tripId: string;
  operatorId: string;
  createdByUserId: string;
  salesChannel: "ONLINE" | "COUNTER";
  originLocationId: string;
  destinationLocationId: string;
  fromSequence: number;
  toSequence: number;
  seats: OperatorBookingSeat[];
  currency: "BDT";
  totalAmountPaisa: number;
  status: "PENDING_PAYMENT" | "CONFIRMED" | "EXPIRED" | "CANCELLED";
  holdExpiresAt?: string;
  confirmedAt?: string;
  tripSnapshot?: OperatorBookingTripSnapshot;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCounterBookingInput {
  tripId: string;
  originLocationId: string;
  destinationLocationId: string;
  seats: Array<{
    seatId: string;
    travellerName: string;
    travellerPhone: string;
  }>;
}

export interface Paginated<T> {
  items: T[];
  pagination: Pagination;
}

function operatorPath(operatorId: string, resource: string) {
  return "/api/operators/" + encodeURIComponent(operatorId) + "/" + resource;
}

export async function listOperatorBuses(
  operatorId: string,
  params: Record<string, string | number | undefined> = {},
  signal?: AbortSignal,
) {
  return apiGet<Paginated<OperatorBusSummary>>(operatorPath(operatorId, "buses") + buildQuery(params), signal);
}
export async function createOperatorBus(operatorId: string, input: unknown) {
  return apiPost<OperatorBusSummary>(operatorPath(operatorId, "buses"), input);
}
export async function getOperatorBus(operatorId: string, busId: string, signal?: AbortSignal) {
  return apiGet<OperatorBusSummary>(operatorPath(operatorId, "buses") + "/" + encodeURIComponent(busId), signal);
}
export async function updateOperatorBus(operatorId: string, busId: string, input: unknown) {
  return apiPatch<OperatorBusSummary>(operatorPath(operatorId, "buses") + "/" + encodeURIComponent(busId), input);
}
export async function deactivateOperatorBus(operatorId: string, busId: string) {
  return apiPost<OperatorBusSummary>(operatorPath(operatorId, "buses") + "/" + encodeURIComponent(busId) + "/deactivate");
}

export async function listOperatorRoutes(operatorId: string, params: Record<string, string | number | undefined> = {}, signal?: AbortSignal) {
  return apiGet<Paginated<OperatorRouteSummary>>(operatorPath(operatorId, "routes") + buildQuery(params), signal);
}
export async function createOperatorRoute(operatorId: string, input: unknown) {
  return apiPost<OperatorRouteSummary>(operatorPath(operatorId, "routes"), input);
}
export async function getOperatorRoute(operatorId: string, routeId: string, signal?: AbortSignal) {
  return apiGet<OperatorRouteSummary>(operatorPath(operatorId, "routes") + "/" + encodeURIComponent(routeId), signal);
}
export async function updateOperatorRoute(operatorId: string, routeId: string, input: unknown) {
  return apiPatch<OperatorRouteSummary>(operatorPath(operatorId, "routes") + "/" + encodeURIComponent(routeId), input);
}
export async function deactivateOperatorRoute(operatorId: string, routeId: string) {
  return apiPost<OperatorRouteSummary>(operatorPath(operatorId, "routes") + "/" + encodeURIComponent(routeId) + "/deactivate");
}

export async function listOperatorSchedules(operatorId: string, params: Record<string, string | number | undefined> = {}, signal?: AbortSignal) {
  return apiGet<Paginated<OperatorScheduleTemplate>>(operatorPath(operatorId, "schedule-templates") + buildQuery(params), signal);
}
export async function createOperatorSchedule(operatorId: string, input: unknown) {
  return apiPost<OperatorScheduleTemplate>(operatorPath(operatorId, "schedule-templates"), input);
}
export async function getOperatorSchedule(operatorId: string, templateId: string, signal?: AbortSignal) {
  return apiGet<OperatorScheduleTemplate>(operatorPath(operatorId, "schedule-templates") + "/" + encodeURIComponent(templateId), signal);
}
export async function updateOperatorSchedule(operatorId: string, templateId: string, input: unknown) {
  return apiPatch<OperatorScheduleTemplate>(operatorPath(operatorId, "schedule-templates") + "/" + encodeURIComponent(templateId), input);
}
export async function pauseOperatorSchedule(operatorId: string, templateId: string) {
  return apiPost<OperatorScheduleTemplate>(operatorPath(operatorId, "schedule-templates") + "/" + encodeURIComponent(templateId) + "/pause");
}
export async function generateScheduleTrips(operatorId: string, templateId: string, input: { startDate: string; endDate: string }) {
  return apiPost<GenerateScheduleTripsResult>(operatorPath(operatorId, "schedule-templates") + "/" + encodeURIComponent(templateId) + "/generate", input);
}

export async function listOperatorTrips(operatorId: string, params: Record<string, string | number | undefined> = {}, signal?: AbortSignal) {
  return apiGet<Paginated<OperatorTrip>>(operatorPath(operatorId, "trips") + buildQuery(params), signal);
}
export async function createOperatorTrip(operatorId: string, input: unknown) {
  return apiPost<OperatorTrip>(operatorPath(operatorId, "trips"), input);
}
export async function getOperatorTrip(operatorId: string, tripId: string, signal?: AbortSignal) {
  return apiGet<OperatorTrip>(operatorPath(operatorId, "trips") + "/" + encodeURIComponent(tripId), signal);
}
export async function completeOperatorTrip(operatorId: string, tripId: string) {
  return apiPatch<OperatorTrip>(operatorPath(operatorId, "trips") + "/" + encodeURIComponent(tripId), { status: "COMPLETED" });
}
export async function cancelOperatorTrip(operatorId: string, tripId: string, reason: string) {
  return apiPost<OperatorTrip>(operatorPath(operatorId, "trips") + "/" + encodeURIComponent(tripId) + "/cancel", { reason });
}

export async function listOperatorBookings(operatorId: string, params: Record<string, string | number | undefined> = {}, signal?: AbortSignal) {
  return apiGet<Paginated<OperatorBooking>>(operatorPath(operatorId, "bookings") + buildQuery(params), signal);
}
export async function createCounterBooking(
  operatorId: string,
  input: CreateCounterBookingInput,
) {
  return apiPost<OperatorBooking>(operatorPath(operatorId, "bookings"), input);
}
export async function getOperatorBooking(operatorId: string, bookingId: string, signal?: AbortSignal) {
  return apiGet<OperatorBooking>(operatorPath(operatorId, "bookings") + "/" + encodeURIComponent(bookingId), signal);
}

export interface OperatorStaffMember {
  id: string;
  name: string;
  email: string;
  role: "OPERATOR_MANAGER" | "COUNTER_AGENT";
  createdAt: string;
}

export interface RemovedOperatorStaffMember extends OperatorStaffMember {
  status: "REMOVED";
  removedAt: string;
}

export async function listOperatorStaff(operatorId: string, page = 1, limit = 20, signal?: AbortSignal) {
  return apiGet<Paginated<OperatorStaffMember>>(
    operatorPath(operatorId, "staff") + buildQuery({ page, limit }),
    signal,
  );
}
export async function removeOperatorStaff(operatorId: string, userId: string) {
  return apiDelete<RemovedOperatorStaffMember>(
    operatorPath(operatorId, "staff") + "/" + encodeURIComponent(userId),
  );
}

export type OperatorInvitationRole = "OPERATOR_MANAGER" | "COUNTER_AGENT";
export type OperatorInvitationStatus = "PENDING" | "ACCEPTED" | "REVOKED" | "EXPIRED";

export interface OperatorInvitation {
  id: string;
  operatorId: string;
  email: string;
  role: OperatorInvitationRole;
  status: OperatorInvitationStatus;
  invitedBy: string;
  expiresAt: string;
  acceptedAt?: string;
  acceptedBy?: string;
  revokedAt?: string;
  revokedBy?: string;
  revokeReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreatedOperatorInvitation extends OperatorInvitation {
  token: string;
}

export async function listOperatorInvitations(
  operatorId: string,
  params: Record<string, string | number | undefined> = {},
  signal?: AbortSignal,
) {
  return apiGet<Paginated<OperatorInvitation>>(
    operatorPath(operatorId, "invitations") + buildQuery(params),
    signal,
  );
}
export async function createOperatorInvitation(
  operatorId: string,
  input: { email: string; role: OperatorInvitationRole },
) {
  return apiPost<CreatedOperatorInvitation>(operatorPath(operatorId, "invitations"), input);
}
export async function getOperatorInvitation(operatorId: string, invitationId: string, signal?: AbortSignal) {
  return apiGet<OperatorInvitation>(
    operatorPath(operatorId, "invitations") + "/" + encodeURIComponent(invitationId),
    signal,
  );
}
export async function revokeOperatorInvitation(operatorId: string, invitationId: string) {
  return apiPost<OperatorInvitation>(
    operatorPath(operatorId, "invitations") + "/" + encodeURIComponent(invitationId) + "/revoke",
  );
}
