import * as React from "react";
import { cn } from "cn";
import { Label } from "./label";

/** gn-field: label siempre visible, control, ayuda y error enlazados. */
function Field({
  id,
  label,
  help,
  error,
  className,
  children,
}: {
  id: string;
  label: React.ReactNode;
  help?: React.ReactNode;
  error?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {help && !error && (
        <span id={`${id}-help`} className="text-[13px] leading-[18px] text-ink-muted">
          {help}
        </span>
      )}
      {error && (
        <span id={`${id}-error`} className="text-[13px] leading-[18px] font-medium text-danger">
          {error}
        </span>
      )}
    </div>
  );
}

/** Props de accesibilidad para el control de un Field. */
function fieldControlProps(id: string, error?: string, help?: boolean) {
  return {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${id}-error` : help ? `${id}-help` : undefined,
  } as const;
}

export { Field, fieldControlProps };
