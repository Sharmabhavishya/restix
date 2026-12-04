"use client";

import { useState, type ComponentProps } from "react";
import { CheckCircle2, Lock } from "lucide-react";
import { formatPhoneTyping, normalizeWhatsapp } from "@/lib/phone";

/**
 * A WhatsApp number field that assumes India: "+91" sits in front, so people type just the ten
 * digits, grouped as they go ("98765 43210"). Anyone abroad types their own "+country" number
 * (normalizeWhatsapp accepts both). A lock says it's private; it turns into a green check once
 * the number is complete. The server still checks the number.
 */
export function PhoneInput({
  className = "",
  defaultValue,
  onChange,
  ...props
}: Omit<ComponentProps<"input">, "type" | "value" | "defaultValue"> & { defaultValue?: string }) {
  const [value, setValue] = useState(() => formatPhoneTyping(defaultValue ?? ""));
  const valid = normalizeWhatsapp(value) !== null;
  const foreign = value.startsWith("+");
  return (
    <div
      className={`group/phone flex h-12 items-center rounded-[10px] border bg-surface transition-[border-color,box-shadow] duration-150 focus-within:border-accent focus-within:ring-3 focus-within:ring-accent-track ${
        props["aria-invalid"] ? "border-negative" : valid ? "border-positive-line" : "border-control hover:border-control-hover"
      } ${className}`}
    >
      <span
        aria-hidden
        className={`ml-1.5 flex h-9 flex-none items-center rounded-[7px] bg-raised px-2.5 text-[15px] font-semibold transition-opacity ${foreign ? "opacity-40" : "text-ink"}`}
      >
        +91
      </span>
      <input
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        placeholder="98765 43210"
        value={value}
        onChange={(e) => {
          const el = e.target;
          // Regroup only while typing at the end, so editing the middle doesn't throw the caret.
          const atEnd = el.selectionStart === el.value.length;
          setValue(atEnd ? formatPhoneTyping(el.value) : el.value);
          onChange?.(e);
        }}
        // The ring is on the whole box (focus-within), so the bare input inside draws none.
        style={{ outline: "none" }}
        className="num h-full min-w-0 flex-1 bg-transparent px-3 text-[17px] font-medium tracking-[0.02em] text-ink placeholder:text-placeholder placeholder:font-normal focus:outline-none"
        {...props}
      />
      <span aria-hidden className="mr-3 flex size-5 flex-none items-center justify-center">
        {valid ? (
          <CheckCircle2 key="ok" className="tick-in size-5 text-positive" />
        ) : (
          <Lock key="lock" className="size-4 text-muted" />
        )}
      </span>
    </div>
  );
}
