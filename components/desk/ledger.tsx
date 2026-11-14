"use client";

import { AnimatePresence, motion } from "motion/react";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type {
  Basis,
  Notice,
  Rates,
  Status,
  SummaryEvaluation,
  TradeEvaluation,
} from "@/lib/calculations";
import { formatFigure, roundRates, statusLabel, type FigureKind } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AnimatedNumber } from "./animated-number";

type Tone = "profit" | "loss" | "gold" | "neutral";

type Figure = {
  value: number | null;
  kind: FigureKind;
  tone: Tone;
};

type Metric = {
  label: string;
  figures: Figure[];
};

const formatters: Record<FigureKind, (value: number) => string> = {
  r: (value) => formatFigure("r", value),
  money: (value) => formatFigure("money", value),
  "r-abs": (value) => formatFigure("r-abs", value),
  "money-abs": (value) => formatFigure("money-abs", value),
  percent: (value) => formatFigure("percent", value),
  factor: (value) => formatFigure("factor", value),
  count: (value) => formatFigure("count", value),
};

function toneClass(tone: Tone) {
  if (tone === "profit") return "text-profit";
  if (tone === "loss") return "text-loss";
  if (tone === "gold") return "text-gold";
  return "text-foreground";
}

function statusTone(status: Status | null): Tone {
  if (status === "profitable") return "profit";
  if (status === "unprofitable") return "loss";
  if (status === "breakeven") return "gold";
  return "neutral";
}

function signedTone(value: number | null): Tone {
  if (value === null) return "neutral";
  if (value > 0) return "profit";
  if (value < 0) return "loss";
  return "gold";
}

function statusPhrase(status: Status) {
  if (status === "breakeven") return "at break even";
  return statusLabel(status).toLowerCase();
}

function disagreement(r: Status | null, money: Status | null) {
  if (!r || !money || r === money) return null;
  return `Net R is ${statusPhrase(r)} and net P&L is ${statusPhrase(money)}. R measures each trade against its own risk, and that risk changed from trade to trade.`;
}

function dual(
  rValue: number | null,
  rKind: FigureKind,
  rTone: Tone,
  moneyValue: number | null,
  moneyKind: FigureKind,
  moneyTone: Tone,
): Figure[] {
  return [
    { value: rValue, kind: rKind, tone: rTone },
    { value: moneyValue, kind: moneyKind, tone: moneyTone },
  ];
}

