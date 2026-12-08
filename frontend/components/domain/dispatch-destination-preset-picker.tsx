"use client";

import * as React from "react";
import { Check, Plus, Search, X } from "lucide-react";
import { toast } from "sonner";
import { useCreateDispatchDestinationPresetMutation, useDispatchDestinationPresetsQuery, type DispatchDestinationPreset, type DispatchDestinationType } from "@/backend/services/dispatch-destination-presets-service";
import { Button } from "@/frontend/components/ui/button";
import { Input } from "@/frontend/components/ui/input";
import { formatDispatchAddress, parseDispatchAddress } from "@/frontend/components/domain/dispatch-address-fields";

export function DispatchDestinationPresetPicker({
  destinationType,
  disabled = false,
  canAdd = true,
  includeAddress = true,
  value,
  onNameChange,
  inputLabel,
  allowManualEntry = false,
  onSelect
}: {
  destinationType: DispatchDestinationType;
  disabled?: boolean;
  canAdd?: boolean;
  includeAddress?: boolean;
  value?: string;
  onNameChange?: (name: string) => void;
  inputLabel?: string;
  allowManualEntry?: boolean;
  onSelect: (preset: DispatchDestinationPreset) => void;
}) {
  const presets = useDispatchDestinationPresetsQuery(destinationType, !disabled, includeAddress);
  const create = useCreateDispatchDestinationPresetMutation(destinationType);
  const [query, setQuery] = React.useState("");
  const [isOpen, setIsOpen] = React.useState(false);
  const [showCreate, setShowCreate] = React.useState(false);
  const [name, setName] = React.useState("");
  const [city, setCity] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [pincode, setPincode] = React.useState("");
  const [contactName, setContactName] = React.useState("");
  const [contactNumber, setContactNumber] = React.useState("");
  const rootRef = React.useRef<HTMLDivElement>(null);
  const inputValue = value ?? query;
  const filtered = React.useMemo(() => {
    const needle = inputValue.trim().toLocaleLowerCase();
    return (presets.data ?? []).filter((preset) => !needle || `${preset.name} ${preset.city}`.toLocaleLowerCase().includes(needle));
  }, [presets.data, inputValue]);

  function updateInputValue(nextValue: string) {
    if (value === undefined) setQuery(nextValue);
    onNameChange?.(nextValue);
  }

  React.useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  const resetCreate = () => { setName(""); setCity(""); setAddress(""); setPincode(""); setContactName(""); setContactNumber(""); setShowCreate(false); };
  const submitCreate = async () => {
    try {
      const fullAddress = formatDispatchAddress({ company: name, address, pincode, contactName, contactNumber });
      const preset = await create.mutateAsync({ name: name.trim(), city: city.trim(), full_address: fullAddress });
      onSelect(preset);
      setQuery("");
      setIsOpen(false);
      resetCreate();
      toast.success("Destination saved and selected");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save destination");
    }
  };

  return (
    <div ref={rootRef} className="relative space-y-2">
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
          <Input
            value={inputValue}
            disabled={disabled}
            required={allowManualEntry}
            onFocus={() => setIsOpen(true)}
            onChange={(event) => { updateInputValue(event.target.value); setIsOpen(true); }}
            placeholder={allowManualEntry ? "Search saved names or enter a name" : `Search ${destinationType.toLocaleLowerCase().replaceAll("_", " ")} presets...`}
            aria-label={inputLabel ?? `Search ${destinationType.toLocaleLowerCase().replaceAll("_", " ")} presets`}
            className="pl-9"
          />
        </div>
        {canAdd ? <Button type="button" variant="outline" size="sm" className="h-10 w-10 shrink-0 px-0" disabled={disabled} aria-label={`Add ${destinationType.toLocaleLowerCase().replaceAll("_", " ")} preset`} title="Add new destination" onClick={() => { setShowCreate((value) => !value); setIsOpen(false); }}>
          {showCreate ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
        </Button> : null}
      </div>
      {isOpen ? (
        <div className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-border bg-elevated p-1 shadow-soft">
          {presets.isLoading ? <div className="px-3 py-4 text-sm text-muted-foreground">Loading destinations…</div> : null}
          {presets.error ? <div className="px-3 py-4 text-sm text-rose-600">Could not load saved destinations.</div> : null}
          {!presets.isLoading && !presets.error && filtered.map((preset) => (
            <button key={preset.id} type="button" className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left hover:bg-muted" onClick={() => {
              const selectedPreset = includeAddress
                ? { ...preset, full_address: formatDispatchAddress({ ...parseDispatchAddress(preset.full_address), company: preset.name }) }
                : { ...preset, full_address: "" };
              onSelect(selectedPreset);
              if (value === undefined) setQuery(preset.name);
              setIsOpen(false);
            }}>
              <span className="min-w-0"><span className="block truncate text-sm font-medium">{preset.name}</span><span className="block text-xs text-muted-foreground">{preset.city}</span></span>
              <Check className="ml-2 h-4 w-4 shrink-0 text-primary" />
            </button>
          ))}
          {!presets.isLoading && !presets.error && !filtered.length ? <div className="px-3 py-4 text-sm text-muted-foreground">{allowManualEntry ? inputValue.trim() ? "No saved preset matches. The entered name will be used." : "No saved presets found. Enter a name manually." : "No saved destinations found."}</div> : null}
        </div>
      ) : null}
      {showCreate ? (
        <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-3">
          <div className="text-sm font-semibold">Add {destinationType.toLocaleLowerCase().replaceAll("_", " ")}</div>
          <Input value={name} maxLength={160} required disabled={create.isPending} onChange={(event) => setName(event.target.value)} placeholder="Company Name" aria-label="Company name" />
          <Input value={city} maxLength={120} required disabled={create.isPending} onChange={(event) => setCity(event.target.value)} placeholder="City" aria-label="Destination city" />
          <Input value={address} maxLength={1800} required disabled={create.isPending} onChange={(event) => setAddress(event.target.value)} placeholder="Address" aria-label="Address" />
          <Input value={pincode} maxLength={20} disabled={create.isPending} onChange={(event) => setPincode(event.target.value)} placeholder="Pincode" aria-label="Pincode" />
          <Input value={contactName} maxLength={160} disabled={create.isPending} onChange={(event) => setContactName(event.target.value)} placeholder="Contact Name" aria-label="Contact name" />
          <Input value={contactNumber} maxLength={40} disabled={create.isPending} onChange={(event) => setContactNumber(event.target.value)} placeholder="Contact Number" aria-label="Contact number" />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" disabled={create.isPending} onClick={resetCreate}>Cancel</Button>
            <Button type="button" size="sm" disabled={create.isPending || !name.trim() || !city.trim() || !address.trim()} onClick={() => void submitCreate()}>{create.isPending ? "Saving…" : "Save destination"}</Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
