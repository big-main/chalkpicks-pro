import { AlertTriangle, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export function QuantOfflineNotice({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex items-start gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-100",
        compact ? "px-3 py-2 text-xs" : "px-4 py-3 text-sm",
        className
      )}
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
      <div>
        <p className="font-semibold">Quant engine currently offline</p>
        <p className="mt-0.5 text-amber-100/75">
          Elo ratings, probability projections, and quant sizing are unavailable
          until the sidecar reconnects. No predictions are being fabricated.
        </p>
      </div>
    </div>
  );
}

export function QuantTooltip({
  children,
  message = "This feature requires the Python quant sidecar and is temporarily unavailable.",
}: {
  children: React.ReactNode;
  message?: string;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0} className="inline-flex cursor-not-allowed">
          {children}
          <Info
            aria-hidden="true"
            className="ml-1 h-3.5 w-3.5 text-amber-400"
          />
        </span>
      </TooltipTrigger>
      <TooltipContent>{message}</TooltipContent>
    </Tooltip>
  );
}
