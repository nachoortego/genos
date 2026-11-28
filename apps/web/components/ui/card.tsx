import * as React from "react";
import { cn } from "cn";

// gn-card: radio lg, borde decorativo y sombra 1. Preferí bordes a sombras.
function Card({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card"
      className={cn(
        "rounded-lg border border-border bg-card p-5 text-card-foreground shadow-card",
        className,
      )}
      {...props}
    />
  );
}

export { Card };
