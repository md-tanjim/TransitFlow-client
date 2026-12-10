import type { Metadata } from "next";
import BusCreatePage from "@/components/operator/buses/bus-create-page";

export const metadata: Metadata = {
  title: "Add Bus | TransitFlow Operator",
  description: "Register a bus and define its seat layout.",
};

export default function Page() {
  return <BusCreatePage />;
}
