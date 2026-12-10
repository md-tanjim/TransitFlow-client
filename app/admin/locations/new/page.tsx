import type { Metadata } from "next";
import LocationForm from "@/components/admin/locations/location-form";

export const metadata: Metadata = {
  title: "Add Location | TransitFlow Admin",
  description: "Add a terminal or stop to the shared TransitFlow location catalogue.",
};

export default function Page() {
  return <LocationForm />;
}
