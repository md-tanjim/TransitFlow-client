import type { Metadata } from "next";
import InvitationPreviewPage from "@/components/onboarding/invitations/invitation-preview-page";

export const metadata: Metadata = {
  title: "Team Invitation | TransitFlow",
  description: "Review and accept an invitation to join a TransitFlow operator team.",
};

export default function Page() {
  return <InvitationPreviewPage />;
}
