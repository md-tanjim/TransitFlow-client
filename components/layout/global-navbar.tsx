"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useTheme } from "next-themes"
import {
  BusFront,
  Building2,
  ChevronDown,
  LogOut,
  Menu,
  Moon,
  Sun,
  Ticket,
  X,
} from "lucide-react"
import { useEffect, useRef, useState, useSyncExternalStore } from "react"

import { authClient } from "@/lib/auth-client"

const subscribeNoop = () => () => {}
const getClientSnapshot = () => true
const getServerSnapshot = () => false

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "P"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export default function GlobalNavbar() {
  const pathname = usePathname()
  const router = useRouter()
  const { data: session, isPending } = authClient.useSession()
  const { resolvedTheme, setTheme } = useTheme()
  const mounted = useSyncExternalStore(
    subscribeNoop,
    getClientSnapshot,
    getServerSnapshot
  )
  const [profileOpen, setProfileOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState<string | null>(null)
  const navbarRef = useRef<HTMLElement>(null)

  const isAuthenticated = Boolean(session?.user)
  const isPassengerAccount = session?.user?.role === "PASSENGER"
  const isDark = mounted && resolvedTheme === "dark"

  function toggleTheme() {
    setTheme(resolvedTheme === "dark" ? "light" : "dark")
  }
  const userName = session?.user?.name?.trim() || "Passenger"
  const initials = getInitials(session?.user?.name?.trim() || "Passenger")
  const isBookingsActive =
    pathname === "/bookings" || pathname.startsWith("/bookings/")
  const isFindTripsActive =
    pathname === "/" ||
    pathname.startsWith("/trips/") ||
    pathname.startsWith("/booking/")

  function closeMenus() {
    setProfileOpen(false)
    setMobileOpen(false)
    setSignOutError(null)
  }

  useEffect(() => {
    if (!profileOpen && !mobileOpen) return

    function handlePointerDown(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !navbarRef.current?.contains(event.target)
      ) {
        setProfileOpen(false)
        setMobileOpen(false)
        setSignOutError(null)
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setProfileOpen(false)
        setMobileOpen(false)
        setSignOutError(null)
      }
    }

    document.addEventListener("pointerdown", handlePointerDown)
    document.addEventListener("keydown", handleKeyDown)

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown)
      document.removeEventListener("keydown", handleKeyDown)
    }
  }, [profileOpen, mobileOpen])

  async function handleSignOut() {
    setIsSigningOut(true)
    setSignOutError(null)

    try {
      const result = await authClient.signOut()
      if (result.error) {
        throw new Error(
          result.error.message || "Could not sign out. Please try again."
        )
      }

      closeMenus()
      router.replace("/")
      router.refresh()
    } catch (error) {
      setSignOutError(
        error instanceof Error
          ? error.message
          : "Could not sign out. Please try again."
      )
    } finally {
      setIsSigningOut(false)
    }
  }

  const linkClass = (active: boolean) =>
    [
      "relative flex min-h-16 items-center text-xs transition-colors",
      "after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:transition-colors",
      active
        ? "font-semibold text-foreground after:bg-brand-teal"
        : "font-medium text-muted-foreground after:bg-transparent hover:text-foreground",
    ].join(" ")

  const mobileLinkClass = (active: boolean) =>
    [
      "flex min-h-10 items-center justify-between rounded-md px-3 text-xs transition-colors",
      active
        ? "bg-brand-accent font-semibold text-foreground"
        : "font-medium text-muted-foreground hover:bg-background hover:text-foreground",
    ].join(" ")

  return (
    <header
      ref={navbarRef}
      className="relative z-40 border-b border-border bg-card"
    >
      <div className="mx-auto flex h-16 max-w-[1160px] items-center justify-between px-4 sm:px-6 lg:px-7">
        <Link
          href="/"
          onClick={closeMenus}
          aria-label="TransitFlow home"
          className="flex shrink-0 items-center gap-2.5 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-teal"
        >
          <span className="flex size-8 items-center justify-center rounded-md bg-primary text-white">
            <BusFront className="size-[18px]" strokeWidth={2} />
          </span>
          <span className="text-[15px] font-semibold tracking-[-0.02em] text-foreground">
            TransitFlow
          </span>
        </Link>

        <nav
          aria-label="Main navigation"
          className="hidden h-full items-center gap-7 sm:flex"
        >
          <Link
            href="/#trip-search-panel"
            aria-current={isFindTripsActive ? "page" : undefined}
            onClick={closeMenus}
            className={linkClass(isFindTripsActive)}
          >
            Find Trips
          </Link>
          <Link
            href="/bookings"
            aria-current={isBookingsActive ? "page" : undefined}
            onClick={closeMenus}
            className={linkClass(isBookingsActive)}
          >
            My Bookings
          </Link>
          <Link href="/#help" onClick={closeMenus} className={linkClass(false)}>
            Help
          </Link>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            aria-pressed={isDark}
            title={isDark ? "Switch to light mode" : "Switch to dark mode"}
            className="flex size-9 items-center justify-center rounded-md border border-border bg-card text-foreground transition hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-teal"
          >
            {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </button>

          {!isPending && isAuthenticated ? (
            <div className="relative flex h-full items-center">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={profileOpen}
                aria-controls="transitflow-profile-menu"
                onClick={() => {
                  setProfileOpen((open) => !open)
                  setSignOutError(null)
                }}
                className="inline-flex h-9 max-w-[190px] items-center gap-2 rounded-full border border-border bg-card py-1 pr-2.5 pl-1 text-xs font-medium text-foreground transition hover:border-input hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-teal"
              >
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-white">
                  {initials}
                </span>
                <span className="truncate">{userName}</span>
                <ChevronDown
                  className={[
                    "size-3.5 shrink-0 text-muted-foreground transition-transform",
                    profileOpen ? "rotate-180" : "",
                  ].join(" ")}
                />
              </button>

              {profileOpen ? (
                <div
                  id="transitflow-profile-menu"
                  role="menu"
                  aria-label="Passenger account"
                  className="absolute top-[calc(100%-1px)] right-0 z-50 w-56 overflow-hidden rounded-b-lg border border-t-0 border-border bg-card py-2 shadow-[0_12px_30px_rgba(22,50,79,0.12)]"
                >
                  <div className="border-b border-border px-4 pt-1 pb-3">
                    <p className="truncate text-xs font-semibold text-foreground">
                      {userName}
                    </p>
                    <p className="mt-0.5 text-[10px] text-muted-foreground">
                      Passenger account
                    </p>
                  </div>
                  <Link
                    href="/bookings"
                    role="menuitem"
                    onClick={closeMenus}
                    className="flex min-h-10 items-center gap-2.5 px-4 text-xs text-muted-foreground transition hover:bg-background hover:text-foreground focus-visible:bg-background focus-visible:outline-none"
                  >
                    <Ticket className="size-3.5" />
                    My Bookings
                  </Link>
                  {isPassengerAccount ? (
                    <Link
                      href="/operator"
                      role="menuitem"
                      onClick={closeMenus}
                      className="flex min-h-10 items-center gap-2.5 px-4 text-xs text-muted-foreground transition hover:bg-background hover:text-foreground focus-visible:bg-background focus-visible:outline-none"
                    >
                      <Building2 className="size-3.5" />
                      Operator workspace
                    </Link>
                  ) : null}
                  {signOutError ? (
                    <p
                      role="alert"
                      className="px-4 py-2 text-[10px] text-status-danger"
                    >
                      {signOutError}
                    </p>
                  ) : null}
                  <button
                    type="button"
                    role="menuitem"
                    disabled={isSigningOut}
                    onClick={() => void handleSignOut()}
                    className="flex min-h-10 w-full items-center gap-2.5 border-t border-border px-4 text-xs text-status-danger transition hover:bg-status-danger-soft disabled:opacity-60"
                  >
                    <LogOut className="size-3.5" />
                    {isSigningOut ? "Signing out..." : "Sign Out"}
                  </button>
                </div>
              ) : null}
            </div>
          ) : !isPending ? (
            <Link
              href="/sign-in"
              onClick={closeMenus}
              className="inline-flex h-9 items-center rounded-md border border-input px-4 text-xs font-semibold text-foreground transition hover:border-primary hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-teal"
            >
              Sign In
            </Link>
          ) : (
            <span
              aria-hidden="true"
              className="h-9 w-20 animate-pulse rounded-md bg-muted"
            />
          )}
        </nav>

        <div className="flex items-center gap-2 sm:hidden">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            aria-pressed={isDark}
            title={isDark ? "Switch to light mode" : "Switch to dark mode"}
            className="flex size-9 items-center justify-center rounded-md border border-border bg-card text-foreground transition hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-teal"
          >
            {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </button>

          <button
            type="button"
            aria-label={
              mobileOpen ? "Close navigation menu" : "Open navigation menu"
            }
            aria-expanded={mobileOpen}
            aria-controls="transitflow-mobile-menu"
            onClick={() => {
              setMobileOpen((open) => !open)
              setProfileOpen(false)
              setSignOutError(null)
            }}
            className="flex size-9 items-center justify-center rounded-md border border-transparent text-foreground transition hover:border-border hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-teal"
          >
            {mobileOpen ? (
              <X className="size-4" />
            ) : (
              <Menu className="size-4" />
            )}
          </button>
        </div>
      </div>

      {mobileOpen ? (
        <div
          id="transitflow-mobile-menu"
          className="border-t border-border bg-card px-4 pt-3 pb-4 shadow-[0_12px_20px_rgba(22,50,79,0.06)] sm:hidden"
        >
          <nav
            aria-label="Mobile navigation"
            className="mx-auto max-w-[1160px] space-y-1"
          >
            {!isPending && isAuthenticated ? (
              <div className="mb-2 flex items-center gap-2.5 rounded-md border border-border bg-muted px-3 py-2.5">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-white">
                  {initials}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-semibold text-foreground">
                    {userName}
                  </span>
                  <span className="mt-0.5 block text-[10px] text-muted-foreground">
                    Passenger account
                  </span>
                </span>
              </div>
            ) : null}

            <Link
              href="/#trip-search-panel"
              aria-current={isFindTripsActive ? "page" : undefined}
              onClick={closeMenus}
              className={mobileLinkClass(isFindTripsActive)}
            >
              Find Trips
              {isFindTripsActive ? (
                <span className="size-1.5 rounded-full bg-brand-teal" />
              ) : null}
            </Link>
            <Link
              href="/bookings"
              aria-current={isBookingsActive ? "page" : undefined}
              onClick={closeMenus}
              className={mobileLinkClass(isBookingsActive)}
            >
              My Bookings
              {isBookingsActive ? (
                <span className="size-1.5 rounded-full bg-brand-teal" />
              ) : null}
            </Link>
            {isPassengerAccount ? (
              <Link
                href="/operator"
                onClick={closeMenus}
                className={mobileLinkClass(pathname === "/operator" || pathname.startsWith("/operator/"))}
              >
                Operator workspace
                {pathname === "/operator" || pathname.startsWith("/operator/") ? (
                  <span className="size-1.5 rounded-full bg-brand-teal" />
                ) : null}
              </Link>
            ) : null}
            <Link
              href="/#help"
              onClick={closeMenus}
              className={mobileLinkClass(false)}
            >
              Help
            </Link>

            {!isPending && isAuthenticated ? (
              <>
                <div className="my-2 border-t border-border" />
                {signOutError ? (
                  <p
                    role="alert"
                    className="px-3 py-2 text-[10px] text-status-danger"
                  >
                    {signOutError}
                  </p>
                ) : null}
                <button
                  type="button"
                  disabled={isSigningOut}
                  onClick={() => void handleSignOut()}
                  className="flex min-h-10 w-full items-center gap-2.5 rounded-md px-3 text-left text-xs font-medium text-status-danger transition hover:bg-status-danger-soft disabled:opacity-60"
                >
                  <LogOut className="size-3.5" />
                  {isSigningOut ? "Signing out..." : "Sign Out"}
                </button>
              </>
            ) : !isPending ? (
              <Link
                href="/sign-in"
                onClick={closeMenus}
                className="mt-3 flex h-10 items-center justify-center rounded-md bg-primary px-4 text-xs font-semibold text-white transition hover:bg-primary/90"
              >
                Sign In
              </Link>
            ) : null}
          </nav>
        </div>
      ) : null}
    </header>
  )
}
