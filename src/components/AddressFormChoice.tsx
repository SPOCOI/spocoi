"use client";

import { useState, useTransition } from "react";
import { setAddressForm } from "@/app/actions/account";
import type { AddressForm } from "@/lib/address-form";

export type AddressChoice = AddressForm | "neutral";
type Choice = AddressChoice;

/** Feminine, masculine or no preference: only for the chat's grammar. */
export function AddressFormChoice({
  initial,
  label,
  note,
  failed,
  options,
}: {
  initial: AddressForm | null;
  label: string;
  note: string;
  failed: string;
  options: Record<Choice, string>;
}) {
  const [choice, setChoice] = useState<Choice>(initial ?? "neutral");
  const [error, setError] = useState(false);
  const [pending, startTransition] = useTransition();

  function choose(next: Choice) {
    if (next === choice || pending) return;
    const previous = choice;
    setChoice(next);
    setError(false);
    startTransition(async () => {
      const result = await setAddressForm(next === "neutral" ? null : next);
      if (result.status !== "ok") {
        setChoice(previous);
        setError(true);
      }
    });
  }

  return (
    <fieldset className="mt-3 border-t border-line pt-4">
      <legend className="sr-only">{label}</legend>
      <p aria-hidden className="text-sm text-ink">{label}</p>
      <AddressFormRadios value={choice} onChange={choose} options={options} />
      <p className="mt-3 text-xs leading-relaxed text-ink-faint">{note}</p>
      {error && (
        <p role="alert" className="mt-2 text-xs text-red-600">
          {failed}
        </p>
      )}
    </fieldset>
  );
}

/** The three choices on their own, for a form that saves them itself. */
export function AddressFormRadios({
  value,
  onChange,
  options,
}: {
  value: Choice;
  onChange: (next: Choice) => void;
  options: Record<Choice, string>;
}) {
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {(["feminine", "masculine", "neutral"] as const).map((option) => (
        <label
          key={option}
          className={`cursor-pointer rounded-full border px-4 py-2 text-sm transition-colors focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand-deep ${
            value === option
              ? "border-brand bg-brand font-semibold text-on-brand"
              : "border-line text-ink-soft hover:border-ink-faint hover:text-ink"
          }`}
        >
          <input
            type="radio"
            name="address-form"
            value={option}
            checked={value === option}
            onChange={() => onChange(option)}
            className="sr-only"
          />
          {options[option]}
        </label>
      ))}
    </div>
  );
}
