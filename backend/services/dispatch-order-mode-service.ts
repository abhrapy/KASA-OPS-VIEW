export type DispatchOrderMode = "DIRECT" | "SELF_PICK_UP" | "VIA_GSQ";
export type DispatchOrderModeSource = {
  is_physical: boolean;
  is_dispatch_source: boolean;
  stock_location: string | null;
  code: string;
};

export type DispatchOrderDestination =
  | "MANUAL_DESTINATION"
  | "DISTRIBUTOR"
  | "RESELLER"
  | "END_CLIENT"
  | "KASA_DELHI_WAREHOUSE"
  | "KASA_BANGALORE_OFFICE"
  | "BRAND_TURTLE"
  | "BRAND_JJ"
  | "BRAND_PEPE";

const customerDestinations = new Set<DispatchOrderDestination>([
  "MANUAL_DESTINATION",
  "DISTRIBUTOR",
  "RESELLER",
  "END_CLIENT",
]);

export function availableDispatchOrderModes(
  destination: DispatchOrderDestination,
  source: DispatchOrderModeSource | null | undefined,
): DispatchOrderMode[] {
  if (!customerDestinations.has(destination)) return ["DIRECT"];

  const canHandlePhysicalStock = Boolean(source?.is_physical && source.is_dispatch_source
    && ["KASA", "GSQ", "BRAND", "FACTORY"].includes(source.stock_location ?? ""));
  const modes: DispatchOrderMode[] = ["DIRECT"];
  if (canHandlePhysicalStock) modes.push("SELF_PICK_UP");
  if (canHandlePhysicalStock && source?.code !== "GSQ" && source?.stock_location !== "GSQ"
      && source?.stock_location !== "PRODUCTION") {
    modes.push("VIA_GSQ");
  }
  return modes;
}

export function isDispatchOrderModeAllowed(
  mode: DispatchOrderMode,
  destination: DispatchOrderDestination,
  source: DispatchOrderModeSource | null | undefined,
): boolean {
  return availableDispatchOrderModes(destination, source).includes(mode);
}

export function isBlockBackedDispatchOrderModeAllowed(
  mode: DispatchOrderMode,
  source: DispatchOrderModeSource | null | undefined,
): boolean {
  if (!source?.is_physical || !source.is_dispatch_source || !source.stock_location) return false;
  if (mode === "SELF_PICK_UP") return ["KASA", "GSQ"].includes(source.stock_location);
  if (mode === "VIA_GSQ") return ["KASA", "GSQ", "BRAND", "FACTORY"].includes(source.stock_location)
    && source.code !== "GSQ" && source.stock_location !== "GSQ";
  return false;
}
