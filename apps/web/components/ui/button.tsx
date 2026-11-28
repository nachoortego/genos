import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import { Slot } from "radix-ui";

// Botones pill con resorte: suben 1 px al pasar el mouse y se achican al
// apretar. Colores de Genos; la acción primaria es una sola por vista.
const buttonVariants = cva(
  "relative inline-flex shrink-0 cursor-pointer items-center justify-center gap-2.5 rounded-full border border-transparent font-sans text-[15px] leading-none font-medium whitespace-nowrap no-underline transition-[transform,box-shadow,background,opacity] duration-500 ease-[var(--spring)] select-none active:not-disabled:scale-[0.97] active:not-disabled:duration-100 disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-[18px]",
  {
    variants: {
      variant: {
        default:
          "bg-gradient-to-b from-[var(--primary-hover)] to-[var(--primary)] text-primary-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_8px_20px_-6px_rgb(23_51_31/0.5)] hover:not-disabled:-translate-y-px hover:not-disabled:shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_14px_28px_-8px_rgb(23_51_31/0.55)]",
        accent:
          "bg-gradient-to-b from-[var(--accent)] to-[var(--accent-hover)] text-accent-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.45),0_8px_20px_-6px_rgb(154_110_0/0.45)] hover:not-disabled:-translate-y-px hover:not-disabled:shadow-[inset_0_1px_0_rgb(255_255_255/0.45),0_14px_28px_-8px_rgb(154_110_0/0.5)]",
        secondary:
          "glass text-ink shadow-[var(--glass-inner),0_4px_14px_-6px_rgb(23_51_31/0.16)] hover:not-disabled:-translate-y-px hover:not-disabled:bg-[var(--glass-strong)]",
        ghost: "bg-transparent text-ink-muted hover:bg-white/60 hover:text-ink",
        danger:
          "border-danger/25 bg-white/60 text-danger shadow-[var(--glass-inner)] hover:not-disabled:border-danger/50 hover:not-disabled:bg-white",
        link: "h-auto min-h-0 rounded-none px-0 font-medium text-link underline-offset-4 hover:underline active:not-disabled:scale-100",
      },
      size: {
        default: "h-12 px-[1.4rem]",
        sm: "h-9 px-4 text-sm",
        xs: "h-8 px-3.5 text-[13px]",
        icon: "size-11",
        "icon-sm": "size-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot.Root : "button";

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
