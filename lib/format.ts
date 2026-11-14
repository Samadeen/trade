export type RateParts = {
  win: number;
  loss: number;
  breakeven: number;
};

const signed = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  signDisplay: "exceptZero",
});

const plain = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  signDisplay: "exceptZero",
});

const moneyAbs = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const count = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

const percent = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export type FigureKind =
  | "r"
  | "money"
  | "r-abs"
  | "money-abs"
  | "percent"
  | "factor"
  | "count";

export function formatFigure(kind: FigureKind, value: number): string {
  switch (kind) {
    case "r":
      return `${signed.format(value)}R`;
    case "r-abs":
      return `${plain.format(Math.abs(value))}R`;
    case "money":
      return money.format(value);
    case "money-abs":
      return moneyAbs.format(Math.abs(value));
    case "percent":
      return `${percent.format(value)}%`;
    case "factor":
      return plain.format(value);
    case "count":
      return count.format(value);
  }
}

/**
 * Round three rates that already sum to 100 so the displayed
 * one-decimal figures still sum to 100.0.
 */
export function roundRates(rates: RateParts): RateParts {
  const factor = 10;
  const raw = [rates.win, rates.loss, rates.breakeven].map((rate) => rate * factor);
  const floors = raw.map((rate) => Math.floor(rate + 1e-9));
  let leftover = Math.round(100 * factor - floors.reduce((sum, rate) => sum + rate, 0));
  const order = raw
    .map((rate, index) => ({ index, fraction: rate - Math.floor(rate + 1e-9) }))
    .sort((a, b) => b.fraction - a.fraction || a.index - b.index);

  const next = [...floors];
  let cursor = 0;
  while (leftover > 0) {
    next[order[cursor % order.length].index] += 1;
    leftover -= 1;
    cursor += 1;
  }

  return {
    win: next[0] / factor,
    loss: next[1] / factor,
    breakeven: next[2] / factor,
  };
}

export function statusLabel(status: "profitable" | "unprofitable" | "breakeven"): string {
  if (status === "profitable") return "Profitable";
  if (status === "unprofitable") return "Unprofitable";
  return "Break even";
}
