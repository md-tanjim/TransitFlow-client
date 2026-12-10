"use client";

import Link from "next/link";

import BusForm from "@/components/operator/buses/bus-form";
import { hasOperatorPermission } from "@/lib/operator-api";
import { useOperatorMembership } from "@/components/operator/workspace/operator-membership-context";

export default function BusCreatePage() {
  const membership = useOperatorMembership();

  if (!membership) {
    return <p className="text-xs text-muted-foreground">Verifying operator access...</p>;
  }

  if (!hasOperatorPermission(membership.role, "bus:create")) {
    return (
      <section className="rounded-xl border border-border bg-card px-5 py-12 text-center">
        <h1 className="text-sm font-semibold text-foreground">Bus creation is restricted</h1>
        <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-muted-foreground">
          Your membership can view fleet records, but only an operator owner or manager can add or change vehicles.
        </p>
        <Link href={"/operator/" + encodeURIComponent(membership.operatorId) + "/buses"} className="mt-4 inline-flex h-9 items-center rounded-lg border border-border px-4 text-xs font-semibold text-foreground hover:bg-muted">
          Back to buses
        </Link>
      </section>
    );
  }

  return <BusForm operatorId={membership.operatorId} />;
}
