"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { blankTrade, evaluateSummary, evaluateTrades, type Basis, type Mode, type TradeInput } from "@/lib/calculations";
import { sampleSummaryMoney, sampleSummaryR, sampleTrades } from "@/lib/sample";
import { Ledger } from "./ledger";
import { SummaryPanel, type SummaryState } from "./summary-panel";
import { TradeBook } from "./trade-book";

const emptySummary: SummaryState = {
  total: "",
  wins: "",
  losses: "",
  breakeven: "",
  rWin: "",
  rLoss: "",
  moneyWin: "",
  moneyLoss: "",
};

export function Desk() {
  const [mode, setMode] = useState<Mode>("summary");
  const [basis, setBasis] = useState<Basis>("r");
  const [summary, setSummary] = useState<SummaryState>(emptySummary);
  const [trades, setTrades] = useState<TradeInput[]>([blankTrade("trade-1")]);

  const summaryResult = useMemo(
    () =>
      evaluateSummary({
        total: summary.total,
        wins: summary.wins,
        losses: summary.losses,
        breakeven: summary.breakeven,
        averageWin: basis === "money" ? summary.moneyWin : summary.rWin,
        averageLoss: basis === "money" ? summary.moneyLoss : summary.rLoss,
      }),
    [basis, summary],
  );
  const book = useMemo(() => evaluateTrades(trades), [trades]);

  const loadSample = () => {
    setSummary({
      total: sampleSummaryR.total,
      wins: sampleSummaryR.wins,
      losses: sampleSummaryR.losses,
      breakeven: sampleSummaryR.breakeven,
      rWin: sampleSummaryR.averageWin,
      rLoss: sampleSummaryR.averageLoss,
      moneyWin: sampleSummaryMoney.averageWin,
      moneyLoss: sampleSummaryMoney.averageLoss,
    });
    setTrades(sampleTrades.map((trade) => ({ ...trade })));
  };

  return (
    <div className="desk-glow flex-1">
      <motion.main
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: "easeOut" }}
        className="mx-auto flex w-full max-w-6xl flex-col px-4 py-8 sm:px-6 sm:py-12 lg:px-8"
      >
        <header className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-[11px] tracking-[0.28em] text-gold uppercase">Trading performance</p>
            <h1 className="mt-2 font-display text-5xl tracking-tight sm:text-6xl">Fathom</h1>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base">
              Two ways to ask the same question. After the trades are closed, is the strategy profitable?
            </p>
          </div>
          <Tabs
            value={mode}
            onValueChange={(value) => {
              if (value === "summary" || value === "trades") setMode(value);
            }}
            className="sm:items-end"
          >
            <TabsList className="h-10">
              <TabsTrigger value="summary" className="px-4">
                Summary
              </TabsTrigger>
              <TabsTrigger value="trades" className="px-4">
                Trade book
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </header>

        <Separator className="mt-8 bg-gold/25" />

        <div className="mt-8 grid items-start gap-10 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
          <div>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={mode}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
              >
                {mode === "summary" ? (
                  <SummaryPanel
                    basis={basis}
                    state={summary}
                    evaluation={summaryResult}
                    onBasis={setBasis}
                    onChange={setSummary}
                    onSample={loadSample}
                    onClear={() => setSummary(emptySummary)}
                  />
                ) : (
                  <TradeBook
                    trades={trades}
                    evaluation={book}
                    onChange={setTrades}
                    onSample={loadSample}
                    onClear={() => setTrades([blankTrade("trade-1")])}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="desk-scroll lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)] lg:overflow-y-auto lg:pr-1">
            <Ledger mode={mode} basis={basis} summary={summaryResult} book={book} />
          </div>
        </div>

        <p className="mx-auto mt-12 max-w-xl text-center text-xs leading-relaxed text-muted-foreground">
          Deposits and withdrawals are not results. Money uses realised net P&L after costs. R uses realised R, not the planned target. A missing figure stays N/A.
        </p>
      </motion.main>
    </div>
  );
}
