import type { BusAmenity } from "@/lib/operator-api";

export const BUS_AMENITY_OPTIONS: Array<{ value: BusAmenity; label: string }> = [
  { value: "WIFI", label: "Wi-Fi" },
  { value: "USB_CHARGING", label: "USB charging" },
  { value: "READING_LIGHT", label: "Reading light" },
  { value: "BLANKET", label: "Blanket" },
  { value: "WATER_BOTTLE", label: "Water bottle" },
  { value: "ENTERTAINMENT", label: "Entertainment" },
  { value: "TOILET", label: "Toilet" },
];
