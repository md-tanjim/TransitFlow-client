"use client";

import Link from "next/link";

import RouteForm from "@/components/operator/routes/route-form";
import { hasOperatorPermission } from "@/lib/operator-api";
import { useOperatorMembership } from "@/components/operator/workspace/operator-membership-context";

export default function RouteCreatePage() {
  const membership = useOperatorMembership();

  if (!membership) return <p className="text-xs text-muted-foreground">Verifying operator access…</p>;

  if (!hasOperatorPermission(membership.role, "route:create")) {
    return (
      <section className="rounded-xl border border-border bg-card px-5 py-12 text-center">
        <h1 className="text-sm font-semibold text-foreground">Route creation is restricted</h1>
        <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-muted-foreground">
          Your membership can view route records, but only an operator owner or manager can add or change routes.
        </p>
        <Link href={"/operator/" + encodeURIComponent(membership.operatorId) + "/routes"} className="mt-4 inline-flex h-9 items-center rounded-lg border border-border px-4 text-xs font-semibold text-foreground hover:bg-muted">
          Back to routes
        </Link>
      </section>
    );
  }

  return <RouteForm operatorId={membership.operatorId} />;
}
