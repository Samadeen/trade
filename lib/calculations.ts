/**
 * Shared trading-performance formulas.
 *
 * The summary desk and the trade book both call these functions.
 * Summary passes totals and averages. The trade book passes sums taken
 * from the actual records. The arithmetic is the same either way.
 *
 * R and money are never converted into each other here. A 2R win on a
 * $20 risk is not the same money as a 2R win on a $200 risk.
 */

export const EPSILON = 1e-9;

export type Outcome = "win" | "loss" | "breakeven";
export type Status = "profitable" | "unprofitable" | "breakeven";
export type Basis = "r" | "money";
export type Mode = "summary" | "trades";

export type Notice = {
  tone: "error" | "info";
  message: string;
};

export type Rates = {
  win: number;
  loss: number;
  breakeven: number;
};

export type BasisMetrics = {
  net: number | null;
  expectancy: number | null;
  profitFactor: number | null;
  averageWin: number | null;
  /** Absolute size of the average losing trade. */
  averageLoss: number | null;
  averageRR: number | null;
  /** Highest individual winning result. Null when the book has no wins. */
  largestWin: number | null;
  /** Most negative individual losing result. Null when the book has no losses. */
  largestLoss: number | null;
  status: Status | null;
};

export function classify(value: number): Outcome {
  if (value > EPSILON) return "win";
  if (value < -EPSILON) return "loss";
  return "breakeven";
}

export function profitability(net: number | null, trades: number): Status | null {
  if (net === null || trades <= 0) return null;
  if (net > EPSILON) return "profitable";
  if (net < -EPSILON) return "unprofitable";
  return "breakeven";
}

/** Win, loss, and breakeven rates. They sum to 100 when a sample exists. */
export function rates(wins: number, losses: number, breakeven: number): Rates | null {
  const total = wins + losses + breakeven;
  if (total <= 0) return null;
  return {
    win: (wins / total) * 100,
    loss: (losses / total) * 100,
    breakeven: (breakeven / total) * 100,
  };
}

/** Net = wins × average win − losses × |average loss|. Breakeven adds nothing. */
export function netFromAverages(
  wins: number,
  averageWin: number,
  losses: number,
  averageLoss: number,
): number {
  return wins * averageWin - losses * Math.abs(averageLoss);
}

export function expectancy(net: number, total: number): number | null {
  if (total <= 0) return null;
  return net / total;
}

/**
 * Profit factor = gross profits ÷ absolute gross losses.
 * Zero losses cannot be divided, so the result is unavailable.
 * Zero profits with real losses is a real profit factor of 0.
 */
export function profitFactor(grossProfit: number, grossLoss: number): number | null {
  if (!(grossLoss > EPSILON)) return null;
  return grossProfit / grossLoss;
}

/** Average reward-to-risk = average win ÷ absolute average loss. */
export function rewardToRisk(averageWin: number | null, averageLoss: number | null): number | null {
  if (averageWin === null || averageLoss === null) return null;
  if (!(averageLoss > EPSILON)) return null;
  return averageWin / averageLoss;
}

export function consecutiveStreaks(outcomes: Outcome[]): { wins: number; losses: number } {
  let wins = 0;
  let losses = 0;
  let maxWins = 0;
  let maxLosses = 0;

  for (const outcome of outcomes) {
    if (outcome === "win") {
      wins += 1;
      losses = 0;
      maxWins = Math.max(maxWins, wins);
    } else if (outcome === "loss") {
      losses += 1;
      wins = 0;
      maxLosses = Math.max(maxLosses, losses);
    } else {
      wins = 0;
      losses = 0;
    }
  }

  return { wins: maxWins, losses: maxLosses };
}

export type ParsedAmount = "empty" | "partial" | "invalid" | number;

const AMOUNT = /^-?(?:\d+\.?\d*|\.\d+)$/;

