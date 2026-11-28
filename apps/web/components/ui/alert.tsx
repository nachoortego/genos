import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import { cn } from "cn";

// gn-alert: ícono + título + una oración que diga qué pasó y qué hacer.
// El texto va en ink; el color del estado está en el fondo y en el ícono.
const alertVariants = cva(
  "enter flex w-full items-start gap-3 rounded-2xl border border-white/70 px-4 py-3.5 text-left text-sm leading-5 text-ink shadow-[var(--glass-inner),0_4px_14px_-8px_rgb(23_51_31/0.18)]",
  {
    variants: {
      variant: {
        info: "bg-info-bg [&>svg]:text-info",
        success: "bg-success-bg [&>svg]:text-success",
        warning: "bg-warning-bg [&>svg]:text-warning",
        danger: "bg-danger-bg [&>svg]:text-danger",
      },
    },
    defaultVariants: { variant: "info" },
  },
);

const ICONS = { info: Info, success: CircleCheck, warning: TriangleAlert, danger: CircleAlert };

function Alert({
  className,
  variant = "info",
  title,
  children,
  action,
  ...props
}: Omit<React.ComponentProps<"div">, "title"> &
  VariantProps<typeof alertVariants> & { title?: React.ReactNode; action?: React.ReactNode }) {
  const Icon = ICONS[variant ?? "info"];
  return (
    <div
      data-slot="alert"
      role={variant === "danger" ? "alert" : "status"}
      className={cn(alertVariants({ variant }), className)}
      {...props}
    >
      <Icon aria-hidden strokeWidth={1.75} className="mt-px size-5 shrink-0" />
      <div className="min-w-0 flex-1">
        {title && <span className="block font-semibold">{title}</span>}
        {children}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export { Alert };
