import assert from "node:assert/strict";
import { test } from "node:test";
import {
  consecutiveStreaks,
  deriveTradeR,
  evaluateSummary,
  evaluateTrades,
  netFromAverages,
  profitFactor,
  rates,
  rewardToRisk,
  sanitizeAmount,
  sanitizeCount,
} from "./calculations.ts";
import { roundRates } from "./format.ts";
import { sampleSummaryMoney, sampleSummaryR, sampleTrades } from "./sample.ts";

test("inputs keep only characters that can become a number", () => {
  assert.equal(sanitizeCount(""), "");
  assert.equal(sanitizeCount("12"), "12");
  assert.equal(sanitizeCount("01"), "1");
  assert.equal(sanitizeCount("1.5"), null);
  assert.equal(sanitizeCount("-2"), null);
  assert.equal(sanitizeCount("12a"), null);

  assert.equal(sanitizeAmount(""), "");
  assert.equal(sanitizeAmount("-"), "-");
  assert.equal(sanitizeAmount("-1.25"), "-1.25");
  assert.equal(sanitizeAmount("1,200.50"), "1200.50");
  assert.equal(sanitizeAmount("1.2.3"), null);
  assert.equal(sanitizeAmount("12a"), null);
});

test("a total that does not match the parts is marked on the field", () => {
  const mismatch = evaluateSummary({
    total: "2",
    wins: "5",
    losses: "1",
    breakeven: "0",
    averageWin: "1",
    averageLoss: "1",
  });
  assert.equal(mismatch.countsMatch, false);
  assert.equal(mismatch.metrics.net, null);
  assert.match(mismatch.fieldErrors.total ?? "", /equal/);
  assert.match(mismatch.fieldErrors.wins ?? "", /total/);
});

test("the worked R example sums the individual multiples", () => {
  const book = evaluateTrades([
    { id: "a", r: "5", pnl: "500", risk: "100", rSource: "user" },
    { id: "b", r: "-1", pnl: "-100", risk: "100", rSource: "user" },
    { id: "c", r: "3", pnl: "300", risk: "100", rSource: "user" },
    { id: "d", r: "-1", pnl: "-100", risk: "100", rSource: "user" },
  ]);

  assert.equal(book.r.net, 6);
  assert.equal(book.money.net, 600);
  assert.equal(book.evaluated, 4);
  assert.equal(book.r.expectancy, 1.5);
  assert.equal(book.r.profitFactor, 4);
  assert.equal(book.r.status, "profitable");
});

test("summary and the trade book agree on the shared sample", () => {
  const book = evaluateTrades(sampleTrades);
  const summaryR = evaluateSummary(sampleSummaryR);
  const summaryMoney = evaluateSummary(sampleSummaryMoney);

  assert.equal(book.evaluated, 6);
  assert.equal(book.wins, 3);
  assert.equal(book.losses, 2);
  assert.equal(book.breakeven, 1);
  assert.equal(book.r.net, 4);
  assert.equal(book.money.net, -230);
  assert.equal(book.r.status, "profitable");
  assert.equal(book.money.status, "unprofitable");

  assert.equal(summaryR.metrics.net, book.r.net);
  assert.equal(summaryR.metrics.expectancy, book.r.expectancy);
  assert.equal(summaryR.metrics.profitFactor, book.r.profitFactor);
  assert.equal(summaryR.metrics.averageWin, book.r.averageWin);
  assert.equal(summaryR.metrics.averageLoss, book.r.averageLoss);
  assert.equal(summaryR.metrics.averageRR, book.r.averageRR);
  assert.deepEqual(summaryR.rates, book.rates);

  assert.equal(summaryMoney.metrics.net, book.money.net);
  assert.equal(summaryMoney.metrics.expectancy, book.money.expectancy);
  assert.equal(summaryMoney.metrics.profitFactor, book.money.profitFactor);
  assert.equal(summaryMoney.metrics.averageWin, book.money.averageWin);
  assert.equal(summaryMoney.metrics.averageLoss, book.money.averageLoss);
  assert.equal(summaryMoney.metrics.averageRR, book.money.averageRR);

  assert.equal(book.r.net, netFromAverages(3, 2, 2, 1));
  assert.equal(book.money.net, netFromAverages(3, 40, 2, 175));
});

test("chronological streaks break on breakeven and ignore unavailable gaps", () => {
  assert.deepEqual(
    consecutiveStreaks(["win", "win", "win", "loss", "loss", "breakeven", "win", "win"]),
    { wins: 3, losses: 2 },
  );
  assert.deepEqual(consecutiveStreaks(["win", "breakeven", "win"]), { wins: 1, losses: 0 });
  assert.deepEqual(
    consecutiveStreaks(["loss", "loss", "breakeven", "loss", "loss", "loss"]),
    { wins: 0, losses: 3 },
  );

  const book = evaluateTrades(sampleTrades);
  assert.equal(book.maxConsecutiveWins, 2);
  assert.equal(book.maxConsecutiveLosses, 2);
  assert.equal(book.streaksBlocked, false);

  const gapped = evaluateTrades([
    sampleTrades[0],
    { id: "gap", r: "1", pnl: "", risk: "", rSource: "user" },
    sampleTrades[1],
  ]);
  assert.equal(gapped.maxConsecutiveWins, null);
  assert.equal(gapped.streaksBlocked, true);
  assert.equal(gapped.evaluated, 2);
  assert.equal(gapped.r.net, 5);
});

