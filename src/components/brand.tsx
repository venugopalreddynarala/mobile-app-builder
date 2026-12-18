import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={cn("size-8", className)}>
      <rect width="64" height="64" rx="14" className="fill-ink" />
      <g className="fill-primary">
        <rect x="12" y="12" width="16" height="16" rx="3" />
        <rect x="36" y="12" width="16" height="16" rx="3" />
        <rect x="12" y="36" width="16" height="16" rx="3" />
        <rect x="36" y="36" width="7" height="7" rx="1.5" />
        <rect x="45" y="45" width="7" height="7" rx="1.5" />
      </g>
      <g className="fill-ink">
        <rect x="17" y="17" width="6" height="6" rx="1" />
        <rect x="41" y="17" width="6" height="6" rx="1" />
        <rect x="17" y="41" width="6" height="6" rx="1" />
      </g>
    </svg>
  );
}

export function Brand({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-display text-lg font-bold tracking-tight", className)}>
      <BrandMark />
      SmartQR
    </span>
  );
}

export function VegMark({ veg, className }: { veg: boolean; className?: string }) {
  return (
    <span
      role="img"
      aria-label={veg ? "Vegetarian" : "Non-vegetarian"}
      className={cn(
        "inline-flex size-4 shrink-0 items-center justify-center rounded-[3px] border-[1.5px]",
        veg ? "border-veg" : "border-nonveg",
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", veg ? "bg-veg" : "bg-nonveg")} />
    </span>
  );
}
