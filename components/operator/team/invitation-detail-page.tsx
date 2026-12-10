"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AlertCircle, ArrowLeft, CalendarClock, CheckCircle2, Clock3, Mail, ShieldCheck, XCircle } from "lucide-react";

import { ApiError } from "@/lib/api-client";
import {
  getOperatorInvitation,
  revokeOperatorInvitation,
  type OperatorInvitation,
  type OperatorInvitationRole,
  type OperatorInvitationStatus,
} from "@/lib/operator-api";
import { useOperatorMembership } from "@/components/operator/workspace/operator-membership-context";

function formatDateTime(value?: string) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Dhaka",
  }).format(date);
}

function roleLabel(role: OperatorInvitationRole) {
  return role === "OPERATOR_MANAGER" ? "Operator Manager" : "Counter Agent";
}

function statusStyle(status: OperatorInvitationStatus) {
  switch (status) {
    case "PENDING": return "bg-status-warning-soft text-status-warning";
    case "ACCEPTED": return "bg-status-success-soft text-status-success";
    case "REVOKED": return "bg-status-danger-soft text-status-danger";
    case "EXPIRED": return "bg-muted text-muted-foreground";
  }
}

function StatusPill({ status }: { status: OperatorInvitationStatus }) {
  return (
    <span className={"inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold " + statusStyle(status)}>
      {status.charAt(0) + status.slice(1).toLowerCase()}
    </span>
  );
}

