"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle, ArrowLeft, Building2, CheckCircle2, Clock3,
  LoaderCircle, MapPin, Send,
} from "lucide-react";

import { RequireGlobalRole } from "@/components/auth/require-global-role";
import GlobalFooter from "@/components/layout/global-footer";
import GlobalNavbar from "@/components/layout/global-navbar";
import { ApiError } from "@/lib/api-client";
import type { OperatorApplication } from "@/lib/admin-api";
import {
  getMyOperatorApplication, submitOperatorApplication,
  type SubmitOperatorApplicationInput,
} from "@/lib/onboarding-api";

const inputClass = "mt-1.5 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-brand-teal focus:ring-2 focus:ring-brand-teal/15 disabled:opacity-60";
const labelClass = "text-xs font-medium text-foreground";
const sectionClass = "rounded-xl border border-border bg-card p-4 sm:p-5";

function StatusPill({ status }: { status: OperatorApplication["status"] }) {
  const styles: Record<OperatorApplication["status"], string> = {
    PENDING: "bg-status-warning-soft text-status-warning",
    APPROVED: "bg-status-success-soft text-status-success",
    REJECTED: "bg-status-danger-soft text-status-danger",
    SUSPENDED: "bg-muted text-muted-foreground",
  };
  return <span className={["inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold", styles[status]].join(" ")}>{status}</span>;
}

