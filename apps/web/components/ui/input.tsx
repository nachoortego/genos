import * as React from "react";
import { cn } from "cn";

// gn-input: 44 px, borde de control (3:1) y anillo de foco de 2 px.
const inputBase =
  "min-h-11 w-full min-w-0 rounded-sm border border-border-strong bg-surface-100 px-3 text-[15px] text-ink placeholder:text-ink-subtle focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-danger";

function Input({
  className,
  type,
  mono = false,
  ...props
}: React.ComponentProps<"input"> & { mono?: boolean }) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(inputBase, mono && "num text-sm", className)}
      {...props}
    />
  );
}

export { Input, inputBase };