export function Ledger({
  mode,
  basis,
  summary,
  book,
}: {
  mode: "summary" | "trades";
  basis: Basis;
  summary: SummaryEvaluation;
  book: TradeEvaluation;
}) {
  const summaryKind = basis === "money" ? "money" : "r";
  const summaryAbs = basis === "money" ? "money-abs" : "r-abs";
  const active = summary.metrics;
  const notices = mode === "summary" ? summary.notices : book.notices;
  const rateSource = mode === "summary" ? summary.rates : book.rates;
  const rounded = rateSource ? roundRates(rateSource) : null;

  const sample =
    mode === "trades"
      ? book.evaluated === 1
        ? "1 trade evaluated"
        : `${book.evaluated} trades evaluated`
      : !summary.countsMatch || summary.total === null
        ? "Sample incomplete"
        : summary.total === 1
          ? "1 trade evaluated"
          : `${summary.total} trades evaluated`;

  const performance: Metric[] = [
    {
      label: "Total trades",
      figures: [
        {
          value: mode === "trades" ? book.evaluated : summary.countsMatch ? summary.total : null,
          kind: "count",
          tone: "neutral",
        },
      ],
    },
    {
      label: "Win rate",
      figures: [{ value: rounded?.win ?? null, kind: "percent", tone: "profit" }],
    },
    {
      label: "Loss rate",
      figures: [{ value: rounded?.loss ?? null, kind: "percent", tone: "loss" }],
    },
    {
      label: "Breakeven rate",
      figures: [{ value: rounded?.breakeven ?? null, kind: "percent", tone: "gold" }],
    },
  ];

  const profitability: Metric[] =
    mode === "summary"
      ? [
          { label: basis === "money" ? "Net P&L" : "Net R", figures: [{ value: active.net, kind: summaryKind, tone: statusTone(active.status) }] },
          { label: "Expectancy", figures: [{ value: active.expectancy, kind: summaryKind, tone: signedTone(active.expectancy) }] },
          { label: "Profit factor", figures: [{ value: active.profitFactor, kind: "factor", tone: "neutral" }] },
        ]
      : [
          {
            label: "Expectancy",
            figures: dual(book.r.expectancy, "r", signedTone(book.r.expectancy), book.money.expectancy, "money", signedTone(book.money.expectancy)),
          },
          {
            label: "Profit factor",
            figures: dual(book.r.profitFactor, "factor", "neutral", book.money.profitFactor, "factor", "neutral"),
          },
        ];

  const performanceTrades: Metric[] =
    mode === "summary"
      ? [
          { label: "Average winning trade", figures: [{ value: active.averageWin, kind: summaryAbs, tone: "profit" }] },
          { label: "Average losing trade", figures: [{ value: active.averageLoss, kind: summaryAbs, tone: "loss" }] },
          { label: "Average reward to risk", figures: [{ value: active.averageRR, kind: "factor", tone: "neutral" }] },
        ]
      : [
          { label: "Average winning trade", figures: dual(book.r.averageWin, "r-abs", "profit", book.money.averageWin, "money-abs", "profit") },
          { label: "Average losing trade", figures: dual(book.r.averageLoss, "r-abs", "loss", book.money.averageLoss, "money-abs", "loss") },
          { label: "Average reward to risk", figures: dual(book.r.averageRR, "factor", "neutral", book.money.averageRR, "factor", "neutral") },
          { label: "Largest winning trade", figures: dual(book.r.largestWin, "r", "profit", book.money.largestWin, "money", "profit") },
          { label: "Largest losing trade", figures: dual(book.r.largestLoss, "r", "loss", book.money.largestLoss, "money", "loss") },
        ];

  const bookDisagreement = mode === "trades" ? disagreement(book.r.status, book.money.status) : null;

  const countLine =
    mode === "trades" && book.evaluated > 0
      ? `${book.wins} wins · ${book.losses} losses · ${book.breakeven} breakeven`
      : mode === "summary" && summary.countsMatch && summary.wins !== null && summary.losses !== null && summary.breakeven !== null
        ? `${summary.wins} wins · ${summary.losses} losses · ${summary.breakeven} breakeven`
        : null;

  return (
    <div className="space-y-8" aria-live="polite">
      <Card className="relative bg-card/80 shadow-none">
        <div aria-hidden className="absolute inset-x-6 top-0 h-px bg-linear-to-r from-transparent via-gold to-transparent" />
        <CardHeader className="gap-5">
          <CardDescription className="font-mono text-[10px] tracking-[0.22em] uppercase">Result</CardDescription>
          {mode === "summary" ? (
            <HeroStat
              label={basis === "money" ? "Net P&L" : "Net R"}
              value={active.net}
              kind={summaryKind}
              status={active.status}
            />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2">
              <HeroStat label="Net R" value={book.r.net} kind="r" status={book.r.status} />
              <HeroStat label="Net P&L" value={book.money.net} kind="money" status={book.money.status} />
            </div>
          )}
          <p className="font-mono text-xs tracking-wide text-muted-foreground">{sample}</p>
          {mode === "trades" && bookDisagreement ? (
            <p className="max-w-prose text-sm leading-relaxed text-foreground/80">{bookDisagreement}</p>
          ) : null}
        </CardHeader>
      </Card>

      {notices.length > 0 ? (
        <div className="space-y-2">
          {notices.map((notice) => (
            <NoticeLine key={notice.message} notice={notice} />
          ))}
        </div>
      ) : null}

      <Section index="01" title="Performance">
        {rounded ? <RateBar rates={rounded} /> : null}
        {countLine ? <p className="text-sm text-muted-foreground">{countLine}</p> : null}
        <MetricGrid metrics={performance} />
      </Section>

      <Section index="02" title="Profitability">
        <MetricGrid metrics={profitability} />
        <p className="text-xs leading-relaxed text-muted-foreground">
          Expectancy is the average result per trade. Profit factor is gross profit divided by the absolute gross loss.
        </p>
      </Section>

      <Section index="03" title="Consistency">
        {mode === "summary" ? (
          <Card size="sm" className="bg-transparent shadow-none ring-foreground/15">
            <CardHeader>
              <CardTitle className="font-display text-2xl font-normal tracking-tight">Needs the trade book</CardTitle>
              <CardDescription className="max-w-prose text-sm leading-relaxed">
                Maximum consecutive wins and losses have to be read in order. A summary of totals cannot produce them, so they are left off rather than shown as zero.
              </CardDescription>
            </CardHeader>
          </Card>
        ) : (
          <MetricGrid
            metrics={[
              {
                label: "Maximum consecutive wins",
                figures: [{ value: book.maxConsecutiveWins, kind: "count", tone: "profit" }],
              },
              {
                label: "Maximum consecutive losses",
                figures: [{ value: book.maxConsecutiveLosses, kind: "count", tone: "loss" }],
              },
            ]}
          />
        )}
      </Section>

      <Section index="04" title="Trade performance">
        <MetricGrid metrics={performanceTrades} />
        {mode === "summary" ? (
          <p className="text-xs leading-relaxed text-muted-foreground">
            The largest winning trade and the largest losing trade also need each result on its own. They are not estimated from the averages.
          </p>
        ) : (
          <p className="text-xs leading-relaxed text-muted-foreground">
            Average loss is the absolute size. The largest loss is the actual negative result. Where R and money come from different trades, both are shown.
          </p>
        )}
      </Section>
    </div>
  );
}