export function parseAmount(raw: string): ParsedAmount {
  const value = raw.trim().replace(/,/g, "");
  if (value === "") return "empty";
  if (value === "-" || value === "." || value === "-.") return "partial";
  if (!AMOUNT.test(value)) return "invalid";
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "invalid";
  return amount;
}

/** Keeps a whole-number draft. Returns null when the keystroke can never be a count. */
export function sanitizeCount(raw: string): string | null {
  if (raw === "") return "";
  if (!/^\d+$/.test(raw)) return null;
  return raw.replace(/^0+(?=\d)/, "");
}

/** Keeps a signed decimal draft. Returns null when the keystroke can never be an amount. */
export function sanitizeAmount(raw: string): string | null {
  const compact = raw.replace(/,/g, "").replace(/\s/g, "");
  if (compact === "" || compact === "-" || compact === "." || compact === "-.") return compact;
  if (!/^-?\d*\.?\d*$/.test(compact)) return null;
  return compact;
}

export type ParsedCount = "empty" | "invalid" | number;

/** Trade counts are whole numbers, zero or greater. Leading zeros are rejected. */
export function parseCount(raw: string): ParsedCount {
  const value = raw.trim();
  if (value === "") return "empty";
  if (!/^(?:0|[1-9]\d*)$/.test(value)) return "invalid";
  return Number(value);
}

export type SummaryInput = {
  total: string;
  wins: string;
  losses: string;
  breakeven: string;
  averageWin: string;
  averageLoss: string;
};

export type SummaryField = "total" | "wins" | "losses" | "breakeven" | "averageWin" | "averageLoss";

export type SummaryEvaluation = {
  notices: Notice[];
  fieldErrors: Partial<Record<SummaryField, string>>;
  /** Wins + losses + breakeven, when every count is a whole number. */
  composedTotal: number | null;
  countsMatch: boolean;
  total: number | null;
  wins: number | null;
  losses: number | null;
  breakeven: number | null;
  rates: Rates | null;
  metrics: BasisMetrics;
};

const EMPTY_METRICS: BasisMetrics = {
  net: null,
  expectancy: null,
  profitFactor: null,
  averageWin: null,
  averageLoss: null,
  averageRR: null,
  largestWin: null,
  largestLoss: null,
  status: null,
};

function countError(parsed: ParsedCount): string | null {
  if (parsed === "invalid") return "Use a whole number, zero or greater.";
  return null;
}

