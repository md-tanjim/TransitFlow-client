"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, LoaderCircle, MapPin, Plus, Save, X } from "lucide-react";
import {
  createAdminLocation,
  updateAdminLocation,
  type AdminLocation,
  type LocationType,
  type SaveLocationInput,
} from "@/lib/admin-api";

const inputClass = "mt-1.5 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-brand-teal focus:ring-2 focus:ring-brand-teal/15";
const labelClass = "text-xs font-medium text-foreground";
const sectionClass = "rounded-xl border border-border bg-card p-4 sm:p-5";

type FormState = {
  slug: string; name: string; nameBangla: string; aliases: string; type: LocationType;
  city: string; district: string; division: string; address: string; longitude: string; latitude: string;
};

function slugify(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function toFormState(location?: AdminLocation): FormState {
  return {
    slug: location?.slug ?? "", name: location?.name ?? "", nameBangla: location?.nameBangla ?? "",
    aliases: location?.aliases.join(", ") ?? "", type: location?.type ?? "BUS_TERMINAL",
    city: location?.city ?? "", district: location?.district ?? "", division: location?.division ?? "",
    address: location?.address ?? "", longitude: location?.coordinates ? String(location.coordinates.longitude) : "",
    latitude: location?.coordinates ? String(location.coordinates.latitude) : "",
  };
}

function parseAliases(value: string) {
  const seen = new Set<string>();
  return value.split(/[\n,]/).map((alias) => alias.trim()).filter((alias) => {
    const key = alias.toLocaleLowerCase();
    if (!alias || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export default function LocationForm({
  initialLocation, onSaved,
}: { initialLocation?: AdminLocation; onSaved?: (location: AdminLocation) => void }) {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(() => toFormState(initialLocation));
  const [slugEdited, setSlugEdited] = useState(Boolean(initialLocation));
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isEditing = Boolean(initialLocation);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const hasLongitude = form.longitude.trim() !== "";
    const hasLatitude = form.latitude.trim() !== "";
    if (hasLongitude !== hasLatitude) {
      setError("Enter both longitude and latitude, or leave both empty.");
      return;
    }

    let coordinates: SaveLocationInput["coordinates"];
    if (hasLongitude && hasLatitude) {
      const longitude = Number(form.longitude);
      const latitude = Number(form.latitude);
      if (!Number.isFinite(longitude) || !Number.isFinite(latitude) ||
          longitude < -180 || longitude > 180 || latitude < -90 || latitude > 90) {
        setError("Coordinates are invalid. Longitude must be −180 to 180 and latitude −90 to 90.");
        return;
      }
      coordinates = { longitude, latitude };
    }

    if (parseAliases(form.aliases).length > 20) {
      setError("A location can have no more than 20 aliases.");
      return;
    }
    if (initialLocation?.nameBangla && !form.nameBangla.trim()) {
      setError("The current API cannot remove an existing Bangla name. Restore its value to continue.");
      return;
    }
    if (initialLocation?.address && !form.address.trim()) {
      setError("The current API cannot remove an existing address. Restore its value to continue.");
      return;
    }
    if (initialLocation?.coordinates && !hasLongitude && !hasLatitude) {
      setError("The current API cannot clear saved coordinates. Restore both values to continue.");
      return;
    }

    const input: SaveLocationInput = {
      slug: form.slug.trim(), name: form.name.trim(),
      ...(form.nameBangla.trim() ? { nameBangla: form.nameBangla.trim() } : {}),
      aliases: parseAliases(form.aliases), type: form.type, city: form.city.trim(),
      district: form.district.trim(), division: form.division.trim(),
      ...(form.address.trim() ? { address: form.address.trim() } : {}),
      ...(coordinates ? { coordinates } : {}),
    };

    setIsSaving(true);
    try {
      const saved = initialLocation
        ? await updateAdminLocation(initialLocation.id, input)
        : await createAdminLocation(input);
      if (onSaved) onSaved(saved);
      else router.push("/admin/locations/" + saved.id);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "The location could not be saved. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link href={initialLocation ? "/admin/locations/" + initialLocation.id : "/admin/locations"}
            className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground transition hover:text-foreground">
            <ArrowLeft className="size-3.5" />{initialLocation ? "Back to location" : "All locations"}
          </Link>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-foreground">{isEditing ? "Edit location" : "Add a location"}</h1>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-muted-foreground">
            {isEditing
              ? "Update the shared terminal and stop catalogue. Changes are used by passenger trip search and operator route builders."
              : "Add a bus terminal or stop to the shared TransitFlow location catalogue."}
          </p>
        </div>
        {initialLocation ? <span className="inline-flex h-7 items-center gap-1.5 self-start rounded-full bg-status-success-soft px-2.5 text-[10px] font-semibold text-status-success"><Check className="size-3" />Active</span> : null}
      </div>

      <section className={sectionClass}>
        <div className="mb-4"><h2 className="text-sm font-semibold text-foreground">Location identity</h2><p className="mt-1 text-[11px] text-muted-foreground">Names and identifiers used across TransitFlow.</p></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>English name <span className="text-status-danger">*</span>
            <input required minLength={2} maxLength={100} value={form.name}
              onChange={(event) => { const value = event.target.value; update("name", value); if (!slugEdited) update("slug", slugify(value)); }}
              placeholder="e.g. Chattogram Bus Terminal" className={inputClass} />
          </label>
          <label className={labelClass}>URL slug <span className="text-status-danger">*</span>
            <input required minLength={2} maxLength={80} pattern="[a-zA-Z0-9-]+" value={form.slug}
              onChange={(event) => { setSlugEdited(true); update("slug", event.target.value); }}
              placeholder="chattogram-bus-terminal" className={inputClass} />
            <span className="mt-1 block text-[10px] font-normal text-muted-foreground">Letters, numbers and hyphens.</span>
          </label>
          <label className={labelClass}>Bangla name
            <input maxLength={100} value={form.nameBangla} onChange={(event) => update("nameBangla", event.target.value)} placeholder="বাংলা নাম" className={inputClass} />
          </label>
          <label className={labelClass}>Location type <span className="text-status-danger">*</span>
            <select value={form.type} onChange={(event) => update("type", event.target.value as LocationType)} className={inputClass}>
              <option value="BUS_TERMINAL">Bus terminal</option><option value="BUS_STOP">Bus stop</option>
            </select>
          </label>
          <label className={labelClass + " sm:col-span-2"}>Search aliases
            <textarea rows={2} maxLength={1600} value={form.aliases} onChange={(event) => update("aliases", event.target.value)}
              placeholder="Separate alternative names with commas or new lines"
              className="mt-1.5 min-h-20 w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-brand-teal focus:ring-2 focus:ring-brand-teal/15" />
            <span className="mt-1 block text-[10px] font-normal text-muted-foreground">Up to 20 aliases. Duplicate entries are removed before saving.</span>
          </label>
        </div>
      </section>

      <section className={sectionClass}>
        <div className="mb-4"><h2 className="text-sm font-semibold text-foreground">Area and address</h2><p className="mt-1 text-[11px] text-muted-foreground">Administrative area fields help passengers find the correct location.</p></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>City <span className="text-status-danger">*</span><input required minLength={2} maxLength={80} value={form.city} onChange={(event) => update("city", event.target.value)} placeholder="Chattogram" className={inputClass} /></label>
          <label className={labelClass}>District <span className="text-status-danger">*</span><input required minLength={2} maxLength={80} value={form.district} onChange={(event) => update("district", event.target.value)} placeholder="Chattogram" className={inputClass} /></label>
          <label className={labelClass}>Division <span className="text-status-danger">*</span><input required minLength={2} maxLength={80} value={form.division} onChange={(event) => update("division", event.target.value)} placeholder="Chattogram" className={inputClass} /></label>
          <label className={labelClass}>Street address<input maxLength={250} value={form.address} onChange={(event) => update("address", event.target.value)} placeholder="Road, area or landmark" className={inputClass} /></label>
        </div>
      </section>

      <section className={sectionClass}>
        <div className="mb-4 flex items-start gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-accent text-brand-accent-foreground"><MapPin className="size-4" /></span>
          <div><h2 className="text-sm font-semibold text-foreground">Map coordinates</h2><p className="mt-1 text-[11px] text-muted-foreground">Optional. Provide both values to store a map point.</p></div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>Longitude<input type="number" step="any" min="-180" max="180" value={form.longitude} onChange={(event) => update("longitude", event.target.value)} placeholder="e.g. 91.8000" className={inputClass} /></label>
          <label className={labelClass}>Latitude<input type="number" step="any" min="-90" max="90" value={form.latitude} onChange={(event) => update("latitude", event.target.value)} placeholder="e.g. 22.3569" className={inputClass} /></label>
        </div>
      </section>

      {error ? <div role="alert" className="rounded-lg border border-status-danger/40 bg-status-danger-soft px-3.5 py-3 text-xs leading-5 text-status-danger">{error}</div> : null}
      <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
        <Link href={initialLocation ? "/admin/locations/" + initialLocation.id : "/admin/locations"} className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-border px-4 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"><X className="size-3.5" />Cancel</Link>
        <button type="submit" disabled={isSaving} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60">
          {isSaving ? <LoaderCircle className="size-3.5 animate-spin" /> : isEditing ? <Save className="size-3.5" /> : <Plus className="size-3.5" />}
          {isSaving ? "Saving..." : isEditing ? "Save changes" : "Create location"}
        </button>
      </div>
    </form>
  );
}
