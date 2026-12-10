"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertCircle, ArrowLeft, Building2, CheckCircle2,
  LoaderCircle, LogOut, Mail, ShieldCheck, UserCheck, XCircle,
} from "lucide-react";

import GlobalFooter from "@/components/layout/global-footer";
import GlobalNavbar from "@/components/layout/global-navbar";
import { ApiError } from "@/lib/api-client";
import { authClient } from "@/lib/auth-client";
import {
  acceptOperatorInvitation, getPublicInvitation, type PublicInvitation,
} from "@/lib/onboarding-api";

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-BD", { dateStyle: "long", timeStyle: "short" }).format(date);
}

function roleLabel(role: PublicInvitation["role"]) {
  return role === "OPERATOR_MANAGER" ? "Operator Manager" : "Counter Agent";
}

function invitationState(status: PublicInvitation["status"]) {
  switch (status) {
    case "PENDING": return { label: "Awaiting acceptance", tone: "warning" };
    case "ACCEPTED": return { label: "Already accepted", tone: "success" };
    case "REVOKED": return { label: "Revoked", tone: "danger" };
    case "EXPIRED": return { label: "Expired", tone: "danger" };
  }
}

export default function InvitationPreviewPage() {
  const params = useParams<{ token: string }>();
  const token = params.token;
  const router = useRouter();
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const [invitation, setInvitation] = useState<PublicInvitation | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isAccepting, setIsAccepting] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [acceptedRole, setAcceptedRole] = useState<"OPERATOR_MANAGER" | "COUNTER_AGENT" | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    getPublicInvitation(token, controller.signal)
      .then((record) => { setInvitation(record); setLoadError(null); })
      .catch((requestError: unknown) => {
        if (requestError instanceof Error && requestError.name === "AbortError") return;
        setLoadError(requestError instanceof Error ? requestError.message : "This invitation could not be loaded.");
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [token]);

  const user = session?.user;
  const currentEmail = user?.email?.trim().toLowerCase() ?? "";
  const invitationEmail = invitation?.email.trim().toLowerCase() ?? "";
  const emailMatches = Boolean(currentEmail && invitationEmail && currentEmail === invitationEmail);
  const emailVerified = user?.emailVerified === true;
  const globalRole = (user as typeof user & { role?: string } | undefined)?.role;
  const isPassenger = globalRole === "PASSENGER";
  const canAccept = Boolean(
    invitation &&
    invitation.status === "PENDING" &&
    user &&
    emailVerified &&
    emailMatches &&
    isPassenger &&
    !isAccepting,
  );
  const callbackURL = "/invitations/" + encodeURIComponent(token);
  const signInHref = "/sign-in?callbackURL=" + encodeURIComponent(callbackURL);
  const signUpHref = "/sign-up?callbackURL=" + encodeURIComponent(callbackURL);
  const state = invitation ? invitationState(invitation.status) : null;

  async function handleAccept() {
    if (!canAccept) return;
    setIsAccepting(true);
    setActionError(null);
    try {
      const result = await acceptOperatorInvitation(token);
      setAcceptedRole(result.role);
    } catch (requestError) {
      if (requestError instanceof ApiError && requestError.status === 403) {
        setActionError(requestError.message || "Your account cannot accept this invitation.");
      } else if (requestError instanceof ApiError && requestError.status === 409) {
        setActionError(requestError.message + " The invitation or your membership may have changed.");
      } else {
        setActionError(requestError instanceof Error ? requestError.message : "The invitation could not be accepted.");
      }
    } finally {
      setIsAccepting(false);
    }
  }

  async function handleSignOut() {
    setIsSigningOut(true);
    setActionError(null);
    try {
      const result = await authClient.signOut();
      if (result.error) throw new Error(result.error.message || "Could not sign out.");
      router.refresh();
    } catch (requestError) {
      setActionError(requestError instanceof Error ? requestError.message : "Could not sign out.");
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <GlobalNavbar />
      <main className="flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <div className="mx-auto w-full max-w-2xl">
          <Link href="/" className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground transition hover:text-foreground">
            <ArrowLeft className="size-3.5" />Back to TransitFlow
          </Link>

          <div className="mt-5 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7">
            <span className="flex size-11 items-center justify-center rounded-xl bg-brand-accent text-brand-accent-foreground"><Mail className="size-5" /></span>
            <p className="mt-5 text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-teal">Team invitation</p>
            <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-foreground">You’ve been invited to join an operator</h1>

            {loading ? (
              <div className="mt-6 space-y-3"><div className="h-24 animate-pulse rounded-xl bg-muted" /><div className="h-10 animate-pulse rounded-lg bg-muted" /></div>
            ) : loadError || !invitation ? (
              <div role="alert" className="mt-6 rounded-xl border border-status-danger/40 bg-status-danger-soft p-4">
                <div className="flex items-start gap-2.5"><AlertCircle className="mt-0.5 size-4 shrink-0 text-status-danger" /><div><h2 className="text-xs font-semibold text-status-danger">Invitation unavailable</h2><p className="mt-1 text-xs leading-5 text-status-danger">{loadError || "This invitation could not be found."}</p></div></div>
              </div>
            ) : acceptedRole ? (
              <div className="mt-6 rounded-xl border border-status-success/40 bg-status-success-soft p-4 sm:p-5">
                <div className="flex items-start gap-2.5"><CheckCircle2 className="mt-0.5 size-5 shrink-0 text-status-success" /><div>
                  <h2 className="text-sm font-semibold text-status-success">Invitation accepted</h2>
                  <p className="mt-1 text-xs leading-5 text-status-success">You have joined {invitation.companyName || "this operator"} as {roleLabel(acceptedRole)}. Your membership is now active, and your global account remains PASSENGER.</p>
                </div></div>
                <p className="mt-3 text-[10px] leading-5 text-status-success">Operator workspace navigation is being built in the next TransitFlow stage. You do not need a separate login.</p>
                <Link href="/" className="mt-4 inline-flex h-9 items-center justify-center rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground">Return to TransitFlow</Link>
              </div>
            ) : (
              <>
                <section className="mt-6 rounded-xl border border-border bg-muted/30 p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Invitation details</p>
                    {state ? <span className={[
                      "rounded-full px-2.5 py-1 text-[10px] font-semibold",
                      state.tone === "warning" ? "bg-status-warning-soft text-status-warning" :
                      state.tone === "success" ? "bg-status-success-soft text-status-success" :
                      "bg-status-danger-soft text-status-danger",
                    ].join(" ")}>{state.label}</span> : null}
                  </div>
                  <div className="mt-4 flex items-start gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-card text-brand-teal"><Building2 className="size-5" /></span>
                    <div className="min-w-0">
                      <h2 className="break-words text-sm font-semibold text-foreground">{invitation.companyName || "TransitFlow operator"}</h2>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">Join as {roleLabel(invitation.role)}</p>
                    </div>
                  </div>
                  <dl className="mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
                    <div><dt className="text-[10px] text-muted-foreground">Invited email</dt><dd className="mt-1 break-all text-xs font-medium text-foreground">{invitation.email}</dd></div>
                    <div><dt className="text-[10px] text-muted-foreground">Invitation expires</dt><dd className="mt-1 text-xs font-medium text-foreground">{formatDate(invitation.expiresAt)}</dd></div>
                  </dl>
                </section>

                {invitation.status !== "PENDING" ? (
                  <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-border bg-muted/40 p-3.5">
                    {invitation.status === "ACCEPTED" ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-status-success" /> : <XCircle className="mt-0.5 size-4 shrink-0 text-status-danger" />}
                    <p className="text-xs leading-5 text-muted-foreground">
                      {invitation.status === "ACCEPTED"
                        ? "This invitation has already been accepted and cannot be used again."
                        : invitation.status === "REVOKED"
                          ? "The operator owner revoked this invitation. Ask them to issue a new invitation if you still need access."
                          : "This invitation has expired. Ask the operator owner to issue a new invitation."}
                    </p>
                  </div>
                ) : sessionPending ? (
                  <div className="mt-5 flex items-center gap-2 text-xs text-muted-foreground"><LoaderCircle className="size-4 animate-spin" />Checking your account...</div>
                ) : !user ? (
                  <div className="mt-5 rounded-xl border border-border p-4">
                    <h2 className="text-xs font-semibold text-foreground">Sign in with the invited email</h2>
                    <p className="mt-1 text-[11px] leading-5 text-muted-foreground">To accept, sign in or create a TransitFlow account using {invitation.email}. The invitation token will be retained when you return to this page.</p>
                    <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                      <Link href={signInHref} className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground">Sign in</Link>
                      <Link href={signUpHref} className="inline-flex h-10 items-center justify-center rounded-lg border border-border px-4 text-xs font-semibold text-foreground hover:bg-muted">Create account</Link>
                    </div>
                  </div>
                ) : !isPassenger ? (
                  <div className="mt-5 rounded-xl border border-status-danger/30 bg-status-danger-soft p-4">
                    <div className="flex items-start gap-2.5"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-status-danger" /><div>
                      <h2 className="text-xs font-semibold text-status-danger">This account cannot accept an operator invitation</h2>
                      <p className="mt-1 text-[11px] leading-5 text-status-danger">Operator staff invitations can only be accepted by a global PASSENGER account. Sign in with the correct account.</p>
                    </div></div>
                    <button type="button" onClick={() => void handleSignOut()} disabled={isSigningOut} className="mt-3 inline-flex h-9 items-center gap-2 rounded-lg border border-status-danger/30 px-3 text-xs font-semibold text-status-danger disabled:opacity-50">
                      {isSigningOut ? <LoaderCircle className="size-3.5 animate-spin" /> : <LogOut className="size-3.5" />}Sign out
                    </button>
                  </div>
                ) : !emailMatches ? (
                  <div className="mt-5 rounded-xl border border-status-warning/40 bg-status-warning-soft p-4">
                    <div className="flex items-start gap-2.5"><AlertCircle className="mt-0.5 size-4 shrink-0 text-status-warning" /><div>
                      <h2 className="text-xs font-semibold text-status-warning">Use the invited email address</h2>
                      <p className="mt-1 text-[11px] leading-5 text-status-warning">You are signed in as {currentEmail || "a different account"}, but this invitation was issued to {invitation.email}. Sign out and use the invited account to continue.</p>
                    </div></div>
                    <button type="button" onClick={() => void handleSignOut()} disabled={isSigningOut} className="mt-3 inline-flex h-9 items-center gap-2 rounded-lg border border-status-warning/40 px-3 text-xs font-semibold text-status-warning disabled:opacity-50">
                      {isSigningOut ? <LoaderCircle className="size-3.5 animate-spin" /> : <LogOut className="size-3.5" />}Sign out
                    </button>
                  </div>
                ) : !emailVerified ? (
                  <div className="mt-5 rounded-xl border border-status-warning/40 bg-status-warning-soft p-4">
                    <div className="flex items-start gap-2.5"><AlertCircle className="mt-0.5 size-4 shrink-0 text-status-warning" /><div>
                      <h2 className="text-xs font-semibold text-status-warning">Email verification is required</h2>
                      <p className="mt-1 text-[11px] leading-5 text-status-warning">Your signed-in email matches this invitation, but the account is not marked as verified. The current TransitFlow environment does not have an email verification sender configured, so it cannot send a verification link yet.</p>
                      <p className="mt-2 text-[11px] leading-5 text-status-warning">Acceptance remains protected by the backend until email verification is completed. Ask the platform administrator to configure email delivery; do not create another account or share this invitation token.</p>
                    </div></div>
                  </div>
                ) : (
                  <div className="mt-5 rounded-xl border border-status-success/30 bg-status-success-soft p-4">
                    <div className="flex items-start gap-2.5"><UserCheck className="mt-0.5 size-4 shrink-0 text-status-success" /><div>
                      <h2 className="text-xs font-semibold text-status-success">Your account is eligible to accept</h2>
                      <p className="mt-1 text-[11px] leading-5 text-status-success">You are signed in as {currentEmail}, the invited email is verified, and this account uses the PASSENGER global role.</p>
                    </div></div>
                    {actionError ? <p role="alert" className="mt-3 rounded-md border border-status-danger/30 bg-card px-3 py-2 text-[11px] leading-5 text-status-danger">{actionError}</p> : null}
                    <button type="button" onClick={() => void handleAccept()} disabled={!canAccept}
                      className="mt-4 inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60">
                      {isAccepting ? <LoaderCircle className="size-3.5 animate-spin" /> : <CheckCircle2 className="size-3.5" />}
                      {isAccepting ? "Accepting invitation..." : "Accept invitation"}
                    </button>
                  </div>
                )}
                {actionError && (!emailVerified || !emailMatches || !isPassenger) ? <p role="alert" className="mt-3 text-xs leading-5 text-status-danger">{actionError}</p> : null}
              </>
            )}
          </div>
        </div>
      </main>
      <GlobalFooter />
    </div>
  );
}
