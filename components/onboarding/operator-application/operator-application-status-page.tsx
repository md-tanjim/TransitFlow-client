"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle, ArrowLeft, Building2, CalendarClock, CheckCircle2,
  Clock3, MapPin, RefreshCw, ShieldAlert, XCircle,
} from "lucide-react";

import { RequireGlobalRole } from "@/components/auth/require-global-role";
import GlobalFooter from "@/components/layout/global-footer";
import GlobalNavbar from "@/components/layout/global-navbar";
import { getMyOperatorApplication } from "@/lib/onboarding-api";
import type { OperatorApplication } from "@/lib/admin-api";

function formatDate(value?: string) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-BD", { dateStyle: "medium", timeStyle: "short" }).format(date);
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

function StatusMessage({ application }: { application: OperatorApplication }) {
  const config = {
    PENDING: {
      icon: <Clock3 className="size-5" />,
      title: "Application under review",
      body: "Your application has been received and is waiting for a platform administrator to review it. You can continue using your passenger account while it is pending.",
      color: "text-status-warning",
    },
    APPROVED: {
      icon: <CheckCircle2 className="size-5" />,
      title: "Your operator application is approved",
      body: "TransitFlow created an active OPERATOR_OWNER membership for this business. Your global account remains PASSENGER and you continue using the same login credentials.",
      color: "text-status-success",
    },
    REJECTED: {
      icon: <XCircle className="size-5" />,
      title: "Application was rejected",
      body: "The platform administrator reviewed this application and recorded the reason below. You may submit a new application with updated information.",
      color: "text-status-danger",
    },
    SUSPENDED: {
      icon: <ShieldAlert className="size-5" />,
      title: "Operator currently suspended",
      body: "This operator is suspended and its operational access is restricted. A platform administrator must provide the next steps.",
      color: "text-muted-foreground",
    },
  }[application.status];

  return (
    <section className="rounded-xl border border-border bg-card p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className={["flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted", config.color].join(" ")}>{config.icon}</span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2"><h2 className="text-sm font-semibold text-foreground">{config.title}</h2><StatusPill status={application.status} /></div>
          <p className="mt-1.5 text-xs leading-5 text-muted-foreground">{config.body}</p>
        </div>
      </div>
    </section>
  );
}

export default function OperatorApplicationStatusPage() {
  const [application, setApplication] = useState<OperatorApplication | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getMyOperatorApplication(controller.signal)
      .then((record) => { setApplication(record); setError(null); })
      .catch((requestError: unknown) => {
        if (requestError instanceof Error && requestError.name === "AbortError") return;
        setError(requestError instanceof Error ? requestError.message : "Your application status could not be loaded.");
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [retryKey]);

  return (
    <RequireGlobalRole allowedRoles={["PASSENGER"]}>
      <div className="flex min-h-screen flex-col bg-background">
        <GlobalNavbar />
        <main className="flex-1 px-4 py-8 sm:px-6 sm:py-12">
          <div className="mx-auto w-full max-w-3xl">
            <Link href="/" className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground transition hover:text-foreground"><ArrowLeft className="size-3.5" />Back to TransitFlow</Link>
            <div className="mt-4 mb-6">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-teal">Operator onboarding</p>
              <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-foreground">Application status</h1>
              <p className="mt-1.5 text-xs leading-5 text-muted-foreground">View the latest operator application associated with your account.</p>
            </div>

            {loading ? (
              <div className="space-y-3"><div className="h-28 animate-pulse rounded-xl bg-muted" /><div className="h-52 animate-pulse rounded-xl bg-muted" /></div>
            ) : error ? (
              <section role="alert" className="rounded-xl border border-status-danger/40 bg-card px-5 py-10 text-center">
                <AlertCircle className="mx-auto size-6 text-status-danger" />
                <h2 className="mt-3 text-sm font-semibold text-foreground">Could not load application</h2>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">{error}</p>
                <button type="button" onClick={() => { setLoading(true); setError(null); setRetryKey((value) => value + 1); }}
                  className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground"><RefreshCw className="size-3.5" />Retry</button>
              </section>
            ) : !application ? (
              <section className="rounded-xl border border-dashed border-border bg-card px-5 py-12 text-center">
                <span className="mx-auto flex size-12 items-center justify-center rounded-xl bg-brand-accent text-brand-accent-foreground"><Building2 className="size-5" /></span>
                <h2 className="mt-3 text-sm font-semibold text-foreground">No operator application yet</h2>
                <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-muted-foreground">Submit your transport business details to start the operator approval process.</p>
                <Link href="/operator/apply" className="mt-4 inline-flex h-9 items-center justify-center rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground">Apply as an operator</Link>
              </section>
            ) : (
              <div className="space-y-4">
                <StatusMessage application={application} />

                <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
                  <div className="mb-4 flex items-center gap-2.5">
                    <span className="flex size-8 items-center justify-center rounded-lg bg-brand-accent text-brand-accent-foreground"><Building2 className="size-4" /></span>
                    <div><h2 className="text-sm font-semibold text-foreground">Submitted business details</h2><p className="mt-0.5 text-[10px] text-muted-foreground">Your latest submitted application.</p></div>
                  </div>
                  <dl className="grid gap-4 sm:grid-cols-2">
                    <div><dt className="text-[10px] text-muted-foreground">Company name</dt><dd className="mt-1 text-xs font-semibold text-foreground">{application.companyName}</dd></div>
                    <div><dt className="text-[10px] text-muted-foreground">Registration number</dt><dd className="mt-1 text-xs font-semibold text-foreground">{application.registrationNumber}</dd></div>
                    <div><dt className="text-[10px] text-muted-foreground">Contact email</dt><dd className="mt-1 break-all text-xs font-medium text-foreground">{application.contactEmail}</dd></div>
                    <div><dt className="text-[10px] text-muted-foreground">Contact phone</dt><dd className="mt-1 text-xs font-medium text-foreground">{application.contactPhone}</dd></div>
                    <div><dt className="flex items-center gap-1 text-[10px] text-muted-foreground"><MapPin className="size-3" />Business area</dt><dd className="mt-1 text-xs font-medium text-foreground">{application.address.city}, {application.address.area}</dd></div>
                    <div><dt className="flex items-center gap-1 text-[10px] text-muted-foreground"><CalendarClock className="size-3" />Submitted</dt><dd className="mt-1 text-xs font-medium text-foreground">{formatDate(application.createdAt)}</dd></div>
                    {application.address.streetAddress ? <div className="sm:col-span-2"><dt className="text-[10px] text-muted-foreground">Street address</dt><dd className="mt-1 text-xs font-medium text-foreground">{application.address.streetAddress}</dd></div> : null}
                    {application.reviewedAt ? <div><dt className="text-[10px] text-muted-foreground">Reviewed</dt><dd className="mt-1 text-xs font-medium text-foreground">{formatDate(application.reviewedAt)}</dd></div> : null}
                  </dl>
                  {application.rejectionReason ? (
                    <div className="mt-5 rounded-lg border border-status-danger/30 bg-status-danger-soft p-3.5">
                      <p className="text-[10px] font-semibold text-status-danger">Review feedback</p>
                      <p className="mt-1 text-xs leading-5 text-status-danger">{application.rejectionReason}</p>
                    </div>
                  ) : null}
                </section>

                {application.status === "REJECTED" ? (
                  <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs leading-5 text-muted-foreground">You can correct the details and submit a new application.</p>
                    <Link href="/operator/apply" className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground">Submit new application</Link>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </main>
        <GlobalFooter />
      </div>
    </RequireGlobalRole>
  );
}
