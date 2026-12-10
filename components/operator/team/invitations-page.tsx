"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Mail,
  RotateCw,
  Send,
} from "lucide-react";

import { ApiError } from "@/lib/api-client";
import {
  createOperatorInvitation,
  listOperatorInvitations,
  type CreatedOperatorInvitation,
  type OperatorInvitation,
  type OperatorInvitationRole,
  type OperatorInvitationStatus,
} from "@/lib/operator-api";
import { useOperatorMembership } from "@/components/operator/workspace/operator-membership-context";

const PAGE_SIZE = 10;
type StatusFilter = OperatorInvitationStatus | "ALL";

function formatDateTime(value: string) {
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

export default function InvitationsPage() {
  const membership = useOperatorMembership();
  const operatorId = membership?.operatorId;
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<OperatorInvitationRole>("COUNTER_AGENT");
  const [status, setStatus] = useState<StatusFilter>("ALL");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{
    items: OperatorInvitation[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  } | null>(null);
  const [createdInvitation, setCreatedInvitation] = useState<CreatedOperatorInvitation | null>(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">("idle");
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    if (!operatorId || membership?.role !== "OPERATOR_OWNER") return;
    const controller = new AbortController();

    listOperatorInvitations(
      operatorId,
      { page, limit: PAGE_SIZE, status: status === "ALL" ? undefined : status },
      controller.signal,
    )
      .then((result) => {
        if (controller.signal.aborted) return;
        setData(result);
        setError(null);
      })
      .catch((requestError: unknown) => {
        if (controller.signal.aborted || (requestError instanceof Error && requestError.name === "AbortError")) return;
        setError(
          requestError instanceof ApiError && requestError.status === 403
            ? "Only the active operator owner can manage invitations."
            : requestError instanceof Error
              ? requestError.message
              : "Invitations could not be loaded.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [operatorId, membership?.role, page, status, retryKey]);

  const basePath = operatorId ? "/operator/" + encodeURIComponent(operatorId) : "/operator";
  const total = data?.pagination.total ?? 0;
  const totalPages = Math.max(1, data?.pagination.totalPages ?? 1);
  const invitationUrl = useMemo(
    () => createdInvitation && typeof window !== "undefined"
      ? window.location.origin + "/invitations/" + encodeURIComponent(createdInvitation.token)
      : "",
    [createdInvitation],
  );

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!operatorId) return;

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      setCreateError("Enter the email address you want to invite.");
      return;
    }

    setCreating(true);
    setCreateError(null);
    setCopyState("idle");
    try {
      const created = await createOperatorInvitation(operatorId, {
        email: normalizedEmail,
        role,
      });
      setCreatedInvitation(created);
      setEmail("");
      setStatus("PENDING");
      setPage(1);
      setLoading(true);
      setRetryKey((value) => value + 1);
    } catch (requestError) {
      setCreateError(
        requestError instanceof ApiError && requestError.status === 409
          ? requestError.message
          : requestError instanceof Error
            ? requestError.message
            : "The invitation could not be created.",
      );
    } finally {
      setCreating(false);
    }
  }

  async function copyInvitationLink() {
    if (!invitationUrl) return;
    try {
      await navigator.clipboard.writeText(invitationUrl);
      setCopyState("copied");
    } catch {
      setCopyState("error");
    }
  }

  function changeStatus(value: StatusFilter) {
    setStatus(value);
    setPage(1);
    setLoading(true);
    setError(null);
  }

  function retry() {
    setLoading(true);
    setError(null);
    setRetryKey((value) => value + 1);
  }

  if (!membership) {
    return <p className="text-xs text-muted-foreground">Verifying operator access…</p>;
  }

  if (membership.role !== "OPERATOR_OWNER") {
    return (
      <section className="rounded-xl border border-border bg-card px-5 py-12 text-center">
        <h1 className="text-sm font-semibold text-foreground">Owner access required</h1>
        <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-muted-foreground">
          Only the active operator owner can create, view or revoke invitations.
        </p>
        <Link href={basePath + "/dashboard"} className="mt-4 inline-flex h-9 items-center rounded-lg border border-border px-4 text-xs font-semibold text-foreground">
          Back to workspace
        </Link>
      </section>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-teal">People and access</p>
        <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-foreground">Invitations</h1>
        <p className="mt-1.5 max-w-2xl text-xs leading-5 text-muted-foreground">
          Invite a Manager or Counter Agent to join this operator. Invitation links are shown once when created; there is no automatic email delivery.
        </p>
      </div>

      <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <span className="flex size-9 items-center justify-center rounded-lg bg-brand-accent text-brand-accent-foreground"><Send className="size-4" /></span>
          <div>
            <h2 className="text-sm font-semibold text-foreground">Create invitation</h2>
            <p className="mt-0.5 text-[10px] text-muted-foreground">The invitation remains valid for seven days.</p>
          </div>
        </div>

        <form onSubmit={handleCreate} className="mt-4 grid gap-3 sm:grid-cols-[minmax(180px,1fr)_190px_auto] sm:items-end">
          <label className="block text-[10px] font-semibold text-muted-foreground">
            Email address
            <input
              required
              type="email"
              maxLength={254}
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={creating}
              placeholder="name@example.com"
              className="mt-1.5 h-10 w-full rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-brand-teal focus:ring-2 focus:ring-brand-teal/15 disabled:opacity-60"
            />
          </label>
          <label className="block text-[10px] font-semibold text-muted-foreground">
            Membership role
            <select
              value={role}
              onChange={(event) => setRole(event.target.value as OperatorInvitationRole)}
              disabled={creating}
              className="mt-1.5 h-10 w-full rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-brand-teal focus:ring-2 focus:ring-brand-teal/15 disabled:opacity-60"
            >
              <option value="COUNTER_AGENT">Counter Agent</option>
              <option value="OPERATOR_MANAGER">Operator Manager</option>
            </select>
          </label>
          <button
            type="submit"
            disabled={creating || !email.trim()}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Mail className="size-3.5" />{creating ? "Creating…" : "Create invitation"}
          </button>
        </form>

        {createError ? (
          <p role="alert" className="mt-3 rounded-lg border border-status-danger/30 bg-status-danger-soft/30 px-3 py-2.5 text-xs text-status-danger">{createError}</p>
        ) : null}

        {createdInvitation ? (
          <div className="mt-4 rounded-xl border border-status-success/30 bg-status-success-soft/20 p-4">
            <div className="flex items-start gap-2">
              <Check className="mt-0.5 size-4 shrink-0 text-status-success" />
              <div>
                <h3 className="text-xs font-semibold text-foreground">Invitation created</h3>
                <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                  Send this link to {createdInvitation.email}. The raw token is returned only once and cannot be retrieved from invitation history later.
                </p>
              </div>
            </div>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input
                readOnly
                value={invitationUrl}
                aria-label="Shareable invitation link"
                onFocus={(event) => event.currentTarget.select()}
                className="h-10 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-[10px] text-foreground"
              />
              <button
                type="button"
                onClick={() => void copyInvitationLink()}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-border px-3 text-xs font-semibold text-foreground hover:bg-muted"
              >
                {copyState === "copied" ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                {copyState === "copied" ? "Copied" : "Copy link"}
              </button>
              <a
                href={invitationUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-border px-3 text-xs font-semibold text-foreground hover:bg-muted"
              >
                <ExternalLink className="size-3.5" />Preview
              </a>
            </div>
            {copyState === "error" ? (
              <p role="alert" className="mt-2 text-[10px] text-status-warning">Clipboard access was unavailable. Select the link above and copy it manually.</p>
            ) : null}
            <p className="mt-2 text-[10px] text-muted-foreground">Expires {formatDateTime(createdInvitation.expiresAt)}.</p>
            <button
              type="button"
              onClick={() => { setCreatedInvitation(null); setCopyState("idle"); }}
              className="mt-3 text-[10px] font-semibold text-muted-foreground hover:text-foreground"
            >
              Dismiss link
            </button>
          </div>
        ) : null}
      </section>

      <section className="rounded-xl border border-border bg-card p-3.5 sm:p-4">
        <label className="block">
          <span className="text-[10px] font-semibold text-muted-foreground">Invitation status</span>
          <select
            value={status}
            onChange={(event) => changeStatus(event.target.value as StatusFilter)}
            className="mt-1.5 h-10 w-full rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-brand-teal focus:ring-2 focus:ring-brand-teal/15 sm:max-w-xs"
          >
            <option value="ALL">All statuses</option>
            <option value="PENDING">Pending</option>
            <option value="ACCEPTED">Accepted</option>
            <option value="REVOKED">Revoked</option>
            <option value="EXPIRED">Expired</option>
          </select>
        </label>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <p>{loading ? "Loading invitations…" : error ? "Invitations unavailable" : total + " invitation" + (total === 1 ? "" : "s") + " found"}</p>
        <p>Pending links are valid for seven days</p>
      </div>

      {loading ? (
        <section className="overflow-hidden rounded-xl border border-border bg-card">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="flex animate-pulse items-center gap-3 border-b border-border p-4 last:border-0">
              <div className="size-9 rounded-lg bg-muted" />
              <div className="flex-1 space-y-2"><div className="h-3 w-44 rounded bg-muted" /><div className="h-2.5 w-32 rounded bg-muted" /></div>
              <div className="h-6 w-20 rounded-full bg-muted" />
            </div>
          ))}
        </section>
      ) : error ? (
        <section className="rounded-xl border border-status-danger/40 bg-card px-5 py-12 text-center">
          <AlertCircle className="mx-auto size-7 text-status-danger" />
          <h2 className="mt-3 text-sm font-semibold text-foreground">Invitations could not be loaded</h2>
          <p className="mx-auto mt-1 max-w-lg text-xs leading-5 text-muted-foreground">{error}</p>
          <button type="button" onClick={retry} className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground">
            <RotateCw className="size-3.5" />Retry
          </button>
        </section>
      ) : !data?.items.length ? (
        <section className="rounded-xl border border-dashed border-border bg-card px-5 py-14 text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-xl bg-brand-accent text-brand-accent-foreground"><Mail className="size-5" /></span>
          <h2 className="mt-3 text-sm font-semibold text-foreground">No invitations found</h2>
          <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-muted-foreground">
            {status === "ALL" ? "Invitations you create will appear here." : "There are no invitations with this status."}
          </p>
          {status !== "ALL" ? (
            <button type="button" onClick={() => changeStatus("ALL")} className="mt-4 text-xs font-semibold text-brand-teal hover:underline">Show all invitations</button>
          ) : null}
        </section>
      ) : (
        <section className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="hidden grid-cols-[minmax(180px,1.4fr)_150px_115px_145px_100px_24px] gap-3 border-b border-border bg-muted/60 px-4 py-3 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground md:grid">
            <span>Invitee</span><span>Role</span><span>Status</span><span>Created</span><span>Expires</span><span />
          </div>
          <div className="divide-y divide-border">
            {data.items.map((invitation) => (
              <Link
                key={invitation.id}
                href={basePath + "/invitations/" + invitation.id}
                className="grid gap-2 px-4 py-4 transition hover:bg-muted/40 md:grid-cols-[minmax(180px,1.4fr)_150px_115px_145px_100px_24px] md:items-center md:gap-3"
              >
                <span className="min-w-0 pl-0">
                  <span className="block truncate text-xs font-semibold text-foreground">{invitation.email}</span>
                  <span className="mt-0.5 block truncate text-[10px] text-muted-foreground">#{invitation.id.slice(-10).toUpperCase()}</span>
                </span>
                <span className="pl-0 text-[10px] text-muted-foreground">{roleLabel(invitation.role)}</span>
                <span className="pl-0"><StatusPill status={invitation.status} /></span>
                <span className="pl-0 text-[10px] text-muted-foreground">{formatDateTime(invitation.createdAt)}</span>
                <span className="pl-0 text-[10px] text-muted-foreground"> {formatDateTime(invitation.expiresAt)}</span>
                <span className="hidden justify-end text-sm text-muted-foreground md:flex">›</span>
                <span className="pl-0 text-[10px] font-semibold text-brand-teal md:hidden">View invitation</span>
              </Link>
            ))}
          </div>
          <div className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[10px] text-muted-foreground">
              Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {total}
            </p>
            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button type="button" disabled={page <= 1 || loading} onClick={() => { setLoading(true); setPage((value) => Math.max(1, value - 1)); }} className="inline-flex h-8 items-center gap-1 rounded-lg border border-border px-3 text-[10px] font-medium text-muted-foreground disabled:opacity-40">
                <ChevronLeft className="size-3.5" />Previous
              </button>
              <span className="min-w-16 text-center text-[10px] font-medium text-foreground">Page {page} / {totalPages}</span>
              <button type="button" disabled={page >= totalPages || loading} onClick={() => { setLoading(true); setPage((value) => Math.min(totalPages, value + 1)); }} className="inline-flex h-8 items-center gap-1 rounded-lg border border-border px-3 text-[10px] font-medium text-muted-foreground disabled:opacity-40">
                Next<ChevronRight className="size-3.5" />
              </button>
            </div>
          </div>
        </section>
      )}

      <p className="text-[10px] leading-5 text-muted-foreground">
        Invitations are not emailed automatically. Share the creation link with the intended person. Acceptance requires a verified PASSENGER account using the invited email address.
      </p>
    </div>
  );
}
