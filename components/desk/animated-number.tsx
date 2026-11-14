"use client";

import { animate } from "motion/react";
import { useLayoutEffect, useRef } from "react";

export function AnimatedNumber({
  value,
  format,
  className,
}: {
  value: number | null;
  format: (value: number) => string;
  className?: string;
}) {
  const node = useRef<HTMLSpanElement>(null);
  const current = useRef(value ?? 0);

  useLayoutEffect(() => {
    const element = node.current;
    if (!element) return;

    if (value === null) {
      element.textContent = "N/A";
      return;
    }

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || current.current === value) {
      current.current = value;
      element.textContent = format(value);
      return;
    }

    const controls = animate(current.current, value, {
      duration: 0.65,
      ease: "easeOut",
      onUpdate: (latest) => {
        current.current = latest;
        if (node.current) node.current.textContent = format(latest);
      },
    });

    return () => controls.stop();
  }, [format, value]);

  return (
    <span ref={node} className={className}>
      {value === null ? "N/A" : format(value)}
    </span>
  );
}
