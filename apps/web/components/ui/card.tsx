"use client";

import * as React from "react";
import { cn } from "cn";

/** Tarjeta de vidrio con brillo que sigue al mouse. */
function Card({ className, onPointerMove, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card"
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
        e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
        onPointerMove?.(e);
      }}
      className={cn("glass shine rounded-[2rem] p-6 text-card-foreground", className)}
      {...props}
    />
  );
}

export { Card };
