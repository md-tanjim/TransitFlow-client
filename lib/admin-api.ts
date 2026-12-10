import { apiGet, apiPost, apiPatch, buildQuery } from "@/lib/api-client";
import type { Pagination } from "@/lib/passenger-api";

export type LocationType = "BUS_TERMINAL" | "BUS_STOP";
export type LocationStatus = "ACTIVE" | "INACTIVE";

export interface AdminLocation {
  id: string;
  slug: string;
  name: string;
  nameBangla?: string;
  normalizedName: string;
  aliases: string[];
  type: LocationType;
  city: string;
  district: string;
  division: string;
  address?: string;
  coordinates?: { longitude: number; latitude: number };
  status: LocationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AdminLocationListResult {
  items: AdminLocation[];
  pagination: Pagination;
}

export interface ListAdminLocationsParams {
  q?: string;
  city?: string;
  district?: string;
  division?: string;
  type?: LocationType;
  status?: LocationStatus;
  page?: number;
  limit?: number;
}

export interface SaveLocationInput {
  slug: string;
  name: string;
  nameBangla?: string;
  aliases: string[];
  type: LocationType;
  city: string;
  district: string;
  division: string;
  address?: string;
  coordinates?: { longitude: number; latitude: number };
}

export type OperatorApplicationStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "SUSPENDED";

export interface OperatorApplication {
  id: string;
  companyName: string;
  registrationNumber: string;
  contactEmail: string;
  contactPhone: string;
  address: { city: string; area: string; streetAddress?: string };
  status: OperatorApplicationStatus;
  applicantUserId: string;
  createdAt: string;
  updatedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  rejectionReason?: string;
}

export interface OperatorApplicationListResult {
  items: OperatorApplication[];
  pagination: Pagination;
}

export async function listAdminLocations(
  params: ListAdminLocationsParams = {},
  signal?: AbortSignal,
) {
  return apiGet<AdminLocationListResult>(
    "/api/admin/locations" + buildQuery({ ...params }),
    signal,
  );
}

export async function getAdminLocation(locationId: string, signal?: AbortSignal) {
  return apiGet<AdminLocation>(
    "/api/admin/locations/" + encodeURIComponent(locationId),
    signal,
  );
}

export async function createAdminLocation(input: SaveLocationInput) {
  return apiPost<AdminLocation>("/api/admin/locations", input);
}

export async function updateAdminLocation(
  locationId: string,
  input: Partial<SaveLocationInput> & { status?: "ACTIVE" },
) {
  return apiPatch<AdminLocation>(
    "/api/admin/locations/" + encodeURIComponent(locationId),
    input,
  );
}

export async function deactivateAdminLocation(locationId: string) {
  return apiPost<AdminLocation>(
    "/api/admin/locations/" + encodeURIComponent(locationId) + "/deactivate",
  );
}

export async function listOperatorApplications(
  params: { status?: OperatorApplicationStatus; page?: number; limit?: number } = {},
  signal?: AbortSignal,
) {
  return apiGet<OperatorApplicationListResult>(
    "/api/admin/operators" + buildQuery(params),
    signal,
  );
}

export async function getOperatorApplication(id: string, signal?: AbortSignal) {
  return apiGet<OperatorApplication>(
    "/api/admin/operators/" + encodeURIComponent(id),
    signal,
  );
}

export async function approveOperatorApplication(id: string) {
  return apiPost<OperatorApplication>(
    "/api/admin/operators/" + encodeURIComponent(id) + "/approve",
  );
}

export async function rejectOperatorApplication(id: string, rejectionReason: string) {
  return apiPost<OperatorApplication>(
    "/api/admin/operators/" + encodeURIComponent(id) + "/reject",
    { rejectionReason },
  );
}
