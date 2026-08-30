import React from "react";
import {
  Sparkles,
  ShieldAlert,
  ThumbsUp,
  Handshake,
  Users,
} from "lucide-react";

import { StatusBadge } from "@/components/app/StatusBadge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { AiRecommendation } from "@/api/types";
import { decisionTone, prettifyKey, toList } from "@/lib/analysis";

/* -------------------------------------------------------------
   Markdown & List/Table Formatter
   ------------------------------------------------------------- */
function formatBold(text: string) {
  const parts = text.split(/(\*\*.*?\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={i} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return part;
  });
}

function FormattedText({ content }: { content: string }) {
  if (!content) {
    return <p className="text-sm text-muted-foreground">Not provided.</p>;
  }

  // Handle Markdown Tables
  if (content.includes("|") && content.includes("\n")) {
    const lines = content.split("\n").filter((l) => l.trim().length > 0);
    const tableLines = lines.filter((l) => l.trim().startsWith("|") && l.trim().endsWith("|"));

    if (tableLines.length >= 2) {
      const headers = tableLines[0]
        .split("|")
        .slice(1, -1)
        .map((h) => h.trim());

      const dataRows = tableLines.slice(2).map((row) =>
        row
          .split("|")
          .slice(1, -1)
          .map((c) => c.trim())
      );

      return (
        <div className="overflow-x-auto rounded-lg border border-border bg-background/50 my-2">
          <table className="w-full text-left text-xs">
            <thead className="border-b bg-muted/50 font-semibold text-foreground">
              <tr>
                {headers.map((h, i) => (
                  <th key={i} className="p-2.5">
                    {formatBold(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {dataRows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-muted/20">
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="p-2.5 text-muted-foreground">
                      {formatBold(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
  }

  // Break joined numbered points (" 1. ", " 2. ") into structured lines
  const normalized = content
    .replace(/\s+(\d+\.\s+\*\*)/g, "\n\n$1")
    .replace(/\s+(\d+\.\s+)/g, "\n\n$1")
    .replace(/(\*\*Key reasons:\*\*)/g, "$1\n\n");

  const paragraphs = normalized.split("\n\n").filter((p) => p.trim().length > 0);

  return (
    <div className="space-y-3">
      {paragraphs.map((para, pIdx) => {
        const isListItem = /^\d+\.\s+/.test(para.trim());

        if (isListItem) {
          const match = para.match(/^(\d+\.)\s+(.*)/s);
          const num = match ? match[1] : "";
          const text = match ? match[2] : para;

          return (
            <div
              key={pIdx}
              className="flex items-start gap-3 rounded-lg border border-border/50 bg-muted/20 p-3 text-sm leading-relaxed"
            >
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                {num.replace(".", "")}
              </span>
              <div className="min-w-0 flex-1 text-muted-foreground">
                {formatBold(text)}
              </div>
            </div>
          );
        }

        return (
          <p key={pIdx} className="text-sm leading-relaxed text-muted-foreground">
            {formatBold(para)}
          </p>
        );
      })}
    </div>
  );
}

function Block({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border bg-background/60 p-4 transition-shadow hover:shadow-sm">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/10">
          <Icon className="size-4 text-primary" />
        </span>
        {title}
      </h3>

      {children}
    </section>
  );
}

function BulletList({ items }: { items: string[] }) {
  if (!items.length) {
    return (
      <p className="text-sm text-muted-foreground">
        Not provided.
      </p>
    );
  }

  return (
    <ul className="space-y-2">
      {items.map((entry, index) => (
        <li
          key={index}
          className="flex items-start gap-3 text-sm leading-relaxed text-muted-foreground"
        >
          <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary/70" />
          <span className="min-w-0">{formatBold(entry)}</span>
        </li>
      ))}
    </ul>
  );
}

function OtherVendorAnalysis({ value }: { value: unknown }) {
  if (!value) {
    return (
      <p className="text-sm text-muted-foreground">
        Not provided.
      </p>
    );
  }

  if (
    value &&
    typeof value === "object" &&
    !Array.isArray(value)
  ) {
    const entries = Object.entries(
      value as Record<string, unknown>,
    );

    return (
      <div className="grid gap-3 sm:grid-cols-2">
        {entries.map(([vendor, detail]) => (
          <div
            key={vendor}
            className="rounded-lg border bg-muted/20 p-4 transition-colors hover:bg-muted/40"
          >
            <p className="truncate text-sm font-semibold">
              {prettifyKey(vendor)}
            </p>

            <div className="mt-3">
              <BulletList items={toList(detail)} />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return <BulletList items={toList(value)} />;
}

export function AIRecommendationCard({
  recommendation,
  manualReview,
}: {
  recommendation: AiRecommendation;
  manualReview?: boolean | undefined;
}) {
  const decision = recommendation.final_decision;

  return (
    <Card className="overflow-hidden border-primary/20 shadow-lift">
      {/* Header */}
      <CardHeader className="border-b bg-accent/30 px-5 py-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
              <Sparkles className="size-5 text-primary" />
            </div>

            <div className="min-w-0">
              <CardTitle className="text-base font-semibold">
                AI Procurement Recommendation
              </CardTitle>

              <p className="mt-0.5 text-xs text-muted-foreground">
                AI-assisted procurement decision intelligence
              </p>
            </div>
          </div>

          {decision ? (
            <div className="shrink-0">
              <StatusBadge tone={decisionTone(decision, manualReview)}>
                {decision}
              </StatusBadge>
            </div>
          ) : null}
        </div>
      </CardHeader>

      <CardContent className="space-y-5 p-5">
        {/* Recommended Vendor */}
        <div className="relative overflow-hidden rounded-xl border border-primary/20 bg-primary/[0.04] p-5">
          <div className="absolute right-0 top-0 size-24 rounded-full bg-primary/5 blur-2xl" />

          <p className="relative text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Recommended Vendor
          </p>

          <div className="relative mt-2 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <p className="min-w-0 break-words text-xl font-bold tracking-tight">
              {recommendation.best_vendor ?? "—"}
            </p>

            {decision ? (
              <span className="text-xs text-muted-foreground">
                AI recommendation
              </span>
            ) : null}
          </div>
        </div>

        {/* Executive Summary */}
        <section className="rounded-xl border bg-background p-5">
          <div className="mb-3 flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-md bg-primary/10">
              <Sparkles className="size-4 text-primary" />
            </span>

            <h3 className="text-sm font-semibold">
              Executive Summary
            </h3>
          </div>

          <FormattedText content={recommendation.executive_summary ?? ""} />
        </section>

        {/* Why Selected */}
        <Block title="Why Selected" icon={ThumbsUp}>
          <BulletList
            items={toList(recommendation.selection_reasons)}
          />
        </Block>

        {/* Strengths + Risks */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Block title="Strengths" icon={ThumbsUp}>
            <BulletList
              items={toList(recommendation.strengths)}
            />
          </Block>

          <Block title="Risks" icon={ShieldAlert}>
            <BulletList
              items={toList(recommendation.risks)}
            />
          </Block>
        </div>

        {/* Other Vendors */}
        <Block title="Other Vendor Analysis" icon={Users}>
          <OtherVendorAnalysis
            value={recommendation.other_vendor_analysis}
          />
        </Block>

        {/* Negotiation */}
        <Block title="Negotiation Suggestions" icon={Handshake}>
          <BulletList
            items={toList(
              recommendation.negotiation_suggestions,
            )}
          />
        </Block>

        {/* Final Decision */}
        <div className="rounded-xl border border-primary/20 bg-primary/[0.04] p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Final Decision
              </p>

              <p className="mt-1 text-base font-bold">
                {decision ?? "—"}
              </p>
            </div>

            {decision ? (
              <StatusBadge tone={decisionTone(decision, manualReview)}>
                {decision}
              </StatusBadge>
            ) : null}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
