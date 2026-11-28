import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "cn";
import { inputBase } from "./input";

// gn-select: select nativo con el chevron de Lucide.
function Select({ className, children, ...props }: React.ComponentProps<"select">) {
  return (
    <div className="relative">
      <select
        data-slot="select"
        className={cn(inputBase, "cursor-pointer appearance-none pr-10", className)}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        aria-hidden
        strokeWidth={1.75}
        className="pointer-events-none absolute top-1/2 right-3 size-[18px] -translate-y-1/2 text-ink-muted"
      />
    </div>
  );
}

export { Select };
