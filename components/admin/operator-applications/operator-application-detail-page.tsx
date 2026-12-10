"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertCircle, ArrowLeft, Building2, CheckCircle2, Clock3,
  LoaderCircle, Mail, MapPin, Phone, ShieldCheck, XCircle,
} from "lucide-react";
import { ApiError } from "@/lib/api-client";
import {
  approveOperatorApplication, getOperatorApplication, rejectOperatorApplication,
  type OperatorApplication,
} from "@/lib/admin-api";

function formatDate(value?: string) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-BD", { dateStyle: "long", timeStyle: "short" }).format(date);
}

function StatusPill({ status }: { status: OperatorApplication["status"] }) {
  const styles: Record<OperatorApplication["status"], string> = {
    PENDING: "bg-status-warning-soft text-status-warning",
    APPROVED: "bg-status-success-soft text-status-success",
    REJECTED: "bg-status-danger-soft text-status-danger",
    SUSPENDED: "bg-muted text-muted-foreground",
  };
  return <span className={["inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold", styles[status]].join(" ")}>{status}</span>;
}

function InfoCard({
  label, value, icon,
}: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-card p-3.5">
      <p className="flex items-center gap-1.5 text-[10px] font-medium text-muted-foreground">{icon}{label}</p>
      <p className="mt-1.5 break-words text-xs font-semibold text-foreground">{value || "Not provided"}</p>
    </div>
  );
}