export function evaluateSummary(input: SummaryInput): SummaryEvaluation {
  const total = parseCount(input.total);
  const wins = parseCount(input.wins);
  const losses = parseCount(input.losses);
  const breakeven = parseCount(input.breakeven);

  const fieldErrors: SummaryEvaluation["fieldErrors"] = {};
  const totalError = countError(total);
  const winsError = countError(wins);
  const lossesError = countError(losses);
  const breakevenError = countError(breakeven);
  if (totalError) fieldErrors.total = totalError;
  if (winsError) fieldErrors.wins = winsError;
  if (lossesError) fieldErrors.losses = lossesError;
  if (breakevenError) fieldErrors.breakeven = breakevenError;

  const notices: Notice[] = [];
  const countsAreNumbers =
    typeof total === "number" &&
    typeof wins === "number" &&
    typeof losses === "number" &&
    typeof breakeven === "number";

  const composedTotal = countsAreNumbers ? wins + losses + breakeven : null;
  const countsMatch = countsAreNumbers && composedTotal === total;

  if (countsAreNumbers && !countsMatch) {
    fieldErrors.total = "This has to equal winning, losing, and breakeven trades added together.";
    if (wins > total) fieldErrors.wins = "This cannot be more than the total.";
    if (losses > total) fieldErrors.losses = "This cannot be more than the total.";
    if (breakeven > total) fieldErrors.breakeven = "This cannot be more than the total.";
    notices.push({
      tone: "error",
      message: `Winning (${wins}), losing (${losses}), and breakeven (${breakeven}) trades add up to ${composedTotal}. Total trades is ${total}. These have to match before anything is calculated.`,
    });
  }

  const empty =
    total === "empty" && wins === "empty" && losses === "empty" && breakeven === "empty" &&
    input.averageWin.trim() === "" &&
    input.averageLoss.trim() === "";

  if (empty) {
    notices.push({
      tone: "info",
      message: "Enter the trade counts and the average result. Figures update as you type.",
    });
  }

  if (!countsMatch || !countsAreNumbers) {
    return {
      notices,
      fieldErrors,
      composedTotal,
      countsMatch,
      total: typeof total === "number" ? total : null,
      wins: typeof wins === "number" ? wins : null,
      losses: typeof losses === "number" ? losses : null,
      breakeven: typeof breakeven === "number" ? breakeven : null,
      rates: null,
      metrics: { ...EMPTY_METRICS },
    };
  }

  if (total === 0) {
    notices.push({
      tone: "info",
      message: "This sample has no trades, so there is no profitability to report.",
    });
    return {
      notices,
      fieldErrors,
      composedTotal,
      countsMatch,
      total,
      wins,
      losses,
      breakeven,
      rates: null,
      metrics: { ...EMPTY_METRICS },
    };
  }

  const winAmount = parseAmount(input.averageWin);
  const lossAmount = parseAmount(input.averageLoss);

  let averageWin: number | null = null;
  let averageLoss: number | null = null;

  if (wins > 0) {
    if (winAmount === "invalid") {
      fieldErrors.averageWin = "Enter the average gain as a number.";
    } else if (typeof winAmount === "number") {
      if (winAmount < -EPSILON) {
        fieldErrors.averageWin = "An average win is a gain. Enter it as a positive number.";
      } else if (Math.abs(winAmount) <= EPSILON) {
        fieldErrors.averageWin = "An average of zero is a breakeven trade. Count it there instead.";
      } else {
        averageWin = winAmount;
      }
    }
  }

  if (losses > 0) {
    if (lossAmount === "invalid") {
      fieldErrors.averageLoss = "Enter the average loss as a number.";
    } else if (typeof lossAmount === "number") {
      const magnitude = Math.abs(lossAmount);
      if (magnitude <= EPSILON) {
        fieldErrors.averageLoss = "An average of zero is a breakeven trade. Count it there instead.";
      } else {
        averageLoss = magnitude;
      }
    }
  }

  const winReady = wins === 0 || averageWin !== null;
  const lossReady = losses === 0 || averageLoss !== null;
  const net = winReady && lossReady ? netFromAverages(wins, averageWin ?? 0, losses, averageLoss ?? 0) : null;

  const grossProfit = wins === 0 ? 0 : averageWin === null ? null : wins * averageWin;
  const grossLoss = losses === 0 ? 0 : averageLoss === null ? null : losses * averageLoss;

  const metrics: BasisMetrics = {
    net,
    expectancy: net === null ? null : expectancy(net, total),
    profitFactor:
      grossProfit === null || grossLoss === null ? null : profitFactor(grossProfit, grossLoss),
    averageWin,
    averageLoss,
    averageRR: rewardToRisk(averageWin, averageLoss),
    largestWin: null,
    largestLoss: null,
    status: profitability(net, total),
  };

  return {
    notices,
    fieldErrors,
    composedTotal,
    countsMatch,
    total,
    wins,
    losses,
    breakeven,
    rates: rates(wins, losses, breakeven),
    metrics,
  };
}

export type TradeInput = {
  id: string;
  r: string;
  pnl: string;
  risk: string;
  /** "auto" lets a positive initial risk fill R from P&L ÷ risk. */
  rSource: "user" | "auto";
};

export type TradePhase = "empty" | "draft" | "conflict" | "ready";

export type TradeRow = {
  id: string;
  index: number;
  phase: TradePhase;
  outcome: Outcome | null;
  r: number | null;
  pnl: number | null;
  rIssue: string | null;
  pnlIssue: string | null;
  riskIssue: string | null;
};

