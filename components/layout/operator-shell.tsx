"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BusFront, CalendarClock, ClipboardList, LayoutDashboard, Mail, Route as RouteIcon, Ticket, Users } from "lucide-react";
import { useEffect, useState } from "react";

import { RequireGlobalRole } from "@/components/auth/require-global-role";
import GlobalFooter from "@/components/layout/global-footer";
import WorkspaceTopbar from "@/components/layout/workspace-topbar";
import { ApiError } from "@/lib/api-client";
import {
  getMyOperatorMemberships,
  hasOperatorPermission,
  type MyOperatorMembership,
  type OperatorPermission,
} from "@/lib/operator-api";
import { OperatorMembershipProvider } from "@/components/operator/workspace/operator-membership-context";

type NavItem = { href: string; label: string; icon: typeof LayoutDashboard; permission?: OperatorPermission; ownerOnly?: boolean };

function OperatorShellContent({
  operatorId,
  children,
}: {
  operatorId: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [membership, setMembership] = useState<MyOperatorMembership | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    getMyOperatorMemberships(controller.signal)
      .then((result) => {
        const selected = result.items.find((item) => item.operatorId === operatorId);
        if (!selected) {
          setMembership(null);
          setError("Your account does not have an active membership in this operator.");
          return;
        }
        setMembership(selected);
        setError(null);
      })
      .catch((requestError: unknown) => {
        if (controller.signal.aborted) return;
        setError(
          requestError instanceof ApiError
            ? requestError.message
            : "Unable to verify your operator membership. Please try again.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [operatorId]);

  const prefix = "/operator/" + encodeURIComponent(operatorId);
  const candidates: NavItem[] = [
    { href: prefix + "/dashboard", label: "Overview", icon: LayoutDashboard },
    { href: prefix + "/buses", label: "Buses", icon: BusFront, permission: "bus:read" },
    { href: prefix + "/routes", label: "Routes", icon: RouteIcon, permission: "route:read" },
    { href: prefix + "/schedules", label: "Schedules", icon: CalendarClock, permission: "schedule:read" },
    { href: prefix + "/trips", label: "Trips", icon: ClipboardList, permission: "trip:read" },
    { href: prefix + "/bookings", label: "Bookings", icon: Ticket, permission: "booking:read" },
    { href: prefix + "/team", label: "Team", icon: Users, ownerOnly: true },
    { href: prefix + "/invitations", label: "Invitations", icon: Mail, ownerOnly: true },
  ];
  const navItems: NavItem[] = membership
    ? candidates.filter(
        (item) =>
          (!item.ownerOnly || membership.role === "OPERATOR_OWNER") &&
          (!item.permission || hasOperatorPermission(membership.role, item.permission)),
      )
    : [];

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-5">
        <div className="rounded-xl border border-border bg-card px-6 py-7 text-center shadow-sm">
          <div className="mx-auto size-6 animate-spin rounded-full border-2 border-border border-t-brand-teal" />
          <p className="mt-3 text-sm font-medium text-foreground">Loading operator workspace...</p>
          <p className="mt-1 text-xs text-muted-foreground">Verifying your active company membership.</p>
        </div>
      </main>
    );
  }

  if (error || !membership) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-5 py-10">
        <section className="w-full max-w-md rounded-xl border border-border bg-card p-6 text-center">
          <h1 className="text-lg font-semibold text-foreground">Operator access unavailable</h1>
          <p role="alert" className="mt-2 text-sm leading-6 text-muted-foreground">
            {error || "No active membership was found for this operator."}
          </p>
          <Link href="/operator" className="mt-5 inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground">
            Choose another workspace
          </Link>
        </section>
      </main>
    );
  }

  return (
    <OperatorMembershipProvider membership={membership}>
      <div className="flex min-h-screen flex-col bg-background">
        <WorkspaceTopbar
          workspaceLabel={membership.operator.companyName}
          showWorkspaceSwitcher
        />
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col px-4 py-5 sm:px-6 lg:flex-row lg:gap-6 lg:py-7">
        <aside className="mb-5 shrink-0 lg:mb-0 lg:w-60">
          <div className="mb-4 hidden px-3 lg:block">
            <p className="text-xs font-semibold text-foreground">{membership.operator.companyName}</p>
            <p className="mt-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
              {membership.role.replaceAll("_", " ")}
            </p>
          </div>
          <nav aria-label="Operator navigation" className="flex gap-2 overflow-x-auto lg:flex-col">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href || pathname.startsWith(item.href + "/");
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={[
                    "inline-flex min-h-10 shrink-0 items-center gap-2.5 rounded-lg px-3 text-xs font-medium transition lg:w-full",
                    active
                      ? "bg-brand-accent text-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  ].join(" ")}
                >
                  <Icon className="size-4 shrink-0" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </aside>

        <main className="min-w-0 flex-1">
          <div className="min-h-[560px] rounded-xl border border-border bg-card p-4 shadow-sm sm:p-6 lg:p-7">
            {children}
          </div>
        </main>
      </div>
        <GlobalFooter />
      </div>
    </OperatorMembershipProvider>
  );
}

export default function OperatorShell({
  operatorId,
  children,
}: {
  operatorId: string;
  children: React.ReactNode;
}) {
  return (
    <RequireGlobalRole allowedRoles={["PASSENGER"]}>
      <OperatorShellContent operatorId={operatorId}>{children}</OperatorShellContent>
    </RequireGlobalRole>
  );
}
