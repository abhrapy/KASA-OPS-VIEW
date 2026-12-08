"use client";

import * as React from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/frontend/components/ui/button";
import { Field } from "@/frontend/components/forms/field";
import { Input } from "@/frontend/components/ui/input";
import { Select } from "@/frontend/components/ui/select";
import { COURIERS } from "@/backend/services/courier-service";

const STORAGE_KEY = "kasa.dispatch.courier-options";
const DEFAULT_COURIER_OPTIONS = COURIERS;

type CourierPickerProps = {
  name: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  label?: string;
};

export function CourierPicker({ name, value, onChange, disabled, label = "Courier" }: CourierPickerProps) {
  const [options, setOptions] = React.useState<string[]>([...DEFAULT_COURIER_OPTIONS]);
  const [adding, setAdding] = React.useState(false);
  const [newOption, setNewOption] = React.useState("");
  const addFormId = React.useId();

  React.useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
      if (Array.isArray(saved)) {
        setOptions(Array.from(new Set([...DEFAULT_COURIER_OPTIONS, ...saved.filter((item): item is string => typeof item === "string" && item.trim().length > 0)])));
      }
    } catch {
      // Keep the built-in options when browser storage is unavailable or malformed.
    }
  }, []);

  const availableOptions = Array.from(new Set([...options, value].filter(Boolean)));

  function addOption() {
    const normalized = newOption.trim();
    if (!normalized) return;
    const next = Array.from(new Set([...options, normalized]));
    setOptions(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next.filter((option) => !DEFAULT_COURIER_OPTIONS.includes(option as typeof DEFAULT_COURIER_OPTIONS[number]))));
    } catch {
      // The new option remains available for this form even if persistence is blocked.
    }
    onChange(normalized);
    setNewOption("");
    setAdding(false);
  }

  return (
    <div className="space-y-2">
      <Field label={label}>
        <div className="flex gap-2">
          <Select name={name} value={value} onChange={(event) => onChange(event.target.value)} disabled={disabled}>
            <option value="">Select courier</option>
            {availableOptions.map((option) => <option key={option} value={option}>{option}</option>)}
          </Select>
          <Button
            type="button"
            variant="outline"
            size="md"
            aria-label={adding ? "Close courier option form" : "Add courier option"}
            aria-expanded={adding}
            aria-controls={addFormId}
            title={adding ? "Close courier option form" : "Add courier option"}
            disabled={disabled}
            onClick={() => setAdding((open) => !open)}
          >
            {adding ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          </Button>
        </div>
      </Field>
      {adding ? (
        <div id={addFormId} className="flex gap-2">
          <Input
            autoFocus
            aria-label="New courier option"
            placeholder="Courier name"
            value={newOption}
            onChange={(event) => setNewOption(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                addOption();
              }
            }}
          />
          <Button type="button" variant="secondary" disabled={!newOption.trim()} onClick={addOption}>Add</Button>
        </div>
      ) : null}
    </div>
  );
}
