"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, LayoutDashboard, MapPinned, ShieldCheck } from "lucide-react";

import { RequireGlobalRole } from "@/components/auth/require-global-role";
import GlobalFooter from "@/components/layout/global-footer";
import WorkspaceTopbar from "@/components/layout/workspace-topbar";

const NAV_ITEMS = [
  { href: "/admin/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/locations", label: "Locations", icon: MapPinned },
  { href: "/admin/operator-applications", label: "Operator Applications", icon: Building2 },
] as const;

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <RequireGlobalRole allowedRoles={["PLATFORM_ADMIN"]}>
      <div className="flex min-h-screen flex-col bg-background">
        <WorkspaceTopbar workspaceLabel="Platform Admin" />
        <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col px-4 py-5 sm:px-6 lg:flex-row lg:gap-6 lg:py-7">
          <aside className="mb-5 shrink-0 lg:mb-0 lg:w-60">
            <div className="mb-4 hidden px-3 lg:block">
              <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                <ShieldCheck className="size-4 text-brand-teal" />
                Administration
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground">Platform management</p>
            </div>
            <nav aria-label="Admin navigation" className="flex gap-2 overflow-x-auto lg:flex-col">
              {NAV_ITEMS.map((item) => {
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
    </RequireGlobalRole>
  );
}
