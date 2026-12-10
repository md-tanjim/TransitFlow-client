"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Building2, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";

import { RequireGlobalRole } from "@/components/auth/require-global-role";
import GlobalFooter from "@/components/layout/global-footer";
import GlobalNavbar from "@/components/layout/global-navbar";
import { ApiError } from "@/lib/api-client";
import {
  getMyOperatorMemberships,
  type MyOperatorMembership,
} from "@/lib/operator-api";

function operatorStatusClass(status: MyOperatorMembership["operator"]["status"]) {
  switch (status) {
    case "APPROVED":
      return "bg-status-success-soft text-status-success";
    case "SUSPENDED":
      return "bg-status-danger-soft text-status-danger";
    case "PENDING":
      return "bg-status-warning-soft text-status-warning";
    case "REJECTED":
      return "bg-muted text-muted-foreground";
  }
}

function roleLabel(role: MyOperatorMembership["role"]) {
  return role.replaceAll("_", " ");
}

function SelectorContent() {
  const router = useRouter();
  const [memberships, setMemberships] = useState<MyOperatorMembership[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    getMyOperatorMemberships(controller.signal)
      .then(({ items }) => {
        if (controller.signal.aborted) return;

        if (items.length === 1) {
          const onlyMembership = items[0];
          if (onlyMembership) {
            router.replace(
              "/operator/" + encodeURIComponent(onlyMembership.operatorId) + "/dashboard",
            );
            return;
          }
        }

        setMemberships(items);
      })
      .catch((requestError: unknown) => {
        if (controller.signal.aborted) return;
        setError(
          requestError instanceof ApiError
            ? requestError.message
            : "Unable to load your operator workspaces. Please try again.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [retryKey, router]);

  if (loading || memberships === null && !error) {
    return (
      <main className="flex min-h-[65vh] items-center justify-center px-4 py-12">
        <div className="text-center">
          <div className="mx-auto size-7 animate-spin rounded-full border-2 border-border border-t-brand-teal" />
          <p className="mt-4 text-sm font-semibold text-foreground">Loading your workspaces</p>
          <p className="mt-1 text-xs text-muted-foreground">Checking your active company memberships.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-[1080px] px-4 py-10 sm:px-6 lg:py-14">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-teal">
          Operator portal
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Choose a workspace
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Select the company you want to manage. Your access and available tools depend on your role in each company.
        </p>
      </div>

      {error ? (
        <section className="mt-8 rounded-xl border border-status-danger/30 bg-status-danger-soft/30 p-5" aria-live="polite">
          <h2 className="text-sm font-semibold text-foreground">Workspaces could not be loaded</h2>
          <p className="mt-1 text-sm text-muted-foreground">{error}</p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setError(null);
              setMemberships(null);
              setRetryKey((value) => value + 1);
            }}
            className="mt-4 inline-flex h-9 items-center gap-2 rounded-md border border-border bg-card px-3 text-xs font-semibold text-foreground transition hover:bg-muted"
          >
            <RefreshCw className="size-3.5" />
            Try again
          </button>
        </section>
      ) : memberships?.length === 0 ? (
        <section className="mt-8 rounded-xl border border-border bg-card p-6 sm:p-8">
          <span className="flex size-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
            <Building2 className="size-5" />
          </span>
          <h2 className="mt-4 text-lg font-semibold text-foreground">No active operator workspaces</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
            An approved application or an accepted staff invitation gives your account access to an operator workspace. You can check an existing application or start a new one below.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href="/operator/application"
              className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90"
            >
              View application status
              <ArrowRight className="size-3.5" />
            </Link>
            <Link
              href="/operator/apply"
              className="inline-flex h-10 items-center rounded-md border border-border px-4 text-xs font-semibold text-foreground transition hover:bg-muted"
            >
              Apply as an operator
            </Link>
          </div>
        </section>
      ) : (
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {memberships?.map((membership) => (
            <Link
              key={membership.membershipId}
              href={"/operator/" + encodeURIComponent(membership.operatorId) + "/dashboard"}
              className="group rounded-xl border border-border bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-brand-teal/50 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-teal sm:p-6"
            >
              <div className="flex items-start justify-between gap-4">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-accent text-foreground">
                  <Building2 className="size-5" />
                </span>
                <span className={"rounded-full px-2.5 py-1 text-[10px] font-semibold " + operatorStatusClass(membership.operator.status)}>
                  {membership.operator.status}
                </span>
              </div>

              <h2 className="mt-5 text-base font-semibold text-foreground group-hover:text-brand-teal">
                {membership.operator.companyName}
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Registration no. {membership.operator.registrationNumber}
              </p>
              <p className="mt-3 text-xs text-muted-foreground">
                {membership.operator.area}, {membership.operator.city}
              </p>

              <div className="mt-5 flex items-center justify-between border-t border-border pt-4">
                <span className="rounded-full bg-muted px-2.5 py-1 text-[10px] font-semibold tracking-wide text-muted-foreground">
                  {roleLabel(membership.role)}
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-teal">
                  Open workspace
                  <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}

export default function OperatorWorkspaceSelector() {
  return (
    <RequireGlobalRole allowedRoles={["PASSENGER"]}>
      <div className="flex min-h-screen flex-col bg-background">
        <GlobalNavbar />
        <SelectorContent />
        <GlobalFooter />
      </div>
    </RequireGlobalRole>
  );
}