test("a trailing draft does not invent a hole in the streak", () => {
  const book = evaluateTrades([
    ...sampleTrades,
    { id: "draft", r: "", pnl: "", risk: "", rSource: "auto" },
    { id: "partial", r: "2", pnl: "", risk: "", rSource: "user" },
  ]);
  assert.equal(book.maxConsecutiveWins, 2);
  assert.equal(book.evaluated, 6);
});

test("conflicting signs are excluded instead of being called wins", () => {
  const book = evaluateTrades([
    { id: "bad", r: "2", pnl: "-40", risk: "", rSource: "user" },
    sampleTrades[0],
  ]);
  assert.equal(book.evaluated, 1);
  assert.equal(book.r.net, 3);
  assert.equal(book.rows[0].phase, "conflict");
  assert.equal(book.notices.some((notice) => notice.tone === "error"), true);
});

test("missing pieces stay unavailable instead of becoming zero", () => {
  const mismatch = evaluateSummary({
    total: "8",
    wins: "3",
    losses: "2",
    breakeven: "1",
    averageWin: "2",
    averageLoss: "1",
  });
  assert.equal(mismatch.countsMatch, false);
  assert.equal(mismatch.rates, null);
  assert.equal(mismatch.metrics.net, null);
  assert.equal(mismatch.metrics.profitFactor, null);
  assert.equal(mismatch.metrics.status, null);

  const noLosses = evaluateSummary({
    total: "2",
    wins: "2",
    losses: "0",
    breakeven: "0",
    averageWin: "3",
    averageLoss: "",
  });
  assert.equal(noLosses.metrics.net, 6);
  assert.equal(noLosses.metrics.profitFactor, null);
  assert.equal(noLosses.metrics.averageLoss, null);
  assert.equal(noLosses.metrics.averageRR, null);
  assert.equal(noLosses.metrics.status, "profitable");

  const noWins = evaluateSummary({
    total: "2",
    wins: "0",
    losses: "2",
    breakeven: "0",
    averageWin: "",
    averageLoss: "1",
  });
  assert.equal(noWins.metrics.net, -2);
  assert.equal(noWins.metrics.profitFactor, 0);
  assert.equal(noWins.metrics.status, "unprofitable");

  const emptySample = evaluateSummary({
    total: "0",
    wins: "0",
    losses: "0",
    breakeven: "0",
    averageWin: "",
    averageLoss: "",
  });
  assert.equal(emptySample.metrics.status, null);
  assert.equal(emptySample.rates, null);

  const zeroWin = evaluateSummary({
    total: "1",
    wins: "1",
    losses: "0",
    breakeven: "0",
    averageWin: "0",
    averageLoss: "",
  });
  assert.equal(zeroWin.metrics.net, null);
  assert.ok(zeroWin.fieldErrors.averageWin);

  assert.equal(profitFactor(0, 0), null);
  assert.equal(rewardToRisk(2, 0), null);
  assert.equal(rates(0, 0, 0), null);
});

test("breakeven trades count in the sample and add nothing to net", () => {
  const book = evaluateTrades([
    { id: "be", r: "0", pnl: "0", risk: "", rSource: "user" },
    { id: "win", r: "1", pnl: "25", risk: "25", rSource: "user" },
  ]);
  assert.equal(book.evaluated, 2);
  assert.equal(book.breakeven, 1);
  assert.equal(book.r.net, 1);
  assert.equal(book.money.net, 25);
  assert.equal(book.rates?.breakeven, 50);
  assert.equal(book.maxConsecutiveWins, 1);
});

test("displayed rates still add up to 100", () => {
  const rounded = roundRates({ win: 100 / 3, loss: 100 / 3, breakeven: 100 / 3 });
  const tenths = [rounded.win, rounded.loss, rounded.breakeven].map((rate) => Math.round(rate * 10));
  assert.equal(tenths.reduce((sum, rate) => sum + rate, 0), 1000);
  const sample = roundRates(evaluateTrades(sampleTrades).rates!);
  const sampleTenths = [sample.win, sample.loss, sample.breakeven].map((rate) => Math.round(rate * 10));
  assert.equal(sampleTenths.reduce((sum, rate) => sum + rate, 0), 1000);
  assert.equal(sample.win.toFixed(1), "50.0");
  assert.equal(sample.loss.toFixed(1), "33.3");
  assert.equal(sample.breakeven.toFixed(1), "16.7");
});

test("initial risk fills R only until the trader types R", () => {
  const derived = deriveTradeR({
    id: "x",
    r: "",
    pnl: "500",
    risk: "100",
    rSource: "auto",
  });
  assert.equal(derived.r, "5");

  const kept = deriveTradeR({
    id: "x",
    r: "2",
    pnl: "500",
    risk: "100",
    rSource: "user",
  });
  assert.equal(kept.r, "2");

  const cleared = deriveTradeR({
    id: "x",
    r: "5",
    pnl: "500",
    risk: "",
    rSource: "auto",
  });
  assert.equal(cleared.r, "");
});

test("largest trades are reported separately in R and money", () => {
  const book = evaluateTrades(sampleTrades);
  assert.equal(book.r.largestWin, 3);
  assert.equal(book.money.largestWin, 60);
  assert.equal(book.r.largestLoss, -1);
  assert.equal(book.money.largestLoss, -200);
  assert.equal(book.r.averageWin, 2);
  assert.equal(book.r.averageLoss, 1);
  assert.equal(book.money.averageWin, 40);
  assert.equal(book.money.averageLoss, 175);
});
