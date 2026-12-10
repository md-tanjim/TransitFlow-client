"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BusFront,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  Mail,
  UserRound,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import GlobalFooter from "@/components/layout/global-footer";
import { authClient } from "@/lib/auth-client";

export type AuthMode = "sign-in" | "sign-up";

interface SignInPageProps {
  initialMode?: AuthMode;
}

function getSafeCallbackURL(): string {
  const value = new URLSearchParams(window.location.search).get("callbackURL");

  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return "/";
  }

  try {
    const parsed = new URL(value, window.location.origin);
    if (parsed.origin !== window.location.origin) return "/";
    return parsed.pathname + parsed.search + parsed.hash;
  } catch {
    return "/";
  }
}

function getModeHref(mode: AuthMode, callbackURL: string): string {
  const route = mode === "sign-in" ? "/sign-in" : "/sign-up";
  return callbackURL === "/" ? route : route + "?callbackURL=" + encodeURIComponent(callbackURL);
}

function AuthField({
  id,
  label,
  icon: Icon,
  children,
}: {
  id: string;
  label: string;
  icon: typeof Mail;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[11px] font-medium text-foreground">
        {label}
      </label>
      <div className="relative">
        <Icon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        {children}
      </div>
    </div>
  );
}

export default function SignInPage({ initialMode = "sign-in" }: SignInPageProps) {
  const router = useRouter();
  const mode = initialMode;
  const { data: session, isPending: sessionPending } = authClient.useSession();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!sessionPending && session?.user) {
      router.replace(getSafeCallbackURL());
      router.refresh();
    }
  }, [router, session?.user, sessionPending]);

  function changeMode(nextMode: AuthMode) {
    setError(null);
    router.push(getModeHref(nextMode, getSafeCallbackURL()));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const normalizedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();

    if (mode === "sign-up" && normalizedName.length < 2) {
      setError("Enter your full name (at least 2 characters).");
      return;
    }
    if (mode === "sign-up" && normalizedName.length > 100) {
      setError("Your name must be 100 characters or fewer.");
      return;
    }
    if (!normalizedEmail) {
      setError("Enter your email address.");
      return;
    }
    if (password.length < 8 || password.length > 128) {
      setError("Password must be between 8 and 128 characters.");
      return;
    }
    if (mode === "sign-up" && password !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }

    setBusy(true);
    try {
      const callbackURL = getSafeCallbackURL();
      const result =
        mode === "sign-in"
          ? await authClient.signIn.email({
              email: normalizedEmail,
              password,
              callbackURL,
            })
          : await authClient.signUp.email({
              name: normalizedName,
              email: normalizedEmail,
              password,
              callbackURL,
            });

      if (result.error) {
        setError(
          result.error.message ||
            (mode === "sign-in"
              ? "We couldn't sign you in. Check your details and try again."
              : "We couldn't create your account. Please try again."),
        );
        return;
      }

      router.replace(callbackURL);
      router.refresh();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Authentication could not be completed. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  const isSignUp = mode === "sign-up";
  const callbackURL = typeof window === "undefined" ? "/" : getSafeCallbackURL();
  const isRedirecting = !sessionPending && Boolean(session?.user);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-[440px]">
          <Link
            href="/"
            className="mx-auto mb-6 flex w-fit items-center gap-2.5 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-teal"
          >
            <span className="flex size-9 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <BusFront className="size-5" />
            </span>
            <span className="text-base font-semibold tracking-[-0.02em] text-foreground">
              TransitFlow
            </span>
          </Link>

          <section className="rounded-xl border border-border bg-card p-5 shadow-[0_8px_30px_rgba(22,50,79,0.05)] sm:p-7">
            <div className="text-center">
              <h1 className="text-lg font-semibold text-foreground">
                {isSignUp ? "Create your passenger account" : "Welcome back"}
              </h1>
              <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
                {isSignUp
                  ? "Create an account to book and manage your bus journeys."
                  : "Sign in to manage your trips and continue your booking."}
              </p>
            </div>

            <div className="mt-5 grid grid-cols-2 rounded-lg bg-muted p-1">
              <button
                type="button"
                onClick={() => changeMode("sign-in")}
                aria-current={!isSignUp ? "page" : undefined}
                aria-pressed={!isSignUp}
                className={[
                  "h-9 rounded-md text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-teal",
                  !isSignUp
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                ].join(" ")}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => changeMode("sign-up")}
                aria-current={isSignUp ? "page" : undefined}
                aria-pressed={isSignUp}
                className={[
                  "h-9 rounded-md text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-teal",
                  isSignUp
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                ].join(" ")}
              >
                Create Account
              </button>
            </div>

            {isRedirecting ? (
              <div className="flex min-h-48 flex-col items-center justify-center gap-3 text-center">
                <LoaderCircle className="size-6 animate-spin text-brand-teal" />
                <p className="text-xs text-muted-foreground">You are already signed in. Redirecting...</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-3.5" aria-busy={busy}>
                {isSignUp ? (
                  <AuthField id="auth-name" label="Full Name" icon={UserRound}>
                    <input
                      id="auth-name"
                      type="text"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      autoComplete="name"
                      maxLength={100}
                      required
                      disabled={busy}
                      placeholder="Your full name"
                      className="h-11 w-full rounded-md border border-input bg-card py-2 pr-3 pl-9 text-xs text-foreground outline-none transition placeholder:text-muted-foreground focus:border-brand-teal focus:ring-3 focus:ring-brand-teal/10 disabled:opacity-60"
                    />
                  </AuthField>
                ) : null}

                <AuthField id="auth-email" label="Email Address" icon={Mail}>
                  <input
                    id="auth-email"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    autoComplete="email"
                    maxLength={254}
                    required
                    disabled={busy}
                    placeholder="you@example.com"
                    className="h-11 w-full rounded-md border border-input bg-card py-2 pr-3 pl-9 text-xs text-foreground outline-none transition placeholder:text-muted-foreground focus:border-brand-teal focus:ring-3 focus:ring-brand-teal/10 disabled:opacity-60"
                  />
                </AuthField>

                <AuthField id="auth-password" label="Password" icon={LockKeyhole}>
                  <input
                    id="auth-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete={isSignUp ? "new-password" : "current-password"}
                    minLength={8}
                    maxLength={128}
                    required
                    disabled={busy}
                    placeholder={isSignUp ? "At least 8 characters" : "Your password"}
                    className="h-11 w-full rounded-md border border-input bg-card py-2 pr-10 pl-9 text-xs text-foreground outline-none transition placeholder:text-muted-foreground focus:border-brand-teal focus:ring-3 focus:ring-brand-teal/10 disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                    disabled={busy}
                    className="absolute top-1/2 right-3 flex size-6 -translate-y-1/2 items-center justify-center rounded text-muted-foreground transition hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-teal"
                  >
                    {showPassword ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                  </button>
                </AuthField>

                {isSignUp ? (
                  <AuthField id="auth-confirm-password" label="Confirm Password" icon={LockKeyhole}>
                    <input
                      id="auth-confirm-password"
                      type={showConfirmPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      autoComplete="new-password"
                      minLength={8}
                      maxLength={128}
                      required
                      disabled={busy}
                      placeholder="Re-enter your password"
                      className="h-11 w-full rounded-md border border-input bg-card py-2 pr-10 pl-9 text-xs text-foreground outline-none transition placeholder:text-muted-foreground focus:border-brand-teal focus:ring-3 focus:ring-brand-teal/10 disabled:opacity-60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((visible) => !visible)}
                      aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                      aria-pressed={showConfirmPassword}
                      disabled={busy}
                      className="absolute top-1/2 right-3 flex size-6 -translate-y-1/2 items-center justify-center rounded text-muted-foreground transition hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-teal"
                    >
                      {showConfirmPassword ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                    </button>
                  </AuthField>
                ) : null}

                {error ? (
                  <p
                    role="alert"
                    aria-live="polite"
                    className="rounded-md border border-status-danger bg-status-danger-soft px-3 py-2 text-[11px] leading-5 text-status-danger"
                  >
                    {error}
                  </p>
                ) : null}

                <button
                  type="submit"
                  disabled={busy || sessionPending}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-65"
                >
                  {busy ? <LoaderCircle className="size-4 animate-spin" /> : null}
                  {busy
                    ? isSignUp
                      ? "Creating account..."
                      : "Signing in..."
                    : isSignUp
                      ? "Create Passenger Account"
                      : "Sign In"}
                  {!busy ? <ArrowRight className="size-3.5" /> : null}
                </button>
              </form>
            )}

            {isSignUp ? (
              <p className="mt-4 text-center text-[10px] leading-5 text-muted-foreground">
                New accounts are assigned the standard PASSENGER role automatically.
                You can use your account to manage your bookings.
              </p>
            ) : (
              <p className="mt-4 text-center text-[11px] text-muted-foreground">
                New to TransitFlow?{" "}
                <Link
                  href={getModeHref("sign-up", callbackURL)}
                  className="font-semibold text-brand-teal-strong underline-offset-2 hover:underline"
                >
                  Create an account
                </Link>
              </p>
            )}
          </section>

          <Link
            href="/"
            className="mx-auto mt-5 flex w-fit items-center gap-1.5 text-[11px] font-medium text-muted-foreground transition hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            Back to Find Trips
          </Link>
        </div>
      </main>
      <GlobalFooter />
    </div>
  );
}
