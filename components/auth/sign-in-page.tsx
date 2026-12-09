"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, BusFront, LoaderCircle, LockKeyhole, Mail, UserRound } from "lucide-react";
import { useState, type FormEvent } from "react";

import { authClient } from "@/lib/auth-client";

type AuthMode = "sign-in" | "sign-up";

function getSafeCallbackURL(): string {
  const value = new URLSearchParams(window.location.search).get("callbackURL");
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/";
}

export default function SignInPage() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("sign-in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (mode === "sign-up" && name.trim().length < 2) {
      setError("Enter your full name.");
      return;
    }
    if (!email.trim()) {
      setError("Enter your email address.");
      return;
    }
    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    setBusy(true);
    try {
      const callbackURL = getSafeCallbackURL();
      const result =
        mode === "sign-in"
          ? await authClient.signIn.email({
              email: email.trim(),
              password,
              callbackURL,
            })
          : await authClient.signUp.email({
              name: name.trim(),
              email: email.trim(),
              password,
              callbackURL,
            });

      if (result.error) {
        setError(result.error.message || "Authentication could not be completed.");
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

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f9fc] px-4 py-10">
      <div className="w-full max-w-[420px]">
        <Link href="/" className="mx-auto mb-6 flex w-fit items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-md bg-[#16324f] text-white">
            <BusFront className="size-5" />
          </span>
          <span className="text-base font-semibold tracking-[-0.02em] text-[#18334f]">TransitFlow</span>
        </Link>

        <section className="rounded-xl border border-[#e6ebf0] bg-white p-5 shadow-[0_8px_30px_rgba(22,50,79,0.05)] sm:p-7">
          <h1 className="text-lg font-semibold text-[#193650]">
            {mode === "sign-in" ? "Welcome back" : "Create your passenger account"}
          </h1>
          <p className="mt-1.5 text-xs leading-5 text-[#7b8999]">
            {mode === "sign-in"
              ? "Sign in to manage your trips and complete your booking."
              : "Create an account to book and manage your bus journeys."}
          </p>

          <div className="mt-5 grid grid-cols-2 rounded-lg bg-[#f1f4f8] p-1">
            <button
              type="button"
              onClick={() => {
                setMode("sign-in");
                setError(null);
              }}
              aria-pressed={mode === "sign-in"}
              className={[
                "h-8 rounded-md text-xs font-medium transition",
                mode === "sign-in" ? "bg-white text-[#16324f] shadow-sm" : "text-[#718194] hover:text-[#334a60]",
              ].join(" ")}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("sign-up");
                setError(null);
              }}
              aria-pressed={mode === "sign-up"}
              className={[
                "h-8 rounded-md text-xs font-medium transition",
                mode === "sign-up" ? "bg-white text-[#16324f] shadow-sm" : "text-[#718194] hover:text-[#334a60]",
              ].join(" ")}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-3">
            {mode === "sign-up" ? (
              <div>
                <label htmlFor="auth-name" className="mb-1.5 block text-[11px] font-medium text-[#344b60]">
                  Full Name
                </label>
                <div className="relative">
                  <UserRound className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#8290a0]" />
                  <input
                    id="auth-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    autoComplete="name"
                    maxLength={100}
                    required
                    placeholder="Your full name"
                    className="h-10 w-full rounded-md border border-[#dce3ea] bg-white py-2 pr-3 pl-9 text-xs text-[#2e455b] outline-none transition placeholder:text-[#9aa6b2] focus:border-[#0d9488] focus:ring-3 focus:ring-[#0d9488]/10"
                  />
                </div>
              </div>
            ) : null}

            <div>
              <label htmlFor="auth-email" className="mb-1.5 block text-[11px] font-medium text-[#344b60]">
                Email Address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#8290a0]" />
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                  required
                  placeholder="you@example.com"
                  className="h-10 w-full rounded-md border border-[#dce3ea] bg-white py-2 pr-3 pl-9 text-xs text-[#2e455b] outline-none transition placeholder:text-[#9aa6b2] focus:border-[#0d9488] focus:ring-3 focus:ring-[#0d9488]/10"
                />
              </div>
            </div>

            <div>
              <label htmlFor="auth-password" className="mb-1.5 block text-[11px] font-medium text-[#344b60]">
                Password
              </label>
              <div className="relative">
                <LockKeyhole className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#8290a0]" />
                <input
                  id="auth-password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
                  minLength={8}
                  maxLength={128}
                  required
                  placeholder="At least 8 characters"
                  className="h-10 w-full rounded-md border border-[#dce3ea] bg-white py-2 pr-3 pl-9 text-xs text-[#2e455b] outline-none transition placeholder:text-[#9aa6b2] focus:border-[#0d9488] focus:ring-3 focus:ring-[#0d9488]/10"
                />
              </div>
            </div>

            {error ? (
              <p role="alert" className="rounded-md border border-[#f0d9d4] bg-[#fffaf9] px-3 py-2 text-[11px] leading-5 text-[#a33c31]">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={busy}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-md bg-[#16324f] px-4 text-xs font-semibold text-white transition hover:bg-[#214665] disabled:cursor-not-allowed disabled:opacity-65"
            >
              {busy ? <LoaderCircle className="size-4 animate-spin" /> : null}
              {busy
                ? "Please wait..."
                : mode === "sign-in"
                  ? "Sign In"
                  : "Create Passenger Account"}
              {!busy ? <ArrowRight className="size-3.5" /> : null}
            </button>
          </form>

          {mode === "sign-up" ? (
            <p className="mt-3 text-center text-[10px] leading-4 text-[#8a97a6]">
              New accounts are created with the standard PASSENGER role.
            </p>
          ) : null}
        </section>

        <Link
          href="/"
          className="mx-auto mt-5 flex w-fit items-center gap-1.5 text-[11px] font-medium text-[#718194] transition hover:text-[#16324f]"
        >
          <ArrowLeft className="size-3.5" />
          Back to Find Trips
        </Link>
      </div>
    </main>
  );
}
