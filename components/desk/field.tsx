"use client";

import { Info } from "lucide-react";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { sanitizeAmount, sanitizeCount } from "@/lib/calculations";

export function Field({
  id,
  label,
  value,
  onChange,
  error,
  tooltip,
  suffix,
  inputMode = "decimal",
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  tooltip: string;
  suffix?: string;
  inputMode?: "decimal" | "numeric";
}) {
  const [rejected, setRejected] = useState<{ value: string; message: string } | null>(null);
  const message = error ?? (rejected?.value === value ? rejected.message : null);

  const handleChange = (raw: string) => {
    const next = inputMode === "numeric" ? sanitizeCount(raw) : sanitizeAmount(raw);
    if (next === null) {
      setRejected({
        value,
        message:
          inputMode === "numeric"
            ? "Use a whole number, zero or greater."
            : "Enter a number. Letters and extra symbols are left out.",
      });
      return;
    }
    setRejected(null);
    onChange(next);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1.5">
        <Label htmlFor={id} className="text-[13px] text-foreground/90">
          {label}
        </Label>
        <Tooltip>
          <TooltipTrigger
            type="button"
            delay={120}
            closeOnClick={false}
            aria-label={`About ${label}`}
            className="inline-flex size-4 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-gold focus-visible:text-gold focus-visible:outline-none"
          >
            <Info className="size-3.5" />
          </TooltipTrigger>
          <TooltipContent side="top" className="block max-w-64 text-left leading-relaxed">
            {tooltip}
          </TooltipContent>
        </Tooltip>
      </div>
      <div className="relative">
        <Input
          id={id}
          value={value}
          onChange={(event) => handleChange(event.target.value)}
          inputMode={inputMode}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={message ? true : undefined}
          aria-describedby={message ? `${id}-note` : undefined}
          className="h-11 bg-background/50 pr-12 font-mono text-base tabular-nums"
        />
        {suffix ? (
          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 font-mono text-[11px] tracking-wide text-muted-foreground uppercase">
            {suffix}
          </span>
        ) : null}
      </div>
      {message ? (
        <p id={`${id}-note`} className="text-xs leading-relaxed text-loss">
          {message}
        </p>
      ) : null}
    </div>
  );
}
