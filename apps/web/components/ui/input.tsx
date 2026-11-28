import * as React from "react";
import { cn } from "cn";

// Campo suave: fondo translúcido, borde muy tenue y halo al enfocar.
const inputBase =
  "h-12 w-full min-w-0 rounded-[0.875rem] border border-ink/10 bg-white/60 px-4 text-[15px] text-ink shadow-[inset_0_1px_2px_rgb(23_51_31/0.05)] transition-[border-color,box-shadow,background] duration-300 ease-[var(--ease)] outline-none placeholder:text-ink-subtle hover:not-disabled:bg-white/80 focus-visible:border-[var(--primary)]/40 focus-visible:bg-white focus-visible:shadow-[0_0_0_4px_rgb(76_140_43/0.16)] disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-danger/60 aria-invalid:shadow-[0_0_0_4px_rgb(179_38_30/0.1)]";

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