export default function InvitationDetailPage() {
  const params = useParams<{ invitationId: string }>();
  const invitationId = params.invitationId;
  const membership = useOperatorMembership();
  const operatorId = membership?.operatorId;

  const [invitation, setInvitation] = useState<OperatorInvitation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [revoking, setRevoking] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    if (!operatorId || membership?.role !== "OPERATOR_OWNER" || !invitationId) return;
    const controller = new AbortController();

    getOperatorInvitation(operatorId, invitationId, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setInvitation(result);
        setError(null);
      })
      .catch((requestError: unknown) => {
        if (controller.signal.aborted || (requestError instanceof Error && requestError.name === "AbortError")) return;
        setError(
          requestError instanceof ApiError && requestError.status === 404
            ? "This invitation was not found in the selected operator workspace."
            : requestError instanceof Error
              ? requestError.message
              : "Invitation details could not be loaded.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [operatorId, membership?.role, invitationId, retryKey]);

  const basePath = operatorId ? "/operator/" + encodeURIComponent(operatorId) : "/operator";

  async function handleRevoke() {
    if (!operatorId || !invitation || invitation.status !== "PENDING" || revoking) return;
    const confirmed = window.confirm(
      "Revoke the invitation for " + invitation.email + "? The existing invitation link will stop working.",
    );
    if (!confirmed) return;

    setRevoking(true);
    setActionError(null);
    try {
      const updated = await revokeOperatorInvitation(operatorId, invitation.id);
      setInvitation(updated);
    } catch (requestError) {
      setActionError(
        requestError instanceof ApiError && requestError.status === 409
          ? requestError.message + " The invitation may have been accepted or changed by another action."
          : requestError instanceof Error
            ? requestError.message
            : "The invitation could not be revoked.",
      );
    } finally {
      setRevoking(false);
    }
  }

  if (!membership) {
    return <p className="text-xs text-muted-foreground">Verifying operator access…</p>;
  }

  if (membership.role !== "OPERATOR_OWNER") {
    return (
      <section className="rounded-xl border border-border bg-card px-5 py-12 text-center">
        <ShieldCheck className="mx-auto size-7 text-status-warning" />
        <h1 className="mt-3 text-sm font-semibold text-foreground">Owner access required</h1>
        <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-muted-foreground">
          Only the active operator owner can view or revoke invitations.
        </p>
      </section>
    );
  }

  if (loading) {
    return <div className="mx-auto max-w-4xl animate-pulse space-y-4"><div className="h-4 w-32 rounded bg-muted" /><div className="h-32 rounded-xl bg-muted" /><div className="h-48 rounded-xl bg-muted" /></div>;
  }

  if (error || !invitation) {
    return (
      <section className="rounded-xl border border-status-danger/30 bg-card px-5 py-12 text-center">
        <AlertCircle className="mx-auto size-7 text-status-danger" />
        <h1 className="mt-3 text-sm font-semibold text-foreground">Invitation unavailable</h1>
        <p className="mx-auto mt-1 max-w-lg text-xs leading-5 text-muted-foreground">{error ?? "Invitation details are unavailable."}</p>
        <div className="mt-4 flex justify-center gap-2">
          <button type="button" onClick={() => { setLoading(true); setError(null); setRetryKey((value) => value + 1); }} className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground">Retry</button>
          <Link href={basePath + "/invitations"} className="inline-flex h-9 items-center rounded-lg border border-border px-4 text-xs font-semibold text-foreground">Back to invitations</Link>
        </div>
      </section>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <Link href={basePath + "/invitations"} className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-3.5" />Back to invitations
        </Link>
      </div>

      <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-accent text-brand-accent-foreground"><Mail className="size-5" /></span>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-teal">Invitation record</p>
              <h1 className="mt-1 break-all text-lg font-bold tracking-tight text-foreground">{invitation.email}</h1>
              <p className="mt-1 text-[10px] text-muted-foreground">#{invitation.id.slice(-12).toUpperCase()}</p>
            </div>
          </div>
          <StatusPill status={invitation.status} />
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-border bg-background p-3">
            <p className="text-[10px] text-muted-foreground">Membership role</p>
            <p className="mt-1 text-xs font-semibold text-foreground">{roleLabel(invitation.role)}</p>
          </div>
          <div className="rounded-lg border border-border bg-background p-3">
            <p className="text-[10px] text-muted-foreground">Created</p>
            <p className="mt-1 text-xs font-semibold text-foreground">{formatDateTime(invitation.createdAt)}</p>
          </div>
          <div className="rounded-lg border border-border bg-background p-3">
            <p className="text-[10px] text-muted-foreground">Expires</p>
            <p className="mt-1 text-xs font-semibold text-foreground">{formatDateTime(invitation.expiresAt)}</p>
          </div>
        </div>

        {invitation.status === "PENDING" ? (
          <div className="mt-5 flex flex-col gap-3 rounded-lg border border-status-warning/30 bg-status-warning-soft/20 p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2">
              <Clock3 className="mt-0.5 size-4 shrink-0 text-status-warning" />
              <div>
                <p className="text-xs font-semibold text-foreground">Awaiting acceptance</p>
                <p className="mt-1 text-[10px] leading-5 text-muted-foreground">The invitee must sign in with this email on a verified PASSENGER account. The raw invite token is not available from invitation history.</p>
              </div>
            </div>
            <button
              type="button"
              disabled={revoking}
              onClick={() => void handleRevoke()}
              className="inline-flex h-9 shrink-0 items-center justify-center gap-2 self-start rounded-lg border border-status-danger/30 px-3 text-[10px] font-semibold text-status-danger hover:bg-status-danger-soft disabled:opacity-50 sm:self-auto"
            >
              <XCircle className="size-3.5" />{revoking ? "Revoking…" : "Revoke invitation"}
            </button>
          </div>
        ) : invitation.status === "ACCEPTED" ? (
          <div className="mt-5 flex items-start gap-2 rounded-lg border border-status-success/30 bg-status-success-soft/20 p-3.5">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-status-success" />
            <div>
              <p className="text-xs font-semibold text-foreground">Invitation accepted</p>
              <p className="mt-1 text-[10px] text-muted-foreground">Accepted {formatDateTime(invitation.acceptedAt)}.</p>
            </div>
          </div>
        ) : invitation.status === "REVOKED" ? (
          <div className="mt-5 flex items-start gap-2 rounded-lg border border-status-danger/30 bg-status-danger-soft/20 p-3.5">
            <XCircle className="mt-0.5 size-4 shrink-0 text-status-danger" />
            <div>
              <p className="text-xs font-semibold text-foreground">Invitation revoked</p>
              <p className="mt-1 text-[10px] text-muted-foreground">Revoked {formatDateTime(invitation.revokedAt)}. The invite link is no longer usable.</p>
            </div>
          </div>
        ) : (
          <div className="mt-5 flex items-start gap-2 rounded-lg border border-border bg-muted/30 p-3.5">
            <CalendarClock className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <div>
              <p className="text-xs font-semibold text-foreground">Invitation expired</p>
              <p className="mt-1 text-[10px] text-muted-foreground">The expiry date has passed. Create a new invitation if this person still needs access.</p>
            </div>
          </div>
        )}

        {actionError ? <p role="alert" className="mt-3 rounded-lg border border-status-danger/30 bg-status-danger-soft/30 px-3 py-2 text-xs text-status-danger">{actionError}</p> : null}
      </section>

      <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-foreground">Invitation metadata</h2>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2">
          <div><dt className="text-[10px] text-muted-foreground">Invitation ID</dt><dd className="mt-1 break-all text-[10px] font-medium text-foreground">{invitation.id}</dd></div>
          <div><dt className="text-[10px] text-muted-foreground">Operator ID</dt><dd className="mt-1 break-all text-[10px] font-medium text-foreground">{invitation.operatorId}</dd></div>
          <div><dt className="text-[10px] text-muted-foreground">Invited by</dt><dd className="mt-1 break-all text-[10px] font-medium text-foreground">{invitation.invitedBy}</dd></div>
          {invitation.acceptedBy ? <div><dt className="text-[10px] text-muted-foreground">Accepted by</dt><dd className="mt-1 break-all text-[10px] font-medium text-foreground">{invitation.acceptedBy}</dd></div> : null}
          {invitation.revokedBy ? <div><dt className="text-[10px] text-muted-foreground">Revoked by</dt><dd className="mt-1 break-all text-[10px] font-medium text-foreground">{invitation.revokedBy}</dd></div> : null}
        </dl>
      </section>

      <p className="text-[10px] leading-5 text-muted-foreground">
        Invitation history never exposes the original raw token. For a pending invitation, keep the creation link safe and share it only with the intended email address.
      </p>
    </div>
  );
}
