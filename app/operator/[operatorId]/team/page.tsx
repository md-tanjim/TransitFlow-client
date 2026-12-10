import type { Metadata } from "next";
import TeamPage from "@/components/operator/team/team-page";

export const metadata: Metadata = {
  title: "Team | TransitFlow Operator",
  description: "Manage active operator team memberships.",
};

export default function Page() {
  return <TeamPage />;
}
