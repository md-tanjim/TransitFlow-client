import type { Metadata } from "next";
import InvitationDetailPage from "@/components/operator/team/invitation-detail-page";

export const metadata: Metadata = {
  title: "Invitation Details | TransitFlow Operator",
  description: "Review an operator team invitation.",
};

export default function Page() {
  return <InvitationDetailPage />;
}
