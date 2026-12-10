"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

import { authClient } from "@/lib/auth-client";

export type GlobalRole = "PASSENGER" | "PLATFORM_ADMIN";

export function RequireGlobalRole({
  allowedRoles,
  children,
}: {
  allowedRoles: readonly GlobalRole[];
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session, isPending } = authClient.useSession();
  const role = session?.user?.role as GlobalRole | undefined;
  const isAuthenticated = Boolean(session?.user);
  const hasAccess = Boolean(role && allowedRoles.includes(role));

  useEffect(() => {
    if (!isPending && !isAuthenticated) {
      const callbackURL = pathname.startsWith("/") ? pathname : "/";
      router.replace("/sign-in?callbackURL=" + encodeURIComponent(callbackURL));
    }
  }, [isAuthenticated, isPending, pathname, router]);

  if (isPending || (!isAuthenticated && !hasAccess)) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-5">
        <div className="rounded-xl border border-border bg-card px-6 py-7 text-center shadow-sm">
          <div className="mx-auto size-6 animate-spin rounded-full border-2 border-border border-t-brand-teal" />
          <p className="mt-3 text-sm font-medium text-foreground">Checking your access...</p>
          <p className="mt-1 text-xs text-muted-foreground">Verifying your TransitFlow session.</p>
        </div>
      </main>
    );
  }

  if (!hasAccess) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-5 py-10">
        <section className="w-full max-w-md rounded-xl border border-border bg-card p-6 text-center">
          <h1 className="text-lg font-semibold text-foreground">This area is restricted</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Your account does not have permission to access this workspace.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Back to TransitFlow
          </Link>
        </section>
      </main>
    );
  }

  return children;
}
