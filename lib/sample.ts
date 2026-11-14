import type { SummaryInput, TradeInput } from "./calculations";

/**
 * One sample, two desks.
 *
 * The wins risk $20. The losses risk $150 and $200.
 * Net R is +4R. Net P&L is −$230.
 * Same trades, and the two results are not interchangeable.
 */
export const sampleTrades: TradeInput[] = [
  { id: "sample-1", r: "3", pnl: "60", risk: "20", rSource: "user" },
  { id: "sample-2", r: "2", pnl: "40", risk: "20", rSource: "user" },
  { id: "sample-3", r: "0", pnl: "0", risk: "20", rSource: "user" },
  { id: "sample-4", r: "-1", pnl: "-200", risk: "200", rSource: "user" },
  { id: "sample-5", r: "-1", pnl: "-150", risk: "150", rSource: "user" },
  { id: "sample-6", r: "1", pnl: "20", risk: "20", rSource: "user" },
];

export const sampleSummaryCounts = {
  total: "6",
  wins: "3",
  losses: "2",
  breakeven: "1",
};

export const sampleSummaryR: SummaryInput = {
  ...sampleSummaryCounts,
  averageWin: "2",
  averageLoss: "1",
};

export const sampleSummaryMoney: SummaryInput = {
  ...sampleSummaryCounts,
  averageWin: "40",
  averageLoss: "175",
};
