import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Bewust een native <select>: alle formulieren in deze applicatie posten naar
 * server actions, en een native select werkt daarin zonder client-state.
 */
const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement> & {
    options?: { value: string; label: string }[];
    placeholder?: string;
  }
>(({ className, options, placeholder, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      "flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
      className,
    )}
    {...props}
  >
    {placeholder !== undefined && <option value="">{placeholder}</option>}
    {options?.map((o) => (
      <option key={o.value} value={o.value}>
        {o.label}
      </option>
    ))}
    {children}
  </select>
));
Select.displayName = "Select";

export { Select };