function HeroStat({
  label,
  value,
  kind,
  status,
}: {
  label: string;
  value: number | null;
  kind: FigureKind;
  status: Status | null;
}) {
  return (
    <div>
      <p className="font-mono text-[10px] tracking-[0.18em] text-muted-foreground uppercase">{label}</p>
      <AnimatePresence mode="wait" initial={false}>
        <motion.p
          key={status ?? "empty"}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.22 }}
          className={cn("mt-1 font-display text-4xl italic tracking-tight", status ? toneClass(statusTone(status)) : "text-muted-foreground")}
        >
          {status ? statusLabel(status) : "No sample"}
        </motion.p>
      </AnimatePresence>
      <p className={cn("mt-2 font-mono text-3xl tabular-nums tracking-tight", value === null ? "text-muted-foreground" : toneClass(statusTone(status)))}>
        <AnimatedNumber value={value} format={formatters[kind]} />
      </p>
    </div>
  );
}

function RateBar({ rates }: { rates: Rates }) {
  const segments = [
    { key: "win", width: rates.win, className: "bg-profit" },
    { key: "loss", width: rates.loss, className: "bg-loss" },
    { key: "be", width: rates.breakeven, className: "bg-gold" },
  ];

  return (
    <div className="space-y-2">
      <div className="flex h-2 overflow-hidden rounded-full bg-muted">
        {segments.map((segment) => (
          <motion.div
            key={segment.key}
            className={segment.className}
            initial={false}
            animate={{ width: `${segment.width}%` }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] tracking-wide text-muted-foreground uppercase">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-profit" /> Wins
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-loss" /> Losses
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-gold" /> Breakeven
        </span>
      </div>
    </div>
  );
}

function Section({ index, title, children }: { index: string; title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="font-display text-[1.7rem] leading-none tracking-tight">{title}</h2>
        <span className="font-mono text-[10px] tracking-[0.22em] text-gold">{index}</span>
      </div>
      {children}
    </section>
  );
}

function MetricGrid({ metrics }: { metrics: Metric[] }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {metrics.map((metric) => (
        <Card key={metric.label} size="sm" className="bg-background/25 shadow-none">
          <CardHeader className="gap-2">
            <CardDescription className="font-mono text-[10px] tracking-[0.14em] uppercase">{metric.label}</CardDescription>
            <CardTitle className="space-y-2 font-normal">
              {metric.figures.map((figure, index) => (
                <div key={`${metric.label}-${index}`}>
                  {metric.figures.length > 1 ? (
                    <span className="mb-0.5 block font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
                      {index === 0 ? "R" : "Money"}
                    </span>
                  ) : null}
                  <div
                    className={cn(
                      "font-mono tabular-nums tracking-tight",
                      figure.value === null ? "text-lg text-muted-foreground" : "text-2xl",
                      figure.value === null ? "" : toneClass(figure.tone),
                    )}
                  >
                    <AnimatedNumber value={figure.value} format={formatters[figure.kind]} />
                  </div>
                </div>
              ))}
            </CardTitle>
          </CardHeader>
        </Card>
      ))}
    </div>
  );
}

function NoticeLine({ notice }: { notice: Notice }) {
  return (
    <p
      className={cn(
        "rounded-xl px-4 py-3 text-sm leading-relaxed",
        notice.tone === "error" ? "bg-loss/10 text-loss" : "bg-muted/70 text-muted-foreground",
      )}
    >
      {notice.message}
    </p>
  );
}
