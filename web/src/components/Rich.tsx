"use client";
import { useEffect, useRef } from "react";
import renderMathInElement from "katex/contrib/auto-render";

/** Pre-escaped HTML (see lib/bank.ts `rich`) with LaTeX typeset by KaTeX. */
export function Rich({ html, className, as = "div" }: { html: string; className?: string; as?: "div" | "span" }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    renderMathInElement(ref.current, {
      delimiters: [
        { left: "\\(", right: "\\)", display: false },
        { left: "\\[", right: "\\]", display: true },
      ],
      throwOnError: false,
      strict: false,
    });
  }, [html]);
  const Tag = as;
  return <Tag ref={ref as never} className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}
