"use client";

import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Basis, SummaryEvaluation } from "@/lib/calculations";
import { Field } from "./field";

export type SummaryState = {
  total: string;
  wins: string;
  losses: string;
  breakeven: string;
  rWin: string;
  rLoss: string;
  moneyWin: string;
  moneyLoss: string;
};

export function SummaryPanel({
  basis,
  state,
  evaluation,
  onBasis,
  onChange,
  onSample,
  onClear,
}: {
  basis: Basis;
  state: SummaryState;
  evaluation: SummaryEvaluation;
  onBasis: (basis: Basis) => void;
  onChange: (state: SummaryState) => void;
  onSample: () => void;
  onClear: () => void;
}) {
  const monetary = basis === "money";
  const averageWin = monetary ? state.moneyWin : state.rWin;
  const averageLoss = monetary ? state.moneyLoss : state.rLoss;
  const set = (patch: Partial<SummaryState>) => onChange({ ...state, ...patch });

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-3xl tracking-tight">Summary</h2>
            <p className="mt-1 max-w-md text-sm leading-relaxed text-muted-foreground">
              Totals and averages only. This desk does not know the order of the trades.
            </p>
          </div>
          <Tabs
            value={basis}
            onValueChange={(value) => {
              if (value === "r" || value === "money") onBasis(value);
            }}
          >
            <TabsList className="h-10">
              <TabsTrigger value="r" className="px-3">
                R-multiple
              </TabsTrigger>
              <TabsTrigger value="money" className="px-3">
                Monetary
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        <p className="max-w-lg text-sm leading-relaxed text-muted-foreground">
          An average R cannot be turned into money from these fields. If risk changed from trade to trade, enter each basis on its own.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          id="total-trades"
          label="Total trades"
          value={state.total}
          onChange={(total) => set({ total })}
          inputMode="numeric"
          error={evaluation.fieldErrors.total}
          tooltip="Winning trades, losing trades, and breakeven trades added together. The three counts have to equal this number."
        />
        <Field
          id="winning-trades"
          label="Winning trades"
          value={state.wins}
          onChange={(wins) => set({ wins })}
          inputMode="numeric"
          error={evaluation.fieldErrors.wins}
          tooltip="How many trades closed with a gain. This is a count, not the profit itself."
        />
        <Field
          id="losing-trades"
          label="Losing trades"
          value={state.losses}
          onChange={(losses) => set({ losses })}
          inputMode="numeric"
          error={evaluation.fieldErrors.losses}
          tooltip="How many trades closed with a loss. This is a count, not the size of the loss."
        />
        <Field
          id="breakeven-trades"
          label="Breakeven trades"
          value={state.breakeven}
          onChange={(breakeven) => set({ breakeven })}
          inputMode="numeric"
          error={evaluation.fieldErrors.breakeven}
          tooltip="Breakeven trades count in the sample and in the rates. They add nothing to net profit."
        />
      </div>

      {evaluation.composedTotal !== null ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            Wins, losses, and breakeven trades add up to{" "}
            <span className="font-mono text-foreground tabular-nums">{evaluation.composedTotal}</span>.
          </p>
          {!evaluation.countsMatch ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => set({ total: String(evaluation.composedTotal) })}
            >
              Set total to {evaluation.composedTotal}
            </Button>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          id="average-win"
          label="Average winning trade"
          value={averageWin}
          onChange={(value) => set(monetary ? { moneyWin: value } : { rWin: value })}
          suffix={monetary ? "USD" : "R"}
          error={evaluation.fieldErrors.averageWin}
          tooltip="The average gain on winning trades only. Enter it as a positive number, in the basis selected above."
        />
        <Field
          id="average-loss"
          label="Average losing trade"
          value={averageLoss}
          onChange={(value) => set(monetary ? { moneyLoss: value } : { rLoss: value })}
          suffix={monetary ? "USD" : "R"}
          error={evaluation.fieldErrors.averageLoss}
          tooltip="The average loss as a positive amount. A minus sign is ignored, and the calculator uses the absolute value."
        />
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" onClick={onSample}>
            Load sample
          </Button>
          <Button type="button" variant="ghost" onClick={onClear}>
            Clear
          </Button>
        </div>
        <p className="max-w-md text-xs leading-relaxed text-muted-foreground">
          The sample is six trades, loaded into both desks. The losses risk more than the wins, so R comes out profitable and the money result does not.
        </p>
      </div>
    </div>
  );
}
