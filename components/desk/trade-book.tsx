"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  blankTrade,
  deriveTradeR,
  type Outcome,
  type TradeEvaluation,
  type TradeInput,
  type TradePhase,
} from "@/lib/calculations";
import { Field } from "./field";

export function TradeBook({
  trades,
  evaluation,
  onChange,
  onSample,
  onClear,
}: {
  trades: TradeInput[];
  evaluation: TradeEvaluation;
  onChange: (trades: TradeInput[]) => void;
  onSample: () => void;
  onClear: () => void;
}) {
  const update = (id: string, field: "r" | "pnl" | "risk", value: string) => {
    onChange(
      trades.map((trade) => {
        if (trade.id !== id) return trade;
        if (field === "r") return { ...trade, r: value, rSource: "user" };
        return deriveTradeR({ ...trade, [field]: value });
      }),
    );
  };

  const fillFromRisk = (id: string) => {
    onChange(
      trades.map((trade) =>
        trade.id === id ? deriveTradeR({ ...trade, r: "", rSource: "auto" }) : trade,
      ),
    );
  };

  const move = (index: number, direction: -1 | 1) => {
    const next = index + direction;
    if (next < 0 || next >= trades.length) return;
    const copy = [...trades];
    const [trade] = copy.splice(index, 1);
    copy.splice(next, 0, trade);
    onChange(copy);
  };

  const remove = (id: string) => {
    const next = trades.filter((trade) => trade.id !== id);
    onChange(next.length > 0 ? next : [blankTrade("trade-1")]);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-3xl tracking-tight">Trade book</h2>
          <p className="mt-1 max-w-md text-sm leading-relaxed text-muted-foreground">
            Each closed trade, oldest at the top. Streaks read down the list. A breakeven trade breaks both a win run and a loss run.
          </p>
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
          <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
            Six trades. Losses risk more than wins, so the two results disagree.
          </p>
        </div>
      </div>

      <ul className="space-y-3">
        <AnimatePresence initial={false}>
          {trades.map((trade, index) => {
            const row = evaluation.rows.find((item) => item.id === trade.id);
            const suggested = deriveTradeR({ ...trade, r: "", rSource: "auto" });
            const canSuggest = suggested.r !== "" && suggested.r !== trade.r;

            return (
              <motion.li
                key={trade.id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25, ease: "easeOut" }}
                className="rounded-2xl bg-card/75 p-3 ring-1 ring-foreground/10 sm:p-4"
              >
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-muted-foreground tabular-nums">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <OutcomeBadge phase={row?.phase ?? "empty"} outcome={row?.outcome ?? null} />
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Move trade ${index + 1} earlier`}
                      disabled={index === 0}
                      onClick={() => move(index, -1)}
                    >
                      <ArrowUp />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Move trade ${index + 1} later`}
                      disabled={index === trades.length - 1}
                      onClick={() => move(index, 1)}
                    >
                      <ArrowDown />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Remove trade ${index + 1}`}
                      onClick={() => remove(trade.id)}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <Field
                    id={`${trade.id}-r`}
                    label="Realised R"
                    value={trade.r}
                    onChange={(value) => update(trade.id, "r", value)}
                    suffix="R"
                    error={row?.rIssue ?? undefined}
                    tooltip="The R that was actually realised, not the planned target."
                  />
                  <Field
                    id={`${trade.id}-pnl`}
                    label="Realised P&L"
                    value={trade.pnl}
                    onChange={(value) => update(trade.id, "pnl", value)}
                    suffix="USD"
                    error={row?.pnlIssue ?? undefined}
                    tooltip="Money actually kept or lost after trading costs."
                  />
                  <Field
                    id={`${trade.id}-risk`}
                    label="Initial risk"
                    value={trade.risk}
                    onChange={(value) => update(trade.id, "risk", value)}
                    suffix="USD"
                    error={row?.riskIssue ?? undefined}
                    tooltip="Optional. Leave realised R blank and this fills it from P&L divided by risk. Risk has to be greater than zero."
                  />
                </div>

                {canSuggest ? (
                  <Button
                    type="button"
                    variant="link"
                    className="mt-2 h-auto px-0 text-gold"
                    onClick={() => fillFromRisk(trade.id)}
                  >
                    Use P&L ÷ risk ({suggested.r}R)
                  </Button>
                ) : null}
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>

      <Button
        type="button"
        variant="outline"
        className="w-full"
        onClick={() => onChange([...trades, blankTrade(`trade-${crypto.randomUUID()}`)])}
      >
        <Plus />
        Add trade
      </Button>
    </div>
  );
}

function OutcomeBadge({ phase, outcome }: { phase: TradePhase; outcome: Outcome | null }) {
  if (phase === "empty") return null;
  if (phase === "draft") {
    return (
      <Badge variant="outline" className="text-muted-foreground">
        Incomplete
      </Badge>
    );
  }
  if (phase === "conflict") {
    return <Badge variant="destructive">Signs disagree</Badge>;
  }
  if (outcome === "win") {
    return (
      <Badge variant="outline" className="border-profit/30 bg-profit/10 text-profit">
        Win
      </Badge>
    );
  }
  if (outcome === "loss") {
    return (
      <Badge variant="outline" className="border-loss/30 bg-loss/10 text-loss">
        Loss
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="border-gold/30 bg-gold/10 text-gold">
      Breakeven
    </Badge>
  );
}