export type TradeEvaluation = {
  notices: Notice[];
  rows: TradeRow[];
  evaluated: number;
  /** A gap in the listed order makes streaks unknowable. */
  streaksBlocked: boolean;
  wins: number;
  losses: number;
  breakeven: number;
  rates: Rates | null;
  maxConsecutiveWins: number | null;
  maxConsecutiveLosses: number | null;
  r: BasisMetrics;
  money: BasisMetrics;
};

function blankMetrics(): BasisMetrics {
  return { ...EMPTY_METRICS };
}

function tradeList(rows: { index: number }[]): string {
  const numbers = rows.map((row) => String(row.index));
  if (numbers.length === 1) return `Trade ${numbers[0]}`;
  if (numbers.length === 2) return `Trades ${numbers[0]} and ${numbers[1]}`;
  return `Trades ${numbers.slice(0, -1).join(", ")} and ${numbers.at(-1)}`;
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return sum(values) / values.length;
}

function metricsFor(values: number[], outcomes: Outcome[]): BasisMetrics {
  const winning = values.filter((_, index) => outcomes[index] === "win");
  const losing = values.filter((_, index) => outcomes[index] === "loss");
  const net = sum(values);
  const averageWin = mean(winning);
  const averageLoss = losing.length === 0 ? null : Math.abs(mean(losing) ?? 0);
  const grossProfit = sum(winning);
  const grossLoss = Math.abs(sum(losing));

  return {
    net,
    expectancy: expectancy(net, values.length),
    profitFactor: profitFactor(grossProfit, grossLoss),
    averageWin,
    averageLoss,
    averageRR: rewardToRisk(averageWin, averageLoss),
    largestWin: winning.length === 0 ? null : Math.max(...winning),
    largestLoss: losing.length === 0 ? null : Math.min(...losing),
    status: profitability(net, values.length),
  };
}

