"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertCircle, Mail, RotateCw, ShieldCheck, Trash2, Users } from "lucide-react";

import { ApiError } from "@/lib/api-client";
import {
  listOperatorStaff,
  removeOperatorStaff,
  type OperatorStaffMember,
} from "@/lib/operator-api";
import { useOperatorMembership } from "@/components/operator/workspace/operator-membership-context";

const PAGE_SIZE = 10;

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "medium",
    timeZone: "Asia/Dhaka",
  }).format(date);
}

function roleLabel(role: OperatorStaffMember["role"]) {
  return role === "OPERATOR_MANAGER" ? "Operator Manager" : "Counter Agent";
}

export default function TeamPage() {
  const membership = useOperatorMembership();
  const operatorId = membership?.operatorId;
  const [data, setData] = useState<{
    items: OperatorStaffMember[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  } | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [removingUserId, setRemovingUserId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!operatorId || membership?.role !== "OPERATOR_OWNER") return;
    const controller = new AbortController();

    listOperatorStaff(operatorId, page, PAGE_SIZE, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setData(result);
        setError(null);
      })
      .catch((requestError: unknown) => {
        if (controller.signal.aborted || (requestError instanceof Error && requestError.name === "AbortError")) return;
        setError(
          requestError instanceof ApiError && requestError.status === 403
            ? "Only the active operator owner can manage team members."
            : requestError instanceof Error
              ? requestError.message
              : "Team members could not be loaded.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [operatorId, membership?.role, page, retryKey]);

  async function handleRemove(member: OperatorStaffMember) {
    if (!operatorId || removingUserId) return;
    const confirmed = window.confirm(
      "Remove " + member.name + " (" + member.email + ") from this operator? " +
      "This only removes their membership in this company. Their TransitFlow account and memberships in other operators will remain unchanged.",
    );
    if (!confirmed) return;

    setRemovingUserId(member.id);
    setActionError(null);
    try {
      await removeOperatorStaff(operatorId, member.id);
      if (data?.items.length === 1 && page > 1) {
        setLoading(true);
        setPage((value) => Math.max(1, value - 1));
      } else {
        setLoading(true);
        setRetryKey((value) => value + 1);
      }
    } catch (requestError) {
      setActionError(
        requestError instanceof ApiError && requestError.status === 409
          ? requestError.message + " Refresh the team list before trying again."
          : requestError instanceof Error
            ? requestError.message
            : "The staff membership could not be removed.",
      );
    } finally {
      setRemovingUserId(null);
    }
  }

  function retry() {
    setLoading(true);
    setError(null);
    setRetryKey((value) => value + 1);
  }

  const basePath = operatorId ? "/operator/" + encodeURIComponent(operatorId) : "/operator";
  const total = data?.pagination.total ?? 0;
  const totalPages = Math.max(1, data?.pagination.totalPages ?? 1);

  if (!membership) {
    return <p className="text-xs text-muted-foreground">Verifying operator access…</p>;
  }

  if (membership.role !== "OPERATOR_OWNER") {
    return (
      <section className="rounded-xl border border-border bg-card px-5 py-12 text-center">
        <ShieldCheck className="mx-auto size-7 text-status-warning" />
        <h1 className="mt-3 text-sm font-semibold text-foreground">Owner access required</h1>
        <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-muted-foreground">
          Only the active owner of this operator can view or remove team memberships.
        </p>
        <Link href={basePath + "/dashboard"} className="mt-4 inline-flex h-9 items-center rounded-lg border border-border px-4 text-xs font-semibold text-foreground">
          Back to workspace
        </Link>
      </section>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-teal">People and access</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-foreground">Team</h1>
          <p className="mt-1.5 max-w-xl text-xs leading-5 text-muted-foreground">
            Manage the active Manager and Counter Agent memberships for this operator.
          </p>
        </div>
        <Link
          href={basePath + "/invitations"}
          className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90"
        >
          <Mail className="size-4" />Manage invitations
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between">
            <span className="flex size-9 items-center justify-center rounded-lg bg-brand-accent text-brand-accent-foreground"><Users className="size-4" /></span>
            <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Active staff</span>
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums text-foreground">{loading ? "—" : total.toLocaleString()}</p>
          <p className="mt-1 text-[10px] text-muted-foreground">Managers and Counter Agents</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between">
            <span className="flex size-9 items-center justify-center rounded-lg bg-brand-accent text-brand-accent-foreground"><ShieldCheck className="size-4" /></span>
            <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Owner access</span>
          </div>
          <p className="mt-3 text-sm font-semibold text-foreground">You are the operator owner</p>
          <p className="mt-1 text-[10px] text-muted-foreground">The owner is managed through operator approval, not the staff list.</p>
        </div>
      </div>

      {actionError ? (
        <p role="alert" className="rounded-lg border border-status-danger/30 bg-status-danger-soft/30 px-3 py-2.5 text-xs text-status-danger">
          {actionError}
        </p>
      ) : null}

      {loading ? (
        <section className="overflow-hidden rounded-xl border border-border bg-card">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="flex animate-pulse items-center gap-3 border-b border-border p-4 last:border-0">
              <div className="size-9 rounded-full bg-muted" />
              <div className="flex-1 space-y-2"><div className="h-3 w-40 rounded bg-muted" /><div className="h-2.5 w-52 rounded bg-muted" /></div>
              <div className="h-7 w-20 rounded bg-muted" />
            </div>
          ))}
        </section>
      ) : error ? (
        <section className="rounded-xl border border-status-danger/40 bg-card px-5 py-12 text-center">
          <AlertCircle className="mx-auto size-7 text-status-danger" />
          <h2 className="mt-3 text-sm font-semibold text-foreground">Team could not be loaded</h2>
          <p className="mx-auto mt-1 max-w-lg text-xs leading-5 text-muted-foreground">{error}</p>
          <button type="button" onClick={retry} className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground">
            <RotateCw className="size-3.5" />Retry
          </button>
        </section>
      ) : !data?.items.length ? (
        <section className="rounded-xl border border-dashed border-border bg-card px-5 py-14 text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-xl bg-brand-accent text-brand-accent-foreground"><Users className="size-5" /></span>
          <h2 className="mt-3 text-sm font-semibold text-foreground">No active staff yet</h2>
          <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-muted-foreground">
            Invite a Manager or Counter Agent to start building your operator team. The owner is not included in this list.
          </p>
          <Link href={basePath + "/invitations"} className="mt-4 inline-flex h-9 items-center rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground">
            Create an invitation
          </Link>
        </section>
      ) : (
        <section className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="hidden grid-cols-[minmax(180px,1.4fr)_minmax(170px,1.2fr)_150px_125px_100px] gap-3 border-b border-border bg-muted/60 px-4 py-3 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground md:grid">
            <span>Team member</span><span>Email</span><span>Membership role</span><span>Joined</span><span className="text-right">Action</span>
          </div>
          <div className="divide-y divide-border">
            {data.items.map((member) => (
              <article key={member.id} className="grid gap-3 px-4 py-4 md:grid-cols-[minmax(180px,1.4fr)_minmax(170px,1.2fr)_150px_125px_100px] md:items-center">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-accent text-xs font-semibold text-brand-accent-foreground">
                    {(member.name.trim()[0] || member.email[0] || "?").toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-foreground">{member.name || "TransitFlow user"}</p>
                    <p className="mt-0.5 text-[10px] text-muted-foreground md:hidden">{member.email}</p>
                  </div>
                </div>
                <p className="hidden break-all text-[11px] text-muted-foreground md:block">{member.email}</p>
                <span className="pl-12 text-[10px] font-medium text-foreground md:pl-0">
                  {roleLabel(member.role)}
                </span>
                <span className="pl-12 text-[10px] text-muted-foreground md:pl-0">{formatDate(member.createdAt)}</span>
                <div className="pl-12 md:pl-0 md:text-right">
                  <button
                    type="button"
                    disabled={Boolean(removingUserId)}
                    onClick={() => void handleRemove(member)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-md border border-status-danger/30 px-2.5 text-[10px] font-semibold text-status-danger transition hover:bg-status-danger-soft disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Trash2 className="size-3.5" />
                    {removingUserId === member.id ? "Removing…" : "Remove"}
                  </button>
                </div>
              </article>
            ))}
          </div>
          <div className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[10px] text-muted-foreground">
              Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {total}
            </p>
            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button type="button" disabled={page <= 1} onClick={() => { setLoading(true); setPage((value) => Math.max(1, value - 1)); }} className="inline-flex h-8 items-center rounded-lg border border-border px-3 text-[10px] font-medium text-muted-foreground disabled:opacity-40">Previous</button>
              <span className="min-w-16 text-center text-[10px] font-medium text-foreground">Page {page} / {totalPages}</span>
              <button type="button" disabled={page >= totalPages} onClick={() => { setLoading(true); setPage((value) => Math.min(totalPages, value + 1)); }} className="inline-flex h-8 items-center rounded-lg border border-border px-3 text-[10px] font-medium text-muted-foreground disabled:opacity-40">Next</button>
            </div>
          </div>
        </section>
      )}

      <p className="text-[10px] leading-5 text-muted-foreground">
        Removing a member only changes their membership in this operator. Their global TransitFlow account and memberships in other operators remain untouched.
      </p>
    </div>
  );
}
