import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

// gn-badge. `accent` es sólo para "Recomendado": una por vista o por grupo.
const badgeVariants = cva(
  "inline-flex h-[26px] items-center gap-1.5 rounded-full px-2.5 text-[13px] leading-none font-medium whitespace-nowrap",
  {
    variants: {
      variant: {
        neutral: "bg-surface-200 text-ink",
        outline: "border border-border-strong bg-transparent text-ink",
        success: "bg-success-bg text-success",
        warning: "bg-warning-bg text-warning",
        danger: "bg-danger-bg text-danger",
        info: "bg-info-bg text-info",
        accent: "bg-accent text-accent-foreground",
        data: "num rounded-xs bg-surface-200 text-xs tracking-[0.02em] text-ink",
      },
    },
    defaultVariants: { variant: "neutral" },
  },
);

function Badge({
  className,
  variant,
  dot = false,
  children,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants> & { dot?: boolean }) {
  return (
    <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props}>
      {dot && <span aria-hidden className="size-2 rounded-full bg-current" />}
      {children}
    </span>
  );
}

export { Badge, badgeVariants };