export function evaluateTrades(trades: TradeInput[]): TradeEvaluation {
  const rows: TradeRow[] = trades.map((trade, position) => {
    const rParsed = parseAmount(trade.r);
    const pnlParsed = parseAmount(trade.pnl);
    const riskParsed = parseAmount(trade.risk);
    const index = position + 1;

    const rBlank = rParsed === "empty" || rParsed === "partial";
    const pnlBlank = pnlParsed === "empty" || pnlParsed === "partial";
    const riskBlank = riskParsed === "empty" || riskParsed === "partial";

    const rIssue = rParsed === "invalid" ? "Realised R needs to be a number." : null;
    const pnlIssue = pnlParsed === "invalid" ? "Realised P&L needs to be a number." : null;
    const riskIssue =
      riskParsed === "invalid"
        ? "Initial risk needs to be a number."
        : typeof riskParsed === "number" && riskParsed <= EPSILON
          ? "Initial risk has to be greater than zero to turn P&L into R."
          : null;

    if (rBlank && pnlBlank && riskBlank && !rIssue && !pnlIssue) {
      return {
        id: trade.id,
        index,
        phase: "empty",
        outcome: null,
        r: null,
        pnl: null,
        rIssue: null,
        pnlIssue: null,
        riskIssue,
      };
    }

    if (typeof rParsed !== "number" || typeof pnlParsed !== "number") {
      return {
        id: trade.id,
        index,
        phase: "draft",
        outcome: null,
        r: typeof rParsed === "number" ? rParsed : null,
        pnl: typeof pnlParsed === "number" ? pnlParsed : null,
        rIssue,
        pnlIssue,
        riskIssue,
      };
    }

    const rOutcome = classify(rParsed);
    const moneyOutcome = classify(pnlParsed);
    if (rOutcome !== moneyOutcome) {
      return {
        id: trade.id,
        index,
        phase: "conflict",
        outcome: null,
        r: rParsed,
        pnl: pnlParsed,
        rIssue: "R and P&L have different signs.",
        pnlIssue: "R and P&L have different signs.",
        riskIssue,
      };
    }

    return {
      id: trade.id,
      index,
      phase: "ready",
      outcome: rOutcome,
      r: rParsed,
      pnl: pnlParsed,
      rIssue: null,
      pnlIssue: null,
      riskIssue,
    };
  });

  const ready = rows.filter((row) => row.phase === "ready" && row.outcome && row.r !== null && row.pnl !== null);
  let seenGap = false;
  let streaksBlocked = false;
  for (const row of rows) {
    if (row.phase === "ready") {
      if (seenGap) streaksBlocked = true;
    } else {
      seenGap = true;
    }
  }

  const drafts = rows.filter((row) => row.phase === "draft");
  const conflicts = rows.filter((row) => row.phase === "conflict");
  const notices: Notice[] = [];

  if (conflicts.length > 0) {
    notices.push({
      tone: "error",
      message: `${tradeList(conflicts)} ${conflicts.length === 1 ? "has" : "have"} R and P&L that disagree about win, loss, or breakeven. ${conflicts.length === 1 ? "It is" : "They are"} left out so the result stays honest.`,
    });
  }

  if (drafts.length > 0) {
    notices.push({
      tone: "info",
      message: `${tradeList(drafts)} still ${drafts.length === 1 ? "needs" : "need"} both a realised R and a realised P&L.`,
    });
  }

  if (ready.length === 0 && drafts.length === 0 && conflicts.length === 0) {
    notices.push({
      tone: "info",
      message: "Add each trade in the order it closed. A breakeven trade breaks a streak.",
    });
  }

  if (streaksBlocked && ready.length > 0) {
    notices.push({
      tone: "info",
      message: "Streaks stay unavailable until every trade in the list is complete. A gap would invent a sequence that did not happen.",
    });
  }

  const outcomes = ready.map((row) => row.outcome as Outcome);
  const rValues = ready.map((row) => row.r as number);
  const moneyValues = ready.map((row) => row.pnl as number);
  const winCount = outcomes.filter((outcome) => outcome === "win").length;
  const lossCount = outcomes.filter((outcome) => outcome === "loss").length;
  const breakevenCount = outcomes.filter((outcome) => outcome === "breakeven").length;
  const streaks = ready.length > 0 && !streaksBlocked ? consecutiveStreaks(outcomes) : null;

  return {
    notices,
    rows,
    evaluated: ready.length,
    streaksBlocked,
    wins: winCount,
    losses: lossCount,
    breakeven: breakevenCount,
    rates: rates(winCount, lossCount, breakevenCount),
    maxConsecutiveWins: streaks ? streaks.wins : null,
    maxConsecutiveLosses: streaks ? streaks.losses : null,
    r: ready.length === 0 ? blankMetrics() : metricsFor(rValues, outcomes),
    money: ready.length === 0 ? blankMetrics() : metricsFor(moneyValues, outcomes),
  };
}

/** Writes R from P&L ÷ risk when the trader has not typed R themselves. */
export function deriveTradeR(trade: TradeInput): TradeInput {
  if (trade.rSource === "user") return trade;
  const pnl = parseAmount(trade.pnl);
  const risk = parseAmount(trade.risk);
  if (typeof pnl !== "number" || typeof risk !== "number" || risk <= EPSILON) {
    return trade.r === "" ? trade : { ...trade, r: "" };
  }
  const next = formatDerived(pnl / risk);
  return trade.r === next ? trade : { ...trade, r: next };
}

function formatDerived(value: number): string {
  const rounded = Math.round(value * 10000) / 10000;
  let text = rounded.toFixed(4).replace(/\.?0+$/, "");
  if (text === "-0") text = "0";
  return text;
}

export function blankTrade(id: string): TradeInput {
  return { id, r: "", pnl: "", risk: "", rSource: "auto" };
}
