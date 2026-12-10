"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { ArrowLeftRight, BusFront, LogOut, Moon, Sun } from "lucide-react";
import { useState, useSyncExternalStore } from "react";

import { authClient } from "@/lib/auth-client";

const subscribeNoop = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

export default function WorkspaceTopbar({
  workspaceLabel,
  showWorkspaceSwitcher = false,
}: {
  workspaceLabel: string;
  showWorkspaceSwitcher?: boolean;
}) {
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribeNoop, getClientSnapshot, getServerSnapshot);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const isDark = mounted && resolvedTheme === "dark";
  const userName = session?.user?.name || "TransitFlow User";

  async function signOut() {
    setSigningOut(true);
    setSignOutError(null);
    try {
      const result = await authClient.signOut();
      if (result.error) throw new Error(result.error.message || "Could not sign out.");
      router.replace("/sign-in");
      router.refresh();
    } catch (error) {
      setSignOutError(error instanceof Error ? error.message : "Could not sign out. Please try again.");
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <BusFront className="size-[17px]" />
          </span>
          <span className="text-sm font-semibold text-foreground">TransitFlow</span>
          <span className="hidden rounded-full bg-muted px-2.5 py-1 text-[10px] font-medium text-muted-foreground sm:inline-flex">
            {workspaceLabel}
          </span>
        </Link>

        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          {signOutError ? <span role="alert" className="hidden max-w-64 text-[10px] text-status-danger md:inline">{signOutError}</span> : null}
          {showWorkspaceSwitcher ? (
            <Link
              href="/operator"
              aria-label="Switch operator workspace"
              title="Switch operator workspace"
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-border px-2.5 text-[11px] font-semibold text-muted-foreground transition hover:bg-muted hover:text-foreground sm:px-3"
            >
              <ArrowLeftRight className="size-3.5" />
              <span className="hidden sm:inline">Workspaces</span>
            </Link>
          ) : null}
          <span className="hidden max-w-48 truncate text-xs text-muted-foreground sm:block">
            {userName}
          </span>
          <button
            type="button"
            onClick={() => setTheme(isDark ? "light" : "dark")}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border text-foreground transition hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-teal"
          >
            {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </button>
          <button
            type="button"
            disabled={signingOut}
            onClick={() => void signOut()}
            className="inline-flex h-9 shrink-0 items-center gap-2 rounded-md border border-border px-3 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-60"
          >
            <LogOut className="size-3.5" />
            <span className="hidden sm:inline">{signingOut ? "Signing out..." : "Sign out"}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