export default function OperatorApplicationDetailPage() {
  const params = useParams<{ applicationId: string }>();
  const applicationId = params.applicationId;
  const [application, setApplication] = useState<OperatorApplication | null>(null);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [rejectPanelOpen, setRejectPanelOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [isApproving, setIsApproving] = useState(false);
  const [isRejecting, setIsRejecting] = useState(false);

  const loading = loadedId !== applicationId;

  useEffect(() => {
    const controller = new AbortController();
    getOperatorApplication(applicationId, controller.signal)
      .then((record) => {
        setApplication(record);
        setLoadError(null);
        setLoadedId(applicationId);
      })
      .catch((requestError: unknown) => {
        if (requestError instanceof Error && requestError.name === "AbortError") return;
        setLoadError(requestError instanceof Error ? requestError.message : "The application could not be loaded.");
        setLoadedId(applicationId);
      });
    return () => controller.abort();
  }, [applicationId]);

  async function approve() {
    if (!application || application.status !== "PENDING") return;
    const confirmed = window.confirm(
      "Approve " + application.companyName + "?\n\nThis approves the operator and creates an OPERATOR_OWNER membership for the applicant. Their global account role remains PASSENGER.",
    );
    if (!confirmed) return;

    setIsApproving(true);
    setActionError(null);
    setSuccessMessage(null);
    try {
      const updated = await approveOperatorApplication(application.id);
      setApplication(updated);
      setRejectPanelOpen(false);
      setSuccessMessage("Application approved. An active OPERATOR_OWNER membership was created for the applicant. Their global account role remains PASSENGER.");
    } catch (requestError) {
      setActionError(requestError instanceof ApiError && requestError.status === 409
        ? requestError.message + " The application may have already been reviewed, or the applicant account may not be eligible."
        : requestError instanceof Error ? requestError.message : "The application could not be approved.");
    } finally {
      setIsApproving(false);
    }
  }

  async function reject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!application || application.status !== "PENDING") return;
    const reason = rejectionReason.trim();
    if (!reason || reason.length > 500) {
      setActionError("Enter a rejection reason between 1 and 500 characters.");
      return;
    }

    setIsRejecting(true);
    setActionError(null);
    setSuccessMessage(null);
    try {
      const updated = await rejectOperatorApplication(application.id, reason);
      setApplication(updated);
      setRejectPanelOpen(false);
      setSuccessMessage("Application rejected. The reason has been saved with the review record.");
    } catch (requestError) {
      setActionError(requestError instanceof ApiError && requestError.status === 409
        ? requestError.message + " The application may have already been reviewed."
        : requestError instanceof Error ? requestError.message : "The application could not be rejected.");
    } finally {
      setIsRejecting(false);
    }
  }

  if (loading) {
    return <div className="space-y-4"><div className="h-4 w-32 animate-pulse rounded bg-muted" /><div className="h-8 w-72 animate-pulse rounded bg-muted" /><div className="h-36 animate-pulse rounded-xl bg-muted" /><div className="grid gap-3 sm:grid-cols-2"><div className="h-24 animate-pulse rounded-xl bg-muted" /><div className="h-24 animate-pulse rounded-xl bg-muted" /></div></div>;
  }

  if (loadError || !application) {
    return (
      <section className="rounded-xl border border-status-danger/40 bg-card px-5 py-12 text-center">
        <AlertCircle className="mx-auto size-7 text-status-danger" />
        <h1 className="mt-3 text-sm font-semibold text-foreground">Application unavailable</h1>
        <p className="mx-auto mt-1 max-w-lg text-xs leading-5 text-muted-foreground">{loadError || "This operator application could not be found."}</p>
        <Link href="/admin/operator-applications" className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg border border-border px-4 text-xs font-semibold text-foreground hover:bg-muted"><ArrowLeft className="size-3.5" />Back to applications</Link>
      </section>
    );
  }

  const pending = application.status === "PENDING";

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link href="/admin/operator-applications" className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground transition hover:text-foreground"><ArrowLeft className="size-3.5" />All applications</Link>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">{application.companyName}</h1>
            <StatusPill status={application.status} />
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">Application submitted {formatDate(application.createdAt)}</p>
        </div>
        {pending ? (
          <div className="flex flex-wrap gap-2 self-start">
            <button type="button" onClick={() => { setRejectPanelOpen((open) => !open); setActionError(null); }}
              disabled={isApproving || isRejecting}
              className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-status-danger/40 px-3.5 text-xs font-semibold text-status-danger transition hover:bg-status-danger-soft disabled:opacity-50">
              <XCircle className="size-3.5" />Reject
            </button>
            <button type="button" onClick={() => void approve()} disabled={isApproving || isRejecting}
              className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-50">
              {isApproving ? <LoaderCircle className="size-3.5 animate-spin" /> : <CheckCircle2 className="size-3.5" />}
              {isApproving ? "Approving..." : "Approve application"}
            </button>
          </div>
        ) : null}
      </div>

      {successMessage ? (
        <div role="status" className="flex items-start gap-2 rounded-lg border border-status-success/40 bg-status-success-soft px-3.5 py-3 text-xs leading-5 text-status-success">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" /><span>{successMessage}</span>
        </div>
      ) : null}
      {actionError ? (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-status-danger/40 bg-status-danger-soft px-3.5 py-3 text-xs leading-5 text-status-danger">
          <AlertCircle className="mt-0.5 size-4 shrink-0" /><span>{actionError}</span>
        </div>
      ) : null}

      {rejectPanelOpen && pending ? (
        <form onSubmit={reject} className="rounded-xl border border-status-danger/30 bg-card p-4 sm:p-5">
          <h2 className="text-sm font-semibold text-foreground">Reject application</h2>
          <p className="mt-1 text-[11px] leading-5 text-muted-foreground">Provide a clear reason. This will be saved with the application so the decision can be understood later.</p>
          <label className="mt-4 block text-xs font-medium text-foreground">
            Rejection reason <span className="text-status-danger">*</span>
            <textarea required minLength={1} maxLength={500} rows={4} value={rejectionReason}
              onChange={(event) => setRejectionReason(event.target.value)}
              placeholder="Explain what is missing or why the application cannot be approved..."
              className="mt-1.5 min-h-24 w-full rounded-lg border border-input bg-background px-3 py-2.5 text-xs leading-5 text-foreground outline-none transition placeholder:text-muted-foreground focus:border-brand-teal focus:ring-2 focus:ring-brand-teal/15" />
          </label>
          <div className="mt-1 flex justify-end text-[10px] text-muted-foreground">{rejectionReason.trim().length}/500 characters</div>
          <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => { setRejectPanelOpen(false); setRejectionReason(""); setActionError(null); }}
              disabled={isRejecting} className="inline-flex h-9 items-center justify-center rounded-lg border border-border px-3.5 text-xs font-medium text-muted-foreground hover:bg-muted disabled:opacity-50">Cancel</button>
            <button type="submit" disabled={isRejecting || !rejectionReason.trim() || rejectionReason.trim().length > 500}
              className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-status-danger px-3.5 text-xs font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50">
              {isRejecting ? <LoaderCircle className="size-3.5 animate-spin" /> : <XCircle className="size-3.5" />}
              {isRejecting ? "Rejecting..." : "Confirm rejection"}
            </button>
          </div>
        </form>
      ) : null}

      <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
        <div className="mb-4 flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-lg bg-brand-accent text-brand-accent-foreground"><Building2 className="size-4" /></span>
          <div><h2 className="text-sm font-semibold text-foreground">Operator information</h2><p className="mt-0.5 text-[10px] text-muted-foreground">Company details provided by the applicant.</p></div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <InfoCard label="Company name" value={application.companyName} />
          <InfoCard label="Registration number" value={application.registrationNumber} />
          <InfoCard label="Contact email" value={application.contactEmail} icon={<Mail className="size-3" />} />
          <InfoCard label="Contact phone" value={application.contactPhone} icon={<Phone className="size-3" />} />
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
        <div className="mb-4 flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-lg bg-brand-accent text-brand-accent-foreground"><MapPin className="size-4" /></span>
          <div><h2 className="text-sm font-semibold text-foreground">Business address</h2><p className="mt-0.5 text-[10px] text-muted-foreground">Registered operating area and street address.</p></div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <InfoCard label="City" value={application.address.city} />
          <InfoCard label="Area" value={application.address.area} />
          <div className="sm:col-span-2"><InfoCard label="Street address" value={application.address.streetAddress ?? "Not provided"} /></div>
        </div>
      </section>

      {!pending ? (
        <section className="rounded-xl border border-border bg-muted/30 p-4 sm:p-5">
          <div className="flex items-center gap-2">
            <Clock3 className="size-4 text-muted-foreground" />
            <h2 className="text-sm font-semibold text-foreground">Review record</h2>
          </div>
          <dl className="mt-3 grid gap-3 sm:grid-cols-2">
            <div><dt className="text-[10px] text-muted-foreground">Reviewed at</dt><dd className="mt-1 text-xs font-medium text-foreground">{formatDate(application.reviewedAt)}</dd></div>
            <div><dt className="text-[10px] text-muted-foreground">Last updated</dt><dd className="mt-1 text-xs font-medium text-foreground">{formatDate(application.updatedAt)}</dd></div>
          </dl>
          {application.rejectionReason ? (
            <div className="mt-4 rounded-lg border border-status-danger/30 bg-status-danger-soft p-3">
              <p className="text-[10px] font-semibold text-status-danger">Rejection reason</p>
              <p className="mt-1 text-xs leading-5 text-status-danger">{application.rejectionReason}</p>
            </div>
          ) : null}
        </section>
      ) : (
        <section className="rounded-xl border border-border bg-muted/30 p-4">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand-teal" />
            <div>
              <h2 className="text-xs font-semibold text-foreground">What approval does</h2>
              <p className="mt-1 text-[10px] leading-5 text-muted-foreground">
                Approval changes the operator status to APPROVED and creates an active OPERATOR_OWNER membership for the applicant in one database transaction. The applicant keeps the global PASSENGER account role. Approval does not create a separate login.
              </p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
