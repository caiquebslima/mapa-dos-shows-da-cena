import type { ReactNode } from "react";
import { Req } from "@/components/forms/required";
import { Label } from "@/components/ui/label";

/** Label + control + error, wired for screen readers. */
export function Field({
  label,
  id,
  error,
  children,
  hint,
  required,
}: {
  label: string;
  id: string;
  error?: string;
  hint?: string;
  /** Shows the "*" (the control itself says required to screen readers). */
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} id={`${id}-label`} className="text-base font-bold">
        {label}
        {required && <Req />}
      </Label>
      {children}
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm font-bold text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
