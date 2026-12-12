import { createContext, useContext } from "react";

const TextEditingAvailability = createContext(true);
export const EditingAvailabilityProvider = TextEditingAvailability.Provider;

export function useTextEditingEnabled() {
  const allowed = useContext(TextEditingAvailability);
  return allowed && (import.meta.env.MODE === 'review' || (import.meta.env.DEV && import.meta.env.MODE === "versions"));
}

/** Highlight one text element without changing its layout or Motion transform. */
export function editingTextClass(active: boolean, className?: string, inline = false) {
  return active
    ? [className, "editable-text", "editable-text--active", inline && "editable-text--inline"].filter(Boolean).join(" ")
    : className;
}

const VersionInspection = createContext(false);
export const VersionInspectionProvider = VersionInspection.Provider;
export function useVersionInspection() { return useContext(VersionInspection); }