function ExistingApplication({ application }: { application: OperatorApplication }) {
  const approved = application.status === "APPROVED";
  const suspended = application.status === "SUSPENDED";
  return (
    <section className="rounded-xl border border-border bg-card p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-accent text-brand-accent-foreground">
          {approved ? <CheckCircle2 className="size-5" /> : suspended ? <AlertCircle className="size-5" /> : <Clock3 className="size-5" />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-foreground">{application.companyName}</h2>
            <StatusPill status={application.status} />
          </div>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            {approved
              ? "This application has been approved. Your account now has an operator-owner membership."
              : suspended
                ? "This operator is currently suspended. A platform administrator must provide the next steps."
                : "Your application is being reviewed. You do not need to submit another application while this one is pending."}
          </p>
          <Link href="/operator/application" className="mt-4 inline-flex h-9 items-center justify-center rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90">
            View application status
          </Link>
        </div>
      </div>
    </section>
  );
}

function ApplicationForm({
  previousApplication,
}: {
  previousApplication?: OperatorApplication;
}) {
  const router = useRouter();
  const [companyName, setCompanyName] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [city, setCity] = useState("");
  const [area, setArea] = useState("");
  const [streetAddress, setStreetAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const input: SubmitOperatorApplicationInput = {
      companyName: companyName.trim(),
      registrationNumber: registrationNumber.trim().toUpperCase(),
      contactEmail: contactEmail.trim().toLowerCase(),
      contactPhone: contactPhone.trim(),
      address: {
        city: city.trim(),
        area: area.trim(),
        ...(streetAddress.trim() ? { streetAddress: streetAddress.trim() } : {}),
      },
    };

    if (input.companyName.length < 2 || input.companyName.length > 60) {
      setError("Company name must be between 2 and 60 characters.");
      return;
    }
    if (input.registrationNumber.length < 3 || input.registrationNumber.length > 64) {
      setError("Registration number must be between 3 and 64 characters.");
      return;
    }
    if (!/^[+]?\d{10,15}$/.test(input.contactPhone)) {
      setError("Enter a contact phone with an optional + followed by 10–15 digits.");
      return;
    }
    if (input.address.city.length < 2 || input.address.area.length < 2) {
      setError("Enter a city and area, each with at least 2 characters.");
      return;
    }
    if (input.address.streetAddress && input.address.streetAddress.length > 200) {
      setError("Street address must be 200 characters or fewer.");
      return;
    }

    setBusy(true);
    try {
      await submitOperatorApplication(input);
      router.push("/operator/application");
      router.refresh();
    } catch (requestError) {
      setError(requestError instanceof ApiError && requestError.status === 409
        ? requestError.message
        : requestError instanceof Error ? requestError.message : "Your application could not be submitted.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {previousApplication ? (
        <div className="rounded-xl border border-status-danger/30 bg-status-danger-soft p-4">
          <p className="text-xs font-semibold text-status-danger">Previous application rejected</p>
          <p className="mt-1 text-[11px] leading-5 text-status-danger">
            {previousApplication.rejectionReason || "No rejection reason was recorded."}
          </p>
          <p className="mt-2 text-[10px] text-status-danger">You may submit a new application with updated information.</p>
        </div>
      ) : null}

      <section className={sectionClass}>
        <div className="mb-4 flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-lg bg-brand-accent text-brand-accent-foreground"><Building2 className="size-4" /></span>
          <div>
            <h2 className="text-sm font-semibold text-foreground">Operator information</h2>
            <p className="mt-0.5 text-[10px] text-muted-foreground">Provide the registered details of your transport business.</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass + " sm:col-span-2"}>
            Company name <span className="text-status-danger">*</span>
            <input required minLength={2} maxLength={60} value={companyName} onChange={(event) => setCompanyName(event.target.value)}
              placeholder="Registered transport company name" className={inputClass} disabled={busy} />
          </label>
          <label className={labelClass}>
            Registration number <span className="text-status-danger">*</span>
            <input required minLength={3} maxLength={64} value={registrationNumber} onChange={(event) => setRegistrationNumber(event.target.value.toUpperCase())}
              placeholder="e.g. TR-2026-001" className={inputClass} disabled={busy} />
          </label>
          <label className={labelClass}>
            Contact phone <span className="text-status-danger">*</span>
            <input required type="tel" inputMode="tel" minLength={10} maxLength={16} pattern="[+]?[0-9]{10,15}" value={contactPhone} onChange={(event) => setContactPhone(event.target.value)}
              placeholder="+8801XXXXXXXXX" className={inputClass} disabled={busy} />
          </label>
          <label className={labelClass + " sm:col-span-2"}>
            Business contact email <span className="text-status-danger">*</span>
            <input required type="email" maxLength={254} value={contactEmail} onChange={(event) => setContactEmail(event.target.value)}
              placeholder="operations@company.com" className={inputClass} disabled={busy} />
            <span className="mt-1 block text-[10px] font-normal text-muted-foreground">This is the operator&apos;s contact email, not necessarily your TransitFlow login email.</span>
          </label>
        </div>
      </section>

      <section className={sectionClass}>
        <div className="mb-4 flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-lg bg-brand-accent text-brand-accent-foreground"><MapPin className="size-4" /></span>
          <div>
            <h2 className="text-sm font-semibold text-foreground">Business address</h2>
            <p className="mt-0.5 text-[10px] text-muted-foreground">Where the transport business operates from.</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            City <span className="text-status-danger">*</span>
            <input required minLength={2} maxLength={80} value={city} onChange={(event) => setCity(event.target.value)}
              placeholder="Dhaka" className={inputClass} disabled={busy} />
          </label>
          <label className={labelClass}>
            Area <span className="text-status-danger">*</span>
            <input required minLength={2} maxLength={100} value={area} onChange={(event) => setArea(event.target.value)}
              placeholder="Gulistan" className={inputClass} disabled={busy} />
          </label>
          <label className={labelClass + " sm:col-span-2"}>
            Street address
            <input maxLength={200} value={streetAddress} onChange={(event) => setStreetAddress(event.target.value)}
              placeholder="Road, building or landmark (optional)" className={inputClass} disabled={busy} />
          </label>
        </div>
      </section>

      {error ? (
        <div role="alert" className="rounded-lg border border-status-danger/40 bg-status-danger-soft px-3.5 py-3 text-xs leading-5 text-status-danger">{error}</div>
      ) : null}

      <div className="rounded-xl border border-border bg-muted/40 p-4">
        <h2 className="text-xs font-semibold text-foreground">What happens after submission?</h2>
        <p className="mt-1 text-[10px] leading-5 text-muted-foreground">
          Your application starts as PENDING and is reviewed by a TransitFlow platform administrator. If approved, your account receives an Operator Owner membership while your global account remains PASSENGER. You will continue using the same email and password to sign in.
        </p>
      </div>

      <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
        <Link href="/" className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-border px-4 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground">
          <ArrowLeft className="size-3.5" />Cancel
        </Link>
        <button type="submit" disabled={busy}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60">
          {busy ? <LoaderCircle className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
          {busy ? "Submitting..." : previousApplication ? "Submit new application" : "Submit application"}
        </button>
      </div>
    </form>
  );
}

export default function OperatorApplicationPage() {
  const [application, setApplication] = useState<OperatorApplication | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getMyOperatorApplication(controller.signal)
      .then((record) => {
        setApplication(record);
        setError(null);
      })
      .catch((requestError: unknown) => {
        if (requestError instanceof Error && requestError.name === "AbortError") return;
        setError(requestError instanceof Error ? requestError.message : "Your application status could not be checked.");
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [retryKey]);

  const hasBlockingApplication = application
    && ["PENDING", "APPROVED", "SUSPENDED"].includes(application.status);

  return (
    <RequireGlobalRole allowedRoles={["PASSENGER"]}>
      <div className="flex min-h-screen flex-col bg-background">
        <GlobalNavbar />
        <main className="flex-1 px-4 py-8 sm:px-6 sm:py-12">
          <div className="mx-auto w-full max-w-3xl">
            <Link href="/" className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground transition hover:text-foreground">
              <ArrowLeft className="size-3.5" />Back to TransitFlow
            </Link>
            <div className="mt-4 mb-6">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-teal">Operator onboarding</p>
              <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-foreground">Apply as a transport operator</h1>
              <p className="mt-1.5 text-xs leading-5 text-muted-foreground">Register your transport business on TransitFlow and manage it using your existing passenger account.</p>
            </div>

            {loading ? (
              <div className="space-y-3"><div className="h-28 animate-pulse rounded-xl bg-muted" /><div className="h-64 animate-pulse rounded-xl bg-muted" /></div>
            ) : error ? (
              <section role="alert" className="rounded-xl border border-status-danger/40 bg-card px-5 py-10 text-center">
                <AlertCircle className="mx-auto size-6 text-status-danger" />
                <h2 className="mt-3 text-sm font-semibold text-foreground">Could not check your application</h2>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">{error}</p>
                <button type="button" onClick={() => { setLoading(true); setError(null); setRetryKey((value) => value + 1); }}
                  className="mt-4 inline-flex h-9 items-center rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground">Retry</button>
              </section>
            ) : hasBlockingApplication ? (
              <ExistingApplication application={application} />
            ) : (
              <ApplicationForm previousApplication={application?.status === "REJECTED" ? application : undefined} />
            )}
          </div>
        </main>
        <GlobalFooter />
      </div>
    </RequireGlobalRole>
  );
}
