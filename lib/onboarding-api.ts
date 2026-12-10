import { apiGet, apiPost } from "@/lib/api-client";
import type { OperatorApplication } from "@/lib/admin-api";

export interface SubmitOperatorApplicationInput {
  companyName: string;
  registrationNumber: string;
  contactEmail: string;
  contactPhone: string;
  address: {
    city: string;
    area: string;
    streetAddress?: string;
  };
}

export async function submitOperatorApplication(input: SubmitOperatorApplicationInput) {
  return apiPost<OperatorApplication>("/api/operators/apply", input);
}

export async function getMyOperatorApplication(signal?: AbortSignal) {
  return apiGet<OperatorApplication | null>("/api/operators/my-application", signal);
}

export interface PublicInvitation {
  email: string;
  role: "OPERATOR_MANAGER" | "COUNTER_AGENT";
  status: "PENDING" | "ACCEPTED" | "REVOKED" | "EXPIRED";
  expiresAt: string;
  companyName: string;
}

export async function getPublicInvitation(token: string, signal?: AbortSignal) {
  return apiGet<PublicInvitation>(
    "/api/invitations/" + encodeURIComponent(token),
    signal,
  );
}

export async function acceptOperatorInvitation(token: string) {
  return apiPost<{
    invitation: unknown;
    role: "OPERATOR_MANAGER" | "COUNTER_AGENT";
    operatorId: string;
  }>("/api/invitations/accept", { token });
}
