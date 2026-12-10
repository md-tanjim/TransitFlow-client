import Link from "next/link";
import type { ReactNode } from "react";
import {
  BusFront,
  ChevronDown,
  Mail,
  MapPin,
  Phone,
} from "lucide-react";

const QUICK_LINKS = [
  { label: "Find Trips", href: "/#trip-search-panel" },
  { label: "My Bookings", href: "/bookings" },
  { label: "Help", href: "/#help" },
  { label: "About TransitFlow", href: "/#about" },
] as const;

const SUPPORT_LINKS = [
  { label: "Booking Guide", href: "/#how-it-works" },
  { label: "Seat Selection Guide", href: "/#how-it-works" },
  { label: "Booking Status", href: "/bookings" },
  { label: "Contact Support", href: "/#help" },
] as const;

function FooterLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-7 items-center text-xs text-muted-foreground transition-colors hover:text-brand-teal focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-teal"
    >
      {children}
    </Link>
  );
}

function FooterLinkGroup({
  title,
  links,
  defaultOpen = false,
}: {
  title: string;
  links: ReadonlyArray<{ label: string; href: string }>;
  defaultOpen?: boolean;
}) {
  return (
    <>
      <div className="hidden sm:block">
        <h2 className="mb-3 text-xs font-semibold text-foreground">{title}</h2>
        <ul className="space-y-1">
          {links.map((link) => (
            <li key={link.label}>
              <FooterLink href={link.href}>{link.label}</FooterLink>
            </li>
          ))}
        </ul>
      </div>

      <details
        className="group border-b border-border py-3 last:border-b-0 sm:hidden"
        open={defaultOpen}
      >
        <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between gap-3 text-xs font-semibold text-foreground marker:hidden [&::-webkit-details-marker]:hidden">
          {title}
          <ChevronDown className="size-3.5 text-muted-foreground transition-transform group-open:rotate-180" />
        </summary>
        <ul className="space-y-1 pb-1 pt-2">
          {links.map((link) => (
            <li key={link.label}>
              <FooterLink href={link.href}>{link.label}</FooterLink>
            </li>
          ))}
        </ul>
      </details>
    </>
  );
}

function ContactDetails() {
  return (
    <section aria-labelledby="footer-contact-title">
      <h2 id="footer-contact-title" className="text-xs font-semibold text-foreground">
        Get in Touch
      </h2>
      <p className="mb-3 mt-1 text-[10px] text-muted-foreground">
        Contact details coming soon
      </p>
      <ul className="space-y-2.5">
        <li className="flex items-center gap-2.5 text-xs text-muted-foreground">
          <Mail className="size-3.5 shrink-0 text-brand-teal" />
          <span>Email support coming soon</span>
        </li>
        <li className="flex items-center gap-2.5 text-xs text-muted-foreground">
          <Phone className="size-3.5 shrink-0 text-brand-teal" />
          <span>Phone support coming soon</span>
        </li>
        <li className="flex items-center gap-2.5 text-xs text-muted-foreground">
          <MapPin className="size-3.5 shrink-0 text-brand-teal" />
          <span>Bangladesh</span>
        </li>
      </ul>
    </section>
  );
}

function LegalPlaceholder({ children }: { children: ReactNode }) {
  return (
    <span
      aria-disabled="true"
      title="This page has not been published yet."
      className="cursor-default text-xs text-muted-foreground/75"
    >
      {children}
    </span>
  );
}

export default function GlobalFooter() {
  return (
    <footer className="border-t border-border bg-card text-foreground">
      <div className="mx-auto max-w-[1160px] px-5 pb-5 pt-9 sm:px-7 sm:pt-10 lg:pt-12">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-7 lg:grid-cols-[1.25fr_0.8fr_0.9fr_1fr] lg:gap-10">
          <section className="pb-5 sm:pb-0" aria-label="TransitFlow">
            <Link
              href="/"
              aria-label="TransitFlow home"
              className="inline-flex items-center gap-2.5 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-teal"
            >
              <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
                <BusFront className="size-[17px]" />
              </span>
              <span className="text-sm font-semibold tracking-[-0.02em] text-foreground">
                TransitFlow
              </span>
            </Link>
            <p className="mt-3 max-w-[250px] text-xs leading-5 text-muted-foreground">
              Making bus travel across Bangladesh easier, more convenient and accessible.
            </p>
          </section>

          <FooterLinkGroup title="Quick Links" links={QUICK_LINKS} />
          <FooterLinkGroup title="Passenger Support" links={SUPPORT_LINKS} />
          <div className="pt-2 sm:pt-0">
            <ContactDetails />
          </div>
        </div>

        <div className="mt-7 flex flex-col gap-3 border-t border-border pt-4 text-[10px] text-muted-foreground sm:mt-9 sm:flex-row sm:items-center sm:justify-between sm:pt-5">
          <p>© {new Date().getFullYear()} TransitFlow. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <LegalPlaceholder>Privacy Policy</LegalPlaceholder>
            <LegalPlaceholder>Terms &amp; Conditions</LegalPlaceholder>
          </div>
        </div>
      </div>
    </footer>
  );
}
