import type { Metadata } from "next";
import InvitationsPage from "@/components/operator/team/invitations-page";

export const metadata: Metadata = {
  title: "Invitations | TransitFlow Operator",
  description: "Create, review and manage operator team invitations.",
};

export default function Page() {
  return <InvitationsPage />;
}
