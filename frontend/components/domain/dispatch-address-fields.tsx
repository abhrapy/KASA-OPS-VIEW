"use client";

import type React from "react";
import { Field } from "@/frontend/components/forms/field";
import { Input } from "@/frontend/components/ui/input";

type AddressParts = { company: string; address: string; pincode: string; contactName: string; contactNumber: string };
const ADDRESS_KEYS: Array<[keyof AddressParts, string]> = [
  ["company", "Company Name"], ["address", "Address"], ["pincode", "Pincode"],
  ["contactName", "Contact Name"], ["contactNumber", "Contact Number"]
];

export function parseDispatchAddress(value: string | null | undefined): AddressParts {
  const result: AddressParts = { company: "", address: "", pincode: "", contactName: "", contactNumber: "" };
  for (const line of (value ?? "").split(/\r?\n/)) {
    const match = line.match(/^\s*(Company Name|Address|Adress|Pincode|Contact Name|Contact Number)\s*[-:]\s*(.*)$/i);
    if (!match) {
      if (line.trim()) result.address = [result.address, line.trim()].filter(Boolean).join("\n");
      continue;
    }
    const key = match[1].toLocaleLowerCase().replaceAll(" ", "");
    const field: keyof AddressParts = key === "companyname" ? "company" : key === "pincode" ? "pincode" : key === "contactname" ? "contactName" : key === "contactnumber" ? "contactNumber" : "address";
    result[field] = [result[field], match[2].trim()].filter(Boolean).join("\n");
  }
  return result;
}

export function formatDispatchAddress(parts: AddressParts): string {
  if (ADDRESS_KEYS.every(([key]) => !parts[key].trim())) return "";
  return ADDRESS_KEYS.map(([key, label]) => `${label} - ${parts[key].trim()}`).join("\n");
}

export type DispatchAddressFieldsProps = {
  shippingAddress: string;
  billingAddress: string;
  shippingSameAsBilling: boolean;
  onShippingAddressChange: (value: string) => void;
  onBillingAddressChange: (value: string) => void;
  onShippingSameAsBillingChange: (value: boolean) => void;
};

export function DispatchAddressFields({
  shippingAddress,
  billingAddress,
  shippingSameAsBilling,
  onShippingAddressChange,
  onBillingAddressChange,
  onShippingSameAsBillingChange
}: DispatchAddressFieldsProps) {
  const shippingParts = parseDispatchAddress(shippingAddress);
  const billingParts = parseDispatchAddress(billingAddress);

  function updateAddress(current: AddressParts, key: keyof AddressParts, value: string, save: (next: string) => void) {
    save(formatDispatchAddress({ ...current, [key]: value }));
  }

  function setSameAsBilling(next: boolean) {
    onShippingSameAsBillingChange(next);
    if (next) onShippingAddressChange(billingAddress);
  }

  function setBillingAddress(value: string) {
    onBillingAddressChange(value);
    if (shippingSameAsBilling) onShippingAddressChange(value);
  }

  return (
    <section className="space-y-3 rounded-2xl border border-border bg-card p-4" aria-label="Shipping and billing addresses">
      <div className="grid gap-4 sm:grid-cols-2">
        {([[
          "Billing Address", billingParts, setBillingAddress, false, "billing"
        ], ["Shipping Address", shippingParts, onShippingAddressChange, shippingSameAsBilling, "shipping"]] as const).map(([title, parts, save, disabled, prefix]) => (
          <div key={title} className="min-w-0">
            <div className="mb-2 flex min-h-11 items-center justify-between gap-3 px-1">
              <h3 className="text-sm font-medium text-foreground">{title}</h3>
              {prefix === "shipping" ? <label className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 text-xs font-medium text-muted-foreground">
                <input
                  type="checkbox"
                  name="shipping-same-as-billing"
                  checked={shippingSameAsBilling}
                  onChange={(event) => setSameAsBilling(event.target.checked)}
                  className="size-4 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                />
                Same as Billing
              </label> : null}
            </div>
            <fieldset disabled={disabled} className="space-y-2 rounded-xl border border-border p-3">
              {ADDRESS_KEYS.map(([key, label]) => <Field key={key} label={label}>
                <Input name={`${prefix}-${key}`} value={parts[key]} onChange={(event) => updateAddress(parts, key, event.target.value, save)} placeholder={label} />
              </Field>)}
            </fieldset>
          </div>
        ))}
      </div>
    </section>
  );
}
